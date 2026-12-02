# Consola de promociones y recálculo de precios

Aplicación web interna (prueba técnica, caso ficticio) para:

1. Mantener las reglas de promociones de los productos de una cadena de tiendas.
2. Lanzar y monitorear el proceso externo (simulado) que recalcula los precios de venta.

> 🚧 Este README se completa a medida que avanza el proyecto (un commit por avance).

## Entorno usado

| Herramienta       | Versión                                                                  |
| ----------------- | ------------------------------------------------------------------------ |
| Sistema operativo | Windows 11 Pro                                                           |
| Node.js / npm     | 24.23.0 LTS / 11.x (`.nvmrc`)                                            |
| Docker            | Docker Desktop (Engine 29.4) con WSL 2                                   |
| SQL Server        | 2022 Developer (`mcr.microsoft.com/mssql/server:2022-latest`, 16.0.4325) |

## Estructura del repositorio

```
.
├── apps/            # Aplicación Next.js (próximo avance)
├── packages/
│   └── ui-kit/      # Kit de componentes (Vite modo librería) — ver packages/ui-kit/README.md
├── db/
│   ├── scripts/     # Scripts SQL, se ejecutan en orden
│   │   ├── 01_database.sql    # Base de datos PromocionesDB (READ_COMMITTED_SNAPSHOT)
│   │   ├── 02_tables.sql      # Tablas, restricciones e índices
│   │   ├── 03_procedures.sql  # Funciones y procedimientos almacenados
│   │   ├── 04_seed.sql        # Datos de prueba ficticios
│   │   └── 05_security.sql    # Login de la app con solo permiso EXECUTE
│   └── init/run-scripts.sh    # Lo usa docker compose para correr los scripts
└── docker-compose.yml
```

## Cómo levantar la base de datos

Requisitos: Docker Desktop (o cualquier motor Docker) y Node.js ≥ 20.9.

```bash
# 1. Variables de entorno de docker compose (valores solo para desarrollo local)
cp .env.example .env

# 2. Levantar SQL Server y ejecutar los scripts (idempotentes)
docker compose up -d db db-init      # o: npm run db:up

# 3. Ver el resultado de los scripts
docker compose logs db-init          # debe terminar con "Base de datos PromocionesDB lista."
```

- Si ya tienes un SQL Server en el puerto 1433, cambia `DB_PORT` en `.env`.
- macOS con chip Apple: activa Rosetta en Docker Desktop y descomenta `platform: linux/amd64` en `docker-compose.yml`.
- Para empezar de cero: `npm run db:reset` (borra el volumen y vuelve a crear todo).

### Ejecutar los scripts sin Docker

Los scripts corren en cualquier SQL Server 2022. Ejecútalos en orden (`01` → `05`) desde SSMS, Azure Data Studio o
VS Code (extensión mssql). `05_security.sql` usa la variable SQLCMD `$(APP_DB_PASSWORD)`: en SSMS activa
_Consulta → Modo SQLCMD_ y agrega al inicio `:setvar APP_DB_PASSWORD "TuPassword"`.

## Kit de componentes (`packages/ui-kit`)

Paquete `@promos/ui-kit` dentro del mismo repositorio (npm workspaces) con `Button`, `StatusBadge`,
`DataTable<T>` genérico tipado y `Pagination`. Se compila con Vite en modo librería (ESM + CJS + `.d.ts` + CSS),
con React como `peerDependency` y `exports` en su `package.json`. La aplicación lo consume como paquete
(`@promos/ui-kit` resuelto a `dist/`), nunca importando sus fuentes.

```bash
npm install            # instala todo el monorepo
npm run build:kit      # compila el kit (necesario antes de levantar la app)
npm test               # pruebas de todos los paquetes
```

## Modelo de datos

| Tabla                 | Propósito                                                                           |
| --------------------- | ----------------------------------------------------------------------------------- |
| `promocion`           | Regla de descuento sobre una categoría (o un producto, en 2x1)                      |
| `promocion_historial` | Auditoría: valores anteriores y nuevos (JSON), usuario, fecha, operación            |
| `recalculo_ejecucion` | Cada ejecución del recálculo de precios                                             |
| `categoria`           | **Adicional.** Catálogo para el filtro y FK de `promocion`                          |
| `producto`            | **Adicional.** Catálogo para el parámetro de 2x1 y total a procesar en el recálculo |

Columnas adicionales y por qué:

- `promocion.creado_por / creado_en`: saber quién dio de alta la regla sin recorrer el historial.
- `recalculo_ejecucion.productos_total`: permite mostrar "procesados X de Y".
- `recalculo_ejecucion.actualizado_en`: último latido del proceso, para detectar ejecuciones huérfanas
  (el proceso murió y la ejecución quedaría "EN_CURSO" para siempre).
- `recalculo_ejecucion.activa`: 1 mientras está PENDIENTE/EN_CURSO. Con el índice único filtrado
  `UX_recalculo_una_activa` la base de datos garantiza que **nunca** haya dos ejecuciones activas.

### Decisiones en SQL Server

- **Todo pasa por procedimientos almacenados** y el login de la app (`app_promociones`) solo tiene `EXECUTE`
  sobre el esquema `dbo`: no puede leer ni modificar tablas directamente.
- **Concurrencia optimista** con `rowversion`: `usp_promocion_actualizar` recibe la versión que tenía el usuario;
  si no coincide lanza el error 50003 (conflicto) en vez de sobrescribir.
- **Auditoría en la misma transacción**: crear/actualizar escriben `promocion_historial` dentro de la transacción
  del cambio. Si el cambio no modifica nada, no se toca la fila ni se genera historial.
- **Validación en tres capas**: formulario (cliente), servidor (Next.js) y procedimiento almacenado; además un
  `CHECK` en la tabla impide parámetros incoherentes con el tipo aunque alguien escriba directo en la tabla.
  El SP normaliza el JSON de parámetros (solo guarda las claves del tipo).
- **Un solo recálculo a la vez**: `sp_getapplock` serializa los intentos y el índice único filtrado lo garantiza.
- `READ_COMMITTED_SNAPSHOT ON`: el monitoreo y el listado no se bloquean con las escrituras del proceso.
- Errores de negocio con códigos propios (`THROW 5000x`) que la app traduce a HTTP 400/404/409.

## Uso de IA

Usé Claude Code (Anthropic) como asistente durante el desarrollo; todo el código fue revisado y probado.
