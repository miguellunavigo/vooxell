/* =============================================================================
   02_tables.sql
   Tablas, restricciones e índices.
   Idempotente: solo crea lo que no existe (no borra datos).

   Tablas adicionales a las pedidas (justificación en el README):
     - categoria : catálogo para el filtro y para la FK de promocion.categoria_id
                   (evita textos libres con variantes "Lácteos" / "lacteos").
     - producto  : catálogo para el parámetro de DOS_POR_UNO y para saber cuántos
                   productos procesa el recálculo.
============================================================================= */
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;  -- requerido por índices filtrados y FOR JSON
GO
USE PromocionesDB;
GO

/* ---------------------------------------------------------------- categoria */
IF OBJECT_ID(N'dbo.categoria', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.categoria
    (
        id      INT IDENTITY(1, 1) NOT NULL,
        codigo  VARCHAR(20)        NOT NULL,
        nombre  NVARCHAR(100)      NOT NULL,
        CONSTRAINT PK_categoria PRIMARY KEY CLUSTERED (id),
        CONSTRAINT UQ_categoria_codigo UNIQUE (codigo)
    );
END
GO

/* ----------------------------------------------------------------- producto */
IF OBJECT_ID(N'dbo.producto', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.producto
    (
        id            INT IDENTITY(1, 1) NOT NULL,
        sku           VARCHAR(20)        NOT NULL,
        nombre        NVARCHAR(150)      NOT NULL,
        categoria_id  INT                NOT NULL,
        precio_base   DECIMAL(12, 2)     NOT NULL,
        activo        BIT                NOT NULL CONSTRAINT DF_producto_activo DEFAULT (1),
        CONSTRAINT PK_producto PRIMARY KEY CLUSTERED (id),
        CONSTRAINT UQ_producto_sku UNIQUE (sku),
        CONSTRAINT FK_producto_categoria FOREIGN KEY (categoria_id) REFERENCES dbo.categoria (id),
        CONSTRAINT CK_producto_precio CHECK (precio_base > 0)
    );

    CREATE INDEX IX_producto_categoria ON dbo.producto (categoria_id);
END
GO

/* ---------------------------------------------------------------- promocion */
IF OBJECT_ID(N'dbo.promocion', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.promocion
    (
        id               INT IDENTITY(1, 1) NOT NULL,
        codigo           VARCHAR(30)        NOT NULL,
        nombre           NVARCHAR(150)      NOT NULL,
        categoria_id     INT                NOT NULL,
        tipo             VARCHAR(20)        NOT NULL,
        parametros       NVARCHAR(4000)     NOT NULL,   -- JSON, depende del tipo
        vigente_desde    DATE               NOT NULL,
        vigente_hasta    DATE               NOT NULL,
        activo           BIT                NOT NULL CONSTRAINT DF_promocion_activo DEFAULT (1),
        [version]        ROWVERSION         NOT NULL,   -- control de concurrencia optimista
        creado_por       NVARCHAR(100)      NOT NULL,
        creado_en        DATETIME2(3)       NOT NULL CONSTRAINT DF_promocion_creado_en DEFAULT (SYSUTCDATETIME()),
        actualizado_por  NVARCHAR(100)      NOT NULL,
        actualizado_en   DATETIME2(3)       NOT NULL CONSTRAINT DF_promocion_actualizado_en DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_promocion PRIMARY KEY CLUSTERED (id),
        CONSTRAINT UQ_promocion_codigo UNIQUE (codigo),
        CONSTRAINT FK_promocion_categoria FOREIGN KEY (categoria_id) REFERENCES dbo.categoria (id),
        CONSTRAINT CK_promocion_tipo CHECK (tipo IN ('PORCENTAJE', 'MONTO_FIJO', 'DOS_POR_UNO', 'PRECIO_ESPECIAL')),
        CONSTRAINT CK_promocion_parametros_json CHECK (ISJSON(parametros) = 1),
        CONSTRAINT CK_promocion_vigencia CHECK (vigente_hasta >= vigente_desde),
        -- Defensa en profundidad: la app y el SP ya validan, pero la tabla no acepta
        -- parámetros incoherentes con el tipo aunque alguien escriba directo.
        CONSTRAINT CK_promocion_parametros_tipo CHECK (
               (tipo = 'PORCENTAJE'
                    AND TRY_CONVERT(DECIMAL(5, 2), JSON_VALUE(parametros, '$.porcentaje')) BETWEEN 1 AND 90)
            OR (tipo = 'MONTO_FIJO'
                    AND TRY_CONVERT(DECIMAL(12, 2), JSON_VALUE(parametros, '$.monto')) > 0
                    AND TRY_CONVERT(DECIMAL(12, 2), JSON_VALUE(parametros, '$.compraMinima')) >= 0)
            OR (tipo = 'DOS_POR_UNO'
                    AND TRY_CONVERT(INT, JSON_VALUE(parametros, '$.productoId')) > 0)
            OR (tipo = 'PRECIO_ESPECIAL'
                    AND TRY_CONVERT(DECIMAL(12, 2), JSON_VALUE(parametros, '$.precio')) > 0)
        )
    );

    CREATE INDEX IX_promocion_categoria ON dbo.promocion (categoria_id) INCLUDE (tipo, activo, vigente_desde, vigente_hasta);
    CREATE INDEX IX_promocion_tipo ON dbo.promocion (tipo) INCLUDE (categoria_id, activo, vigente_desde, vigente_hasta);
    CREATE INDEX IX_promocion_vigencia ON dbo.promocion (vigente_desde, vigente_hasta) INCLUDE (activo);
END
GO

/* ------------------------------------------------------ promocion_historial */
IF OBJECT_ID(N'dbo.promocion_historial', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.promocion_historial
    (
        id                  BIGINT IDENTITY(1, 1) NOT NULL,
        promocion_id        INT                   NOT NULL,
        operacion           VARCHAR(10)           NOT NULL,
        valores_anteriores  NVARCHAR(MAX)         NULL,      -- JSON; NULL en la creación
        valores_nuevos      NVARCHAR(MAX)         NOT NULL,  -- JSON
        usuario             NVARCHAR(100)         NOT NULL,
        fecha               DATETIME2(3)          NOT NULL CONSTRAINT DF_promocion_historial_fecha DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_promocion_historial PRIMARY KEY CLUSTERED (id),
        CONSTRAINT FK_promocion_historial_promocion FOREIGN KEY (promocion_id) REFERENCES dbo.promocion (id),
        CONSTRAINT CK_promocion_historial_operacion CHECK (operacion IN ('CREAR', 'ACTUALIZAR')),
        CONSTRAINT CK_promocion_historial_anteriores_json CHECK (valores_anteriores IS NULL OR ISJSON(valores_anteriores) = 1),
        CONSTRAINT CK_promocion_historial_nuevos_json CHECK (ISJSON(valores_nuevos) = 1)
    );

    CREATE INDEX IX_promocion_historial_promocion ON dbo.promocion_historial (promocion_id, fecha DESC);
END
GO

/* ------------------------------------------------------ recalculo_ejecucion */
IF OBJECT_ID(N'dbo.recalculo_ejecucion', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.recalculo_ejecucion
    (
        id                    INT IDENTITY(1, 1) NOT NULL,
        estado                VARCHAR(10)        NOT NULL CONSTRAINT DF_recalculo_estado DEFAULT ('PENDIENTE'),
        progreso              TINYINT            NOT NULL CONSTRAINT DF_recalculo_progreso DEFAULT (0),
        iniciado_por          NVARCHAR(100)      NOT NULL,
        inicio                DATETIME2(3)       NOT NULL CONSTRAINT DF_recalculo_inicio DEFAULT (SYSUTCDATETIME()),
        fin                   DATETIME2(3)       NULL,
        productos_procesados  INT                NOT NULL CONSTRAINT DF_recalculo_procesados DEFAULT (0),
        productos_total       INT                NOT NULL CONSTRAINT DF_recalculo_total DEFAULT (0),
        mensaje               NVARCHAR(500)      NULL,
        -- Último latido del proceso: permite detectar ejecuciones huérfanas
        -- (p. ej. el servidor se reinició a mitad del proceso).
        actualizado_en        DATETIME2(3)       NOT NULL CONSTRAINT DF_recalculo_actualizado_en DEFAULT (SYSUTCDATETIME()),
        -- 1 mientras la ejecución está PENDIENTE o EN_CURSO. Junto con el índice único
        -- filtrado UX_recalculo_una_activa, la BD garantiza que nunca haya dos activas.
        activa                BIT                NOT NULL CONSTRAINT DF_recalculo_activa DEFAULT (1),
        CONSTRAINT PK_recalculo_ejecucion PRIMARY KEY CLUSTERED (id),
        CONSTRAINT CK_recalculo_estado CHECK (estado IN ('PENDIENTE', 'EN_CURSO', 'OK', 'ERROR')),
        CONSTRAINT CK_recalculo_progreso CHECK (progreso BETWEEN 0 AND 100),
        CONSTRAINT CK_recalculo_activa CHECK (
               (activa = 1 AND estado IN ('PENDIENTE', 'EN_CURSO') AND fin IS NULL)
            OR (activa = 0 AND estado IN ('OK', 'ERROR') AND fin IS NOT NULL)
        ),
        CONSTRAINT CK_recalculo_productos CHECK (productos_procesados >= 0 AND productos_total >= 0)
    );

    CREATE UNIQUE INDEX UX_recalculo_una_activa ON dbo.recalculo_ejecucion (activa) WHERE activa = 1;
    CREATE INDEX IX_recalculo_inicio ON dbo.recalculo_ejecucion (inicio DESC);
END
GO
