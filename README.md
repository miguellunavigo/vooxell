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
├── apps/
│   └── web/         # Aplicación Next.js 15 (App Router, React 19, TypeScript strict)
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

## Cómo levantar la aplicación

Con la base de datos ya levantada:

```bash
nvm use                                   # Node 24 (o cualquier ≥ 20.9)
npm install                               # instala todo el monorepo (workspaces)
cp apps/web/.env.example apps/web/.env.local
npm run dev                               # compila el ui-kit y levanta Next en http://localhost:3000
```

- `http://localhost:3000/api/health` debe responder `{"status":"ok","env":"local","db":"ok"}`.
- Producción local: `npm run build` y luego `npm run start`.
- Otros scripts: `npm run lint`, `npm run typecheck`, `npm test`, `npm run format`.

### Configuración por ambiente

| Pieza                                   | Qué define                                                                                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_ENV` (`local`, `qa`, `production`) | Selecciona el ambiente. `NODE_ENV` no basta: QA y producción son ambos `production`.                                                                                                        |
| `apps/web/src/config/environments.ts`   | Valores **no secretos** por ambiente: TLS hacia SQL Server, tamaño del pool, timeouts, intervalo de sondeo, duración y tasa de fallo del proceso simulado, si se exponen detalles de error. |
| `apps/web/src/config/env.ts`            | Valida las variables de entorno con zod (falla con un mensaje claro si falta algo). Es `server-only`.                                                                                       |
| `apps/web/.env.example`                 | Variables necesarias. Local: copiar a `.env.local`. QA/producción: variables del contenedor desde el gestor de secretos.                                                                    |
| `apps/web/next.config.ts`               | `output: 'standalone'`, cabeceras de seguridad, source maps solo fuera de producción.                                                                                                       |

## Funcionalidad

### Promociones (`/promociones`)

- **Listado** con filtros por texto (código o nombre), categoría, tipo, estado (activa/inactiva) y vigencia
  (vigente/próxima/vencida). Filtros y página viven en la URL; la consulta, el conteo y la paginación los hace
  `usp_promocion_listar` en SQL Server (`OFFSET/FETCH`), no el navegador.
- **Crear y editar** (`/promociones/nueva`, `/promociones/[id]`) con react-hook-form + zod. Los parámetros cambian
  según el tipo (unión discriminada): PORCENTAJE (1 a 90 y tope opcional), MONTO_FIJO (monto y compra mínima),
  DOS_POR_UNO (producto de la categoría elegida) y PRECIO_ESPECIAL (precio). La fecha de fin no puede ser anterior a
  la de inicio. El mismo esquema zod valida en el cliente y en el route handler, y el SP valida otra vez.
- **Concurrencia**: el formulario guarda el `rowversion` con el que se abrió. Si otra persona guardó antes, la API
  responde `409 CONFLICTO_CONCURRENCIA` con la versión actual y la pantalla muestra una comparación campo a campo; el
  usuario decide explícitamente si descarta sus cambios o los guarda sobre la versión actual. Nunca se sobrescribe
  en silencio.
- **Historial**: en la pantalla de cada promoción, quién cambió qué y cuándo (valores anteriores → nuevos), escrito
  por el SP en la misma transacción que el cambio.

### Recálculo de precios (`/recalculo`)

- **Lanzar**: botón con diálogo de confirmación (`<dialog>` nativo con `showModal()`: atrapa el foco, cierra con
  Escape y devuelve el foco al botón). `POST /api/recalculo` registra la ejecución y responde **`202 Accepted`** con
  su id **sin esperar** a que termine; el proceso sigue en segundo plano.
- **Proceso simulado** (`apps/web/src/server/recalculo/simulador.ts`): dura ~60 s, reporta avance cada segundo
  (latido en la BD) y falla al azar en ~20 % de los casos con un mensaje de error ficticio. Duración y tasa de
  fallo son configurables por ambiente (`RECALC_DURATION_MS`, `RECALC_FAILURE_RATE`). Sigue el mismo contrato que
  tendría el sistema real: recibe el id, reporta progreso y finaliza con OK/ERROR, así que reemplazarlo por una
  llamada al sistema externo solo cambia `service.ts`.
- **Monitoreo** por **sondeo** cada 1 s (local) o 2 s (QA/producción) a `GET /api/recalculo/:id`, con `setTimeout`
  encadenado para que nunca haya dos consultas en vuelo; se detiene al llegar a OK o ERROR. Muestra estado,
  barra de progreso (`role="progressbar"`), productos procesados, tiempos y el mensaje final.
- **Accesibilidad**: una región `role="status"` / `aria-live="polite"` anuncia los cambios de estado y los hitos
  de 25 % (no cada segundo, para no saturar el lector de pantalla); los errores usan `role="alert"`.
- **Una sola ejecución a la vez**: el botón se deshabilita mientras hay una activa y, sobre todo, la BD lo garantiza
  (`sp_getapplock` + índice único filtrado). Probado con 5 solicitudes simultáneas: una `202` y cuatro `409`.
  Si otra persona ya lo lanzó, la pantalla muestra el aviso y empieza a seguir esa ejecución.
- **Ejecuciones huérfanas**: si el servidor se cae a mitad del proceso, la ejecución deja de enviar latidos y,
  pasados 2 minutos (5 en producción), se cierra como ERROR al consultar o lanzar, para no bloquear para siempre.
- **Ejecuciones anteriores**: listado paginado en el servidor debajo del panel.

**¿Por qué sondeo y no SSE?** El estado vive en la base de datos, así que cualquier instancia de la app puede
responder la consulta sin estado en memoria ni conexiones abiertas; funciona detrás de cualquier proxy o balanceador
y la latencia de 1–2 s es suficiente para un proceso de un minuto. Con SSE el servidor igualmente tendría que
consultar la BD en un ciclo por cada cliente conectado.

### API (route handlers)

| Método y ruta                        | Descripción                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------- |
| `GET /api/promociones`               | Listado paginado (`categoria`, `tipo`, `activo`, `vigencia`, `q`, `page`, `pageSize`) |
| `POST /api/promociones`              | Crea una promoción (201)                                                              |
| `GET /api/promociones/:id`           | Detalle                                                                               |
| `PUT /api/promociones/:id`           | Actualiza; requiere `version`. 409 si hubo un cambio concurrente                      |
| `GET /api/promociones/:id/historial` | Historial de cambios                                                                  |
| `GET /api/catalogos`                 | Categorías y productos                                                                |
| `POST /api/recalculo`                | Inicia el recálculo; responde 202 con la ejecución. 409 si ya hay una activa          |
| `GET /api/recalculo`                 | Ejecuciones anteriores (`page`, `pageSize`)                                           |
| `GET /api/recalculo/:id`             | Estado y progreso de una ejecución                                                    |
| `GET /api/recalculo/activa`          | Ejecución en curso o `null`                                                           |
| `GET /api/health`                    | Salud de la app y la base de datos                                                    |

Errores con formato uniforme: `{ "error": { "code", "message", "details" } }`.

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

## Decisiones en la aplicación

- **Acceso a datos** (`apps/web/src/server/db.ts`): pool único de `mssql` (guardado en `globalThis` para sobrevivir
  al hot reload), `execProc` con parámetros tipados y una lista blanca de procedimientos (`ProcName`). No hay SQL
  armado con strings en la aplicación.
- **Errores** (`apps/web/src/server/errors.ts`): los `THROW 5000x` de los SP se traducen a `AppError` con su HTTP
  (400/404/409); los errores inesperados devuelven un 500 genérico y el detalle solo queda en el log del servidor.
- **Credenciales solo en el servidor**: los módulos de config y BD importan `server-only`, así que usarlos desde un
  Client Component rompe el build. Ninguna variable usa `NEXT_PUBLIC_`.
- **Kit como paquete**: la app depende de `@promos/ui-kit` por workspace; Next lo resuelve por los `exports` del
  paquete hacia `dist/`, no a sus fuentes. El CSS del kit se importa una vez en el layout raíz.
- **ESLint 9 con flat config** (`apps/web/eslint.config.mjs`) con las reglas de Next adaptadas con `FlatCompat` y
  `eslint-config-prettier` al final. Estilos con SCSS y CSS Modules.
- **Accesibilidad base**: enlace "Saltar al contenido", `lang="es"`, navegación con `aria-current`, foco visible.

## Uso de IA

Usé Claude Code (Anthropic) como asistente durante el desarrollo; todo el código fue revisado y probado.
