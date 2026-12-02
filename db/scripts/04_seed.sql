/* =============================================================================
   04_seed.sql
   Datos de prueba FICTICIOS. Solo inserta si las tablas están vacías,
   así que se puede ejecutar varias veces sin duplicar.
   Las fechas de vigencia se calculan respecto a hoy para que siempre haya
   promociones vigentes, próximas y vencidas.
============================================================================= */
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;  -- requerido por índices filtrados y FOR JSON
GO
USE PromocionesDB;
GO

/* --------------------------------------------------------------- categorías */
IF NOT EXISTS (SELECT 1 FROM dbo.categoria)
BEGIN
    INSERT INTO dbo.categoria (codigo, nombre)
    VALUES ('LACT', N'Lácteos'),
           ('PANA', N'Panadería'),
           ('BEBI', N'Bebidas'),
           ('LIMP', N'Limpieza del hogar'),
           ('FRUV', N'Frutas y verduras'),
           ('CARN', N'Carnes y embutidos'),
           ('ABAR', N'Abarrotes'),
           ('CUPE', N'Cuidado personal');
END
GO

/* ---------------------------------------------------------------- productos */
IF NOT EXISTS (SELECT 1 FROM dbo.producto)
BEGIN
    INSERT INTO dbo.producto (sku, nombre, categoria_id, precio_base)
    SELECT v.sku, v.nombre, c.id, v.precio
    FROM (VALUES
        ('LACT-001', N'Leche entera Vaca Feliz 1 L',          'LACT',  1.25),
        ('LACT-002', N'Yogur natural Prado Verde 500 g',      'LACT',  2.10),
        ('LACT-003', N'Queso fresco La Colina 400 g',         'LACT',  4.80),
        ('LACT-004', N'Mantequilla Campo Sol 200 g',          'LACT',  3.35),
        ('LACT-005', N'Leche deslactosada Vaca Feliz 1 L',    'LACT',  1.45),
        ('PANA-001', N'Pan de molde integral Trigal 600 g',   'PANA',  2.70),
        ('PANA-002', N'Croissant de mantequilla x4',          'PANA',  3.20),
        ('PANA-003', N'Baguette rústica',                     'PANA',  1.10),
        ('PANA-004', N'Galletas de avena Trigal 300 g',       'PANA',  2.25),
        ('PANA-005', N'Tostadas clásicas Trigal 250 g',       'PANA',  1.95),
        ('BEBI-001', N'Agua mineral Manantial 2 L',           'BEBI',  0.90),
        ('BEBI-002', N'Jugo de naranja Huerto 1 L',           'BEBI',  2.40),
        ('BEBI-003', N'Refresco cola Burbuja 1.5 L',          'BEBI',  1.80),
        ('BEBI-004', N'Té helado limón Hoja 500 ml',          'BEBI',  1.15),
        ('BEBI-005', N'Café molido Altura 250 g',             'BEBI',  5.60),
        ('LIMP-001', N'Detergente líquido Espuma 3 L',        'LIMP',  9.90),
        ('LIMP-002', N'Lavavajillas Brillo 750 ml',           'LIMP',  2.30),
        ('LIMP-003', N'Desinfectante multiuso Pino 1 L',      'LIMP',  3.10),
        ('LIMP-004', N'Papel higiénico Suave x12',            'LIMP',  6.75),
        ('LIMP-005', N'Esponjas multiuso x3',                 'LIMP',  1.60),
        ('FRUV-001', N'Manzana roja (kg)',                    'FRUV',  2.20),
        ('FRUV-002', N'Plátano (kg)',                         'FRUV',  1.30),
        ('FRUV-003', N'Tomate (kg)',                          'FRUV',  1.75),
        ('FRUV-004', N'Palta (kg)',                           'FRUV',  4.10),
        ('FRUV-005', N'Lechuga hidropónica (unidad)',         'FRUV',  1.05),
        ('CARN-001', N'Pechuga de pollo (kg)',                'CARN',  6.90),
        ('CARN-002', N'Carne molida especial (kg)',           'CARN',  8.40),
        ('CARN-003', N'Jamón cocido Ahumados 200 g',          'CARN',  3.65),
        ('CARN-004', N'Salchichas de pavo x10',               'CARN',  4.25),
        ('CARN-005', N'Lomo de cerdo (kg)',                   'CARN',  9.10),
        ('ABAR-001', N'Arroz extra Grano de Oro 5 kg',        'ABAR',  7.80),
        ('ABAR-002', N'Aceite vegetal Girasol 1 L',           'ABAR',  3.40),
        ('ABAR-003', N'Fideos spaghetti Nonna 500 g',         'ABAR',  1.20),
        ('ABAR-004', N'Azúcar rubia Dulzura 1 kg',            'ABAR',  1.35),
        ('ABAR-005', N'Atún en aceite Marea 170 g',           'ABAR',  1.90),
        ('CUPE-001', N'Champú Brisa 400 ml',                  'CUPE',  4.50),
        ('CUPE-002', N'Jabón de tocador Nube x3',             'CUPE',  2.60),
        ('CUPE-003', N'Pasta dental Fresca 90 g',             'CUPE',  1.70),
        ('CUPE-004', N'Desodorante Brisa 150 ml',             'CUPE',  3.80),
        ('CUPE-005', N'Cepillo dental suave x2',              'CUPE',  2.95)
    ) AS v (sku, nombre, categoria_codigo, precio)
    INNER JOIN dbo.categoria AS c ON c.codigo = v.categoria_codigo;
END
GO

/* ------------------------------------------------------------- promociones */
IF NOT EXISTS (SELECT 1 FROM dbo.promocion)
BEGIN
    DECLARE @hoy DATE = CAST(SYSDATETIME() AS DATE);
    DECLARE @usuario NVARCHAR(100) = N'seed';

    BEGIN TRANSACTION;

    ;WITH numeros AS (
        SELECT TOP (48) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
        FROM sys.all_objects
    ),
    base AS (
        SELECT
            n.n,
            c.id AS categoria_id,
            c.nombre AS categoria_nombre,
            CASE n.n % 4
                WHEN 1 THEN 'PORCENTAJE'
                WHEN 2 THEN 'MONTO_FIJO'
                WHEN 3 THEN 'DOS_POR_UNO'
                ELSE 'PRECIO_ESPECIAL'
            END AS tipo,
            -- Inicio entre 60 días atrás y 59 adelante; duración entre 15 y 74 días.
            DATEADD(DAY, ((n.n * 37) % 120) - 60, @hoy) AS desde,
            15 + ((n.n * 11) % 60) AS dias,
            prod.id AS producto_id,
            prod.nombre AS producto_nombre,
            prod.precio_base
        FROM numeros AS n
        INNER JOIN dbo.categoria AS c ON c.id = ((n.n - 1) % 8) + 1
        CROSS APPLY (
            SELECT p.id, p.nombre, p.precio_base
            FROM dbo.producto AS p
            WHERE p.categoria_id = c.id
            ORDER BY p.id
            OFFSET (n.n % 5) ROWS FETCH NEXT 1 ROWS ONLY
        ) AS prod
    )
    INSERT INTO dbo.promocion
        (codigo, nombre, categoria_id, tipo, parametros, vigente_desde, vigente_hasta, activo,
         creado_por, actualizado_por, creado_en, actualizado_en)
    SELECT
        CONCAT('PROMO-', RIGHT(CONCAT('000', b.n), 3)),
        CASE b.tipo
            WHEN 'PORCENTAJE'      THEN CONCAT(5 + (b.n * 7) % 60, N'% de descuento en ', b.categoria_nombre)
            WHEN 'MONTO_FIJO'      THEN CONCAT(N'S/ ', 5 + (b.n % 6) * 5, N' menos en ', b.categoria_nombre)
            WHEN 'DOS_POR_UNO'     THEN CONCAT(N'2x1 en ', b.producto_nombre)
            ELSE                        CONCAT(N'Precio especial: ', b.producto_nombre)
        END,
        b.categoria_id,
        b.tipo,
        CASE b.tipo
            WHEN 'PORCENTAJE' THEN CONCAT(
                '{"porcentaje":', 5 + (b.n * 7) % 60, '.00,"tope":',
                CASE WHEN b.n % 2 = 0 THEN CONCAT(20 + b.n, '.00') ELSE 'null' END, '}')
            WHEN 'MONTO_FIJO' THEN CONCAT(
                '{"monto":', 5 + (b.n % 6) * 5, '.00,"compraMinima":', 50 + (b.n % 5) * 25, '.00}')
            WHEN 'DOS_POR_UNO' THEN CONCAT('{"productoId":', b.producto_id, '}')
            ELSE CONCAT('{"precio":', CAST(b.precio_base * 0.8 AS DECIMAL(12, 2)), '}')
        END,
        b.desde,
        DATEADD(DAY, b.dias, b.desde),
        CASE WHEN b.n % 7 = 0 THEN 0 ELSE 1 END,
        @usuario,
        @usuario,
        DATEADD(MINUTE, -b.n * 90, SYSUTCDATETIME()),
        DATEADD(MINUTE, -b.n * 90, SYSUTCDATETIME())
    FROM base AS b
    ORDER BY b.n;

    -- Cada promoción sembrada tiene su registro de creación en el historial.
    INSERT INTO dbo.promocion_historial (promocion_id, operacion, valores_anteriores, valores_nuevos, usuario, fecha)
    SELECT p.id, 'CREAR', NULL, dbo.fn_promocion_snapshot(p.id), @usuario, p.creado_en
    FROM dbo.promocion AS p;

    COMMIT TRANSACTION;
END
GO

/* ------------------------------------------------ ejecuciones de recálculo */
IF NOT EXISTS (SELECT 1 FROM dbo.recalculo_ejecucion)
BEGIN
    DECLARE @total INT = (SELECT COUNT(*) FROM dbo.producto WHERE activo = 1);
    DECLARE @ahora DATETIME2(3) = SYSUTCDATETIME();

    INSERT INTO dbo.recalculo_ejecucion
        (estado, progreso, iniciado_por, inicio, fin, productos_procesados, productos_total, mensaje, actualizado_en, activa)
    VALUES
        ('OK',    100, N'seed', DATEADD(DAY, -3, @ahora), DATEADD(SECOND, 61, DATEADD(DAY, -3, @ahora)), @total, @total,
         N'Recálculo completado.', DATEADD(SECOND, 61, DATEADD(DAY, -3, @ahora)), 0),
        ('ERROR',  45, N'seed', DATEADD(DAY, -2, @ahora), DATEADD(SECOND, 27, DATEADD(DAY, -2, @ahora)), 18, @total,
         N'Error simulado: la tienda T-014 no respondió.', DATEADD(SECOND, 27, DATEADD(DAY, -2, @ahora)), 0),
        ('OK',    100, N'seed', DATEADD(DAY, -1, @ahora), DATEADD(SECOND, 59, DATEADD(DAY, -1, @ahora)), @total, @total,
         N'Recálculo completado.', DATEADD(SECOND, 59, DATEADD(DAY, -1, @ahora)), 0);
END
GO

SELECT
    (SELECT COUNT(*) FROM dbo.categoria)           AS categorias,
    (SELECT COUNT(*) FROM dbo.producto)            AS productos,
    (SELECT COUNT(*) FROM dbo.promocion)           AS promociones,
    (SELECT COUNT(*) FROM dbo.promocion_historial) AS historial,
    (SELECT COUNT(*) FROM dbo.recalculo_ejecucion) AS ejecuciones;
GO
