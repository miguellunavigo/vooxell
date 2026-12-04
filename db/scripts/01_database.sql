/* =============================================================================
   01_database.sql
   Crea la base de datos de configuración de promociones.
   Idempotente: se puede ejecutar varias veces sin error.
   Compatible con SQL Server 2022 o posterior (Developer / Express).
============================================================================= */
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;  -- requerido por índices filtrados y FOR JSON
GO

IF DB_ID(N'PromocionesDB') IS NULL
BEGIN
    CREATE DATABASE PromocionesDB COLLATE Modern_Spanish_CI_AS;
END
GO

-- READ_COMMITTED_SNAPSHOT: las lecturas del listado / monitoreo no se bloquean
-- con las escrituras del proceso de recálculo (que actualiza el progreso cada segundo).
IF EXISTS (SELECT 1 FROM sys.databases WHERE name = N'PromocionesDB' AND is_read_committed_snapshot_on = 0)
BEGIN
    ALTER DATABASE PromocionesDB SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
END
GO
