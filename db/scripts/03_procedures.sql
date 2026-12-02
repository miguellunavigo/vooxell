/* =============================================================================
   03_procedures.sql
   Funciones y procedimientos almacenados. Idempotente (CREATE OR ALTER).

   La aplicación SOLO accede a datos a través de estos procedimientos
   (su login tiene únicamente permiso EXECUTE, ver 05_security.sql).

   Códigos de error de negocio (THROW) que la aplicación traduce a HTTP:
     50001  Validación de datos                      -> 400
     50002  Registro no encontrado / no activo       -> 404
     50003  Conflicto de concurrencia (rowversion)   -> 409
     50004  Código de promoción duplicado            -> 409
     50005  Ya existe un recálculo en curso          -> 409
============================================================================= */
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;  -- requerido por índices filtrados y FOR JSON
GO
USE PromocionesDB;
GO

/* =============================================================================
   PROMOCIONES
============================================================================= */

/* Detalle de promociones con el nombre de la categoría y el estado de vigencia
   calculado respecto a @hoy (lo recibe de la app para no depender de la zona
   horaria del servidor de BD). */
CREATE OR ALTER FUNCTION dbo.fn_promocion_detalle (@hoy DATE)
RETURNS TABLE
AS
RETURN
    SELECT
        p.id,
        p.codigo,
        p.nombre,
        p.categoria_id,
        c.nombre AS categoria_nombre,
        p.tipo,
        p.parametros,
        p.vigente_desde,
        p.vigente_hasta,
        p.activo,
        CASE
            WHEN p.vigente_desde > @hoy THEN 'PROXIMA'
            WHEN p.vigente_hasta < @hoy THEN 'VENCIDA'
            ELSE 'VIGENTE'
        END AS estado_vigencia,
        p.[version],
        p.creado_por,
        p.creado_en,
        p.actualizado_por,
        p.actualizado_en
    FROM dbo.promocion AS p
    INNER JOIN dbo.categoria AS c ON c.id = p.categoria_id;
GO

/* Fotografía JSON de los campos de negocio de una promoción (para el historial).
   Los campos de auditoría (version, actualizado_*) no se incluyen porque
   el historial ya guarda usuario y fecha. */
CREATE OR ALTER FUNCTION dbo.fn_promocion_snapshot (@id INT)
RETURNS NVARCHAR(MAX)
AS
BEGIN
    RETURN (
        SELECT
            p.codigo,
            p.nombre,
            p.categoria_id,
            p.tipo,
            JSON_QUERY(p.parametros) AS parametros,
            p.vigente_desde,
            p.vigente_hasta,
            p.activo
        FROM dbo.promocion AS p
        WHERE p.id = @id
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
    );
END
GO

/* Valida los datos de una promoción y devuelve los parámetros normalizados
   (solo las claves que corresponden al tipo, con tipos numéricos correctos).
   Lanza 50001 con todos los errores encontrados. */
CREATE OR ALTER PROCEDURE dbo.usp_promocion_validar
    @codigo                   VARCHAR(30),
    @nombre                   NVARCHAR(150),
    @categoria_id             INT,
    @tipo                     VARCHAR(20),
    @parametros               NVARCHAR(4000),
    @vigente_desde            DATE,
    @vigente_hasta            DATE,
    @parametros_normalizados  NVARCHAR(4000) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @errores NVARCHAR(2048) = N'';
    DECLARE @porcentaje DECIMAL(5, 2),
            @tope DECIMAL(12, 2),
            @monto DECIMAL(12, 2),
            @compra_minima DECIMAL(12, 2),
            @producto_id INT,
            @precio DECIMAL(12, 2);

    SET @parametros_normalizados = NULL;

    IF NULLIF(LTRIM(RTRIM(@codigo)), '') IS NULL
        SET @errores += N'El código es obligatorio. ';
    IF NULLIF(LTRIM(RTRIM(@nombre)), N'') IS NULL
        SET @errores += N'El nombre es obligatorio. ';
    IF NOT EXISTS (SELECT 1 FROM dbo.categoria WHERE id = @categoria_id)
        SET @errores += N'La categoría no existe. ';
    IF @vigente_desde IS NULL OR @vigente_hasta IS NULL
        SET @errores += N'Las fechas de vigencia son obligatorias. ';
    ELSE IF @vigente_hasta < @vigente_desde
        SET @errores += N'La fecha de fin no puede ser anterior a la de inicio. ';

    IF @tipo IS NULL OR @tipo NOT IN ('PORCENTAJE', 'MONTO_FIJO', 'DOS_POR_UNO', 'PRECIO_ESPECIAL')
        SET @errores += N'El tipo de promoción no es válido. ';
    ELSE IF @parametros IS NULL OR ISJSON(@parametros) = 0
        SET @errores += N'Los parámetros deben ser un JSON válido. ';
    ELSE IF @tipo = 'PORCENTAJE'
    BEGIN
        SET @porcentaje = TRY_CONVERT(DECIMAL(5, 2), JSON_VALUE(@parametros, '$.porcentaje'));
        SET @tope = TRY_CONVERT(DECIMAL(12, 2), JSON_VALUE(@parametros, '$.tope'));

        IF @porcentaje IS NULL OR @porcentaje NOT BETWEEN 1 AND 90
            SET @errores += N'El porcentaje debe estar entre 1 y 90. ';
        IF JSON_VALUE(@parametros, '$.tope') IS NOT NULL AND (@tope IS NULL OR @tope <= 0)
            SET @errores += N'El tope, si se indica, debe ser mayor que 0. ';

        SET @parametros_normalizados = (
            SELECT @porcentaje AS porcentaje, @tope AS tope
            FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
        );
    END
    ELSE IF @tipo = 'MONTO_FIJO'
    BEGIN
        SET @monto = TRY_CONVERT(DECIMAL(12, 2), JSON_VALUE(@parametros, '$.monto'));
        SET @compra_minima = TRY_CONVERT(DECIMAL(12, 2), JSON_VALUE(@parametros, '$.compraMinima'));

        IF @monto IS NULL OR @monto <= 0
            SET @errores += N'El monto debe ser mayor que 0. ';
        IF @compra_minima IS NULL OR @compra_minima < 0
            SET @errores += N'La compra mínima es obligatoria y no puede ser negativa. ';

        SET @parametros_normalizados = (
            SELECT @monto AS monto, @compra_minima AS compraMinima
            FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
        );
    END
    ELSE IF @tipo = 'DOS_POR_UNO'
    BEGIN
        SET @producto_id = TRY_CONVERT(INT, JSON_VALUE(@parametros, '$.productoId'));

        IF @producto_id IS NULL
            SET @errores += N'El producto es obligatorio. ';
        ELSE IF NOT EXISTS (
            SELECT 1 FROM dbo.producto
            WHERE id = @producto_id AND categoria_id = @categoria_id AND activo = 1
        )
            SET @errores += N'El producto no existe, no está activo o no pertenece a la categoría. ';

        SET @parametros_normalizados = (
            SELECT @producto_id AS productoId
            FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
        );
    END
    ELSE IF @tipo = 'PRECIO_ESPECIAL'
    BEGIN
        SET @precio = TRY_CONVERT(DECIMAL(12, 2), JSON_VALUE(@parametros, '$.precio'));

        IF @precio IS NULL OR @precio <= 0
            SET @errores += N'El precio especial debe ser mayor que 0. ';

        SET @parametros_normalizados = (
            SELECT @precio AS precio
            FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
        );
    END

    IF @errores <> N''
    BEGIN
        SET @errores = RTRIM(@errores);
        THROW 50001, @errores, 1;
    END
END
GO

/* Listado paginado con filtros opcionales (NULL = sin filtro).
   @vigencia: 'VIGENTE' | 'PROXIMA' | 'VENCIDA'.
   Devuelve una página y el total de registros en @total_registros. */
CREATE OR ALTER PROCEDURE dbo.usp_promocion_listar
    @categoria_id     INT           = NULL,
    @tipo             VARCHAR(20)   = NULL,
    @activo           BIT           = NULL,
    @vigencia         VARCHAR(10)   = NULL,
    @busqueda         NVARCHAR(100) = NULL,
    @hoy              DATE          = NULL,
    @pagina           INT           = 1,
    @tamano_pagina    INT           = 10,
    @total_registros  INT           = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    SET @hoy = COALESCE(@hoy, CAST(SYSDATETIME() AS DATE));
    SET @pagina = CASE WHEN @pagina IS NULL OR @pagina < 1 THEN 1 ELSE @pagina END;
    SET @tamano_pagina = CASE
        WHEN @tamano_pagina IS NULL OR @tamano_pagina < 1 THEN 10
        WHEN @tamano_pagina > 100 THEN 100
        ELSE @tamano_pagina
    END;
    SET @busqueda = NULLIF(LTRIM(RTRIM(@busqueda)), N'');

    IF @vigencia IS NOT NULL AND @vigencia NOT IN ('VIGENTE', 'PROXIMA', 'VENCIDA')
        THROW 50001, N'El filtro de vigencia no es válido.', 1;

    -- La búsqueda usa LIKE con el valor como parámetro (sin SQL dinámico).
    -- Se escapan los comodines para que el usuario busque texto literal.
    DECLARE @patron NVARCHAR(210) = NULL;
    IF @busqueda IS NOT NULL
        SET @patron = N'%' + REPLACE(REPLACE(REPLACE(@busqueda, N'[', N'[[]'), N'%', N'[%]'), N'_', N'[_]') + N'%';

    SELECT @total_registros = COUNT(*)
    FROM dbo.promocion AS p
    WHERE (@categoria_id IS NULL OR p.categoria_id = @categoria_id)
      AND (@tipo IS NULL OR p.tipo = @tipo)
      AND (@activo IS NULL OR p.activo = @activo)
      AND (@vigencia IS NULL
           OR (@vigencia = 'VIGENTE' AND p.vigente_desde <= @hoy AND p.vigente_hasta >= @hoy)
           OR (@vigencia = 'PROXIMA' AND p.vigente_desde > @hoy)
           OR (@vigencia = 'VENCIDA' AND p.vigente_hasta < @hoy))
      AND (@patron IS NULL OR p.codigo LIKE @patron OR p.nombre LIKE @patron)
    OPTION (RECOMPILE);

    SELECT d.*
    FROM dbo.fn_promocion_detalle(@hoy) AS d
    WHERE (@categoria_id IS NULL OR d.categoria_id = @categoria_id)
      AND (@tipo IS NULL OR d.tipo = @tipo)
      AND (@activo IS NULL OR d.activo = @activo)
      AND (@vigencia IS NULL
           OR (@vigencia = 'VIGENTE' AND d.vigente_desde <= @hoy AND d.vigente_hasta >= @hoy)
           OR (@vigencia = 'PROXIMA' AND d.vigente_desde > @hoy)
           OR (@vigencia = 'VENCIDA' AND d.vigente_hasta < @hoy))
      AND (@patron IS NULL OR d.codigo LIKE @patron OR d.nombre LIKE @patron)
    ORDER BY d.actualizado_en DESC, d.id DESC
    OFFSET (@pagina - 1) * @tamano_pagina ROWS
    FETCH NEXT @tamano_pagina ROWS ONLY
    OPTION (RECOMPILE);
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_promocion_obtener
    @id   INT,
    @hoy  DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET @hoy = COALESCE(@hoy, CAST(SYSDATETIME() AS DATE));

    SELECT d.* FROM dbo.fn_promocion_detalle(@hoy) AS d WHERE d.id = @id;
END
GO

/* Crea una promoción y su registro de historial en la misma transacción. */
CREATE OR ALTER PROCEDURE dbo.usp_promocion_crear
    @codigo         VARCHAR(30),
    @nombre         NVARCHAR(150),
    @categoria_id   INT,
    @tipo           VARCHAR(20),
    @parametros     NVARCHAR(4000),
    @vigente_desde  DATE,
    @vigente_hasta  DATE,
    @activo         BIT = 1,
    @usuario        NVARCHAR(100),
    @hoy            DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @parametros_ok NVARCHAR(4000);
    DECLARE @id INT;

    SET @codigo = UPPER(LTRIM(RTRIM(@codigo)));
    SET @nombre = LTRIM(RTRIM(@nombre));

    IF NULLIF(LTRIM(RTRIM(@usuario)), N'') IS NULL
        THROW 50001, N'El usuario de auditoría es obligatorio.', 1;

    EXEC dbo.usp_promocion_validar
        @codigo, @nombre, @categoria_id, @tipo, @parametros, @vigente_desde, @vigente_hasta,
        @parametros_normalizados = @parametros_ok OUTPUT;

    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO dbo.promocion
            (codigo, nombre, categoria_id, tipo, parametros, vigente_desde, vigente_hasta, activo,
             creado_por, actualizado_por)
        VALUES
            (@codigo, @nombre, @categoria_id, @tipo, @parametros_ok, @vigente_desde, @vigente_hasta,
             COALESCE(@activo, 1), @usuario, @usuario);

        SET @id = CAST(SCOPE_IDENTITY() AS INT);

        INSERT INTO dbo.promocion_historial (promocion_id, operacion, valores_anteriores, valores_nuevos, usuario)
        VALUES (@id, 'CREAR', NULL, dbo.fn_promocion_snapshot(@id), @usuario);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() IN (2601, 2627)
            THROW 50004, N'Ya existe una promoción con ese código.', 1;
        THROW;
    END CATCH

    EXEC dbo.usp_promocion_obtener @id = @id, @hoy = @hoy;
END
GO

/* Actualiza una promoción con control de concurrencia optimista.
   @version es el rowversion que el usuario tenía al abrir el formulario:
   si otra persona guardó entre medio, el rowversion ya cambió y se lanza 50003
   en lugar de sobrescribir. El historial se escribe en la misma transacción.
   Si no hubo cambios reales, no se toca la fila ni se genera historial. */
CREATE OR ALTER PROCEDURE dbo.usp_promocion_actualizar
    @id             INT,
    @version        BINARY(8),
    @codigo         VARCHAR(30),
    @nombre         NVARCHAR(150),
    @categoria_id   INT,
    @tipo           VARCHAR(20),
    @parametros     NVARCHAR(4000),
    @vigente_desde  DATE,
    @vigente_hasta  DATE,
    @activo         BIT,
    @usuario        NVARCHAR(100),
    @hoy            DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @parametros_ok NVARCHAR(4000);
    DECLARE @antes NVARCHAR(MAX), @despues NVARCHAR(MAX);
    DECLARE @version_actual BINARY(8);

    SET @codigo = UPPER(LTRIM(RTRIM(@codigo)));
    SET @nombre = LTRIM(RTRIM(@nombre));

    IF NULLIF(LTRIM(RTRIM(@usuario)), N'') IS NULL
        THROW 50001, N'El usuario de auditoría es obligatorio.', 1;
    IF @version IS NULL
        THROW 50001, N'La versión es obligatoria para actualizar.', 1;

    EXEC dbo.usp_promocion_validar
        @codigo, @nombre, @categoria_id, @tipo, @parametros, @vigente_desde, @vigente_hasta,
        @parametros_normalizados = @parametros_ok OUTPUT;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- UPDLOCK + HOLDLOCK: nadie más puede modificar la fila hasta el COMMIT.
        SELECT @version_actual = p.[version]
        FROM dbo.promocion AS p WITH (UPDLOCK, HOLDLOCK)
        WHERE p.id = @id;

        IF @version_actual IS NULL
            THROW 50002, N'La promoción no existe.', 1;

        IF @version_actual <> @version
            THROW 50003, N'La promoción fue modificada por otra persona mientras la editabas.', 1;

        SET @antes = dbo.fn_promocion_snapshot(@id);
        SET @despues = (
            SELECT
                @codigo AS codigo,
                @nombre AS nombre,
                @categoria_id AS categoria_id,
                @tipo AS tipo,
                JSON_QUERY(@parametros_ok) AS parametros,
                @vigente_desde AS vigente_desde,
                @vigente_hasta AS vigente_hasta,
                COALESCE(@activo, CAST(1 AS BIT)) AS activo
            FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
        );

        IF @antes <> @despues
        BEGIN
            -- El WHERE con [version] es redundante con el bloqueo, pero deja explícita la regla.
            UPDATE dbo.promocion
            SET codigo          = @codigo,
                nombre          = @nombre,
                categoria_id    = @categoria_id,
                tipo            = @tipo,
                parametros      = @parametros_ok,
                vigente_desde   = @vigente_desde,
                vigente_hasta   = @vigente_hasta,
                activo          = COALESCE(@activo, 1),
                actualizado_por = @usuario,
                actualizado_en  = SYSUTCDATETIME()
            WHERE id = @id AND [version] = @version;

            IF @@ROWCOUNT = 0
                THROW 50003, N'La promoción fue modificada por otra persona mientras la editabas.', 1;

            INSERT INTO dbo.promocion_historial (promocion_id, operacion, valores_anteriores, valores_nuevos, usuario)
            VALUES (@id, 'ACTUALIZAR', @antes, dbo.fn_promocion_snapshot(@id), @usuario);
        END

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() IN (2601, 2627)
            THROW 50004, N'Ya existe una promoción con ese código.', 1;
        THROW;
    END CATCH

    EXEC dbo.usp_promocion_obtener @id = @id, @hoy = @hoy;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_promocion_historial
    @promocion_id INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT h.id, h.promocion_id, h.operacion, h.valores_anteriores, h.valores_nuevos, h.usuario, h.fecha
    FROM dbo.promocion_historial AS h
    WHERE h.promocion_id = @promocion_id
    ORDER BY h.fecha DESC, h.id DESC;
END
GO

/* =============================================================================
   CATÁLOGOS
============================================================================= */
CREATE OR ALTER PROCEDURE dbo.usp_categoria_listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT id, codigo, nombre FROM dbo.categoria ORDER BY nombre;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_producto_listar
    @categoria_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT id, sku, nombre, categoria_id, precio_base
    FROM dbo.producto
    WHERE activo = 1
      AND (@categoria_id IS NULL OR categoria_id = @categoria_id)
    ORDER BY nombre
    OPTION (RECOMPILE);
END
GO

/* =============================================================================
   RECÁLCULO DE PRECIOS
============================================================================= */

/* Cierra como ERROR las ejecuciones activas que llevan más de @minutos sin
   reportar progreso (el proceso murió: reinicio del servidor, caída, etc.).
   Se llama al iniciar una ejecución y al arrancar la aplicación. */
CREATE OR ALTER PROCEDURE dbo.usp_recalculo_cerrar_huerfanas
    @minutos   INT = 2,
    @cerradas  INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.recalculo_ejecucion
    SET estado         = 'ERROR',
        activa         = 0,
        fin            = SYSUTCDATETIME(),
        actualizado_en = SYSUTCDATETIME(),
        mensaje        = CONCAT(N'Ejecución abandonada: el proceso no reportó avance en más de ', @minutos, N' minuto(s).')
    WHERE activa = 1
      AND actualizado_en < DATEADD(MINUTE, -@minutos, SYSUTCDATETIME());

    SET @cerradas = @@ROWCOUNT;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_recalculo_obtener
    @id INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT id, estado, progreso, iniciado_por, inicio, fin, productos_procesados, productos_total,
           mensaje, actualizado_en, activa
    FROM dbo.recalculo_ejecucion
    WHERE id = @id;
END
GO

/* Registra una nueva ejecución en estado PENDIENTE y devuelve la fila.
   Garantías contra dos ejecuciones simultáneas:
     1) sp_getapplock serializa las solicitudes concurrentes de inicio.
     2) El índice único filtrado UX_recalculo_una_activa lo impide a nivel de BD
        aunque alguien inserte directo en la tabla. */
CREATE OR ALTER PROCEDURE dbo.usp_recalculo_iniciar
    @usuario NVARCHAR(100),
    @minutos_huerfana INT = 2
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @id INT, @activa_id INT, @resultado INT, @mensaje NVARCHAR(2048);

    IF NULLIF(LTRIM(RTRIM(@usuario)), N'') IS NULL
        THROW 50001, N'El usuario es obligatorio.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        EXEC @resultado = sp_getapplock
            @Resource = N'recalculo_iniciar',
            @LockMode = N'Exclusive',
            @LockOwner = N'Transaction',
            @LockTimeout = 10000;

        IF @resultado < 0
            THROW 50005, N'No se pudo obtener el bloqueo para iniciar el recálculo. Intenta de nuevo.', 1;

        EXEC dbo.usp_recalculo_cerrar_huerfanas @minutos = @minutos_huerfana;

        SELECT @activa_id = id FROM dbo.recalculo_ejecucion WHERE activa = 1;
        IF @activa_id IS NOT NULL
        BEGIN
            SET @mensaje = CONCAT(N'Ya hay un recálculo en curso (ejecución #', @activa_id, N').');
            THROW 50005, @mensaje, 1;
        END

        INSERT INTO dbo.recalculo_ejecucion (estado, progreso, iniciado_por, productos_total)
        VALUES ('PENDIENTE', 0, @usuario, (SELECT COUNT(*) FROM dbo.producto WHERE activo = 1));

        SET @id = CAST(SCOPE_IDENTITY() AS INT);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() IN (2601, 2627)
            THROW 50005, N'Ya hay un recálculo en curso.', 1;
        THROW;
    END CATCH

    EXEC dbo.usp_recalculo_obtener @id = @id;
END
GO

/* Latido del proceso: actualiza progreso y pasa a EN_CURSO.
   Si la ejecución ya no está activa (p. ej. se cerró como huérfana) lanza 50002
   para que el proceso se detenga. */
CREATE OR ALTER PROCEDURE dbo.usp_recalculo_reportar_progreso
    @id                    INT,
    @progreso              TINYINT,
    @productos_procesados  INT
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.recalculo_ejecucion
    SET estado               = 'EN_CURSO',
        progreso             = CASE WHEN @progreso > 99 THEN 99 ELSE @progreso END, -- 100 solo al finalizar OK
        productos_procesados = @productos_procesados,
        actualizado_en       = SYSUTCDATETIME()
    WHERE id = @id AND activa = 1;

    IF @@ROWCOUNT = 0
        THROW 50002, N'La ejecución no existe o ya no está activa.', 1;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_recalculo_finalizar
    @id                    INT,
    @estado                VARCHAR(10),
    @productos_procesados  INT,
    @mensaje               NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @estado NOT IN ('OK', 'ERROR')
        THROW 50001, N'El estado final debe ser OK o ERROR.', 1;

    UPDATE dbo.recalculo_ejecucion
    SET estado               = @estado,
        progreso             = CASE WHEN @estado = 'OK' THEN 100 ELSE progreso END,
        productos_procesados = @productos_procesados,
        mensaje              = @mensaje,
        fin                  = SYSUTCDATETIME(),
        actualizado_en       = SYSUTCDATETIME(),
        activa               = 0
    WHERE id = @id AND activa = 1;

    IF @@ROWCOUNT = 0
        THROW 50002, N'La ejecución no existe o ya no está activa.', 1;
END
GO

/* Ejecución activa (si la hay). Si no hay ninguna, no devuelve filas. */
CREATE OR ALTER PROCEDURE dbo.usp_recalculo_activa
AS
BEGIN
    SET NOCOUNT ON;

    SELECT id, estado, progreso, iniciado_por, inicio, fin, productos_procesados, productos_total,
           mensaje, actualizado_en, activa
    FROM dbo.recalculo_ejecucion
    WHERE activa = 1;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_recalculo_listar
    @pagina           INT = 1,
    @tamano_pagina    INT = 10,
    @total_registros  INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    SET @pagina = CASE WHEN @pagina IS NULL OR @pagina < 1 THEN 1 ELSE @pagina END;
    SET @tamano_pagina = CASE
        WHEN @tamano_pagina IS NULL OR @tamano_pagina < 1 THEN 10
        WHEN @tamano_pagina > 100 THEN 100
        ELSE @tamano_pagina
    END;

    SELECT @total_registros = COUNT(*) FROM dbo.recalculo_ejecucion;

    SELECT id, estado, progreso, iniciado_por, inicio, fin, productos_procesados, productos_total,
           mensaje, actualizado_en, activa
    FROM dbo.recalculo_ejecucion
    ORDER BY inicio DESC, id DESC
    OFFSET (@pagina - 1) * @tamano_pagina ROWS
    FETCH NEXT @tamano_pagina ROWS ONLY;
END
GO
