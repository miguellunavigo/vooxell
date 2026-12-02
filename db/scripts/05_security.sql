/* =============================================================================
   05_security.sql
   Login de la aplicación con privilegio mínimo: solo puede EJECUTAR los
   procedimientos almacenados del esquema dbo (no puede leer ni escribir
   tablas directamente; el acceso a tablas ocurre por encadenamiento de
   propiedad dentro de los procedimientos).

   Usa la variable SQLCMD $(APP_DB_PASSWORD):
     - Con docker compose se pasa automáticamente desde .env.
     - En SSMS: Consulta > Modo SQLCMD y antes de ejecutar agrega
         :setvar APP_DB_PASSWORD "TuPassword"
     - Con sqlcmd: -v APP_DB_PASSWORD="TuPassword"
============================================================================= */
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;  -- requerido por índices filtrados y FOR JSON
GO

IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'app_promociones')
    CREATE LOGIN app_promociones
        WITH PASSWORD = N'$(APP_DB_PASSWORD)',
             DEFAULT_DATABASE = PromocionesDB,
             CHECK_POLICY = ON,
             CHECK_EXPIRATION = OFF;
ELSE
    -- Mantiene la contraseña sincronizada con el .env si se vuelve a ejecutar.
    ALTER LOGIN app_promociones WITH PASSWORD = N'$(APP_DB_PASSWORD)';
GO

USE PromocionesDB;
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'app_promociones')
    CREATE USER app_promociones FOR LOGIN app_promociones WITH DEFAULT_SCHEMA = dbo;
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'rol_app_promociones' AND type = 'R')
    CREATE ROLE rol_app_promociones;
GO

GRANT EXECUTE ON SCHEMA::dbo TO rol_app_promociones;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.database_role_members AS rm
    INNER JOIN sys.database_principals AS r ON r.principal_id = rm.role_principal_id
    INNER JOIN sys.database_principals AS u ON u.principal_id = rm.member_principal_id
    WHERE r.name = N'rol_app_promociones' AND u.name = N'app_promociones'
)
    ALTER ROLE rol_app_promociones ADD MEMBER app_promociones;
GO
