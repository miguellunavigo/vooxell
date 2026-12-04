# syntax=docker/dockerfile:1
# Imagen de la aplicación Next.js (modo standalone). Se construye desde la RAÍZ
# del monorepo porque la app depende del paquete packages/ui-kit:
#   docker build -f apps/web/Dockerfile -t consola-promociones-web .

ARG NODE_VERSION=24-alpine

# 1) Dependencias de todo el workspace (se cachea mientras no cambie el lockfile)
FROM node:${NODE_VERSION} AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/ui-kit/package.json packages/ui-kit/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund

# 2) Build: primero el ui-kit (dist/) y luego la app, que lo consume como paquete
FROM deps AS build
ARG APP_ENV=production
ENV APP_ENV=${APP_ENV} \
    NEXT_TELEMETRY_DISABLED=1
COPY tsconfig.base.json ./
COPY packages/ui-kit packages/ui-kit
COPY apps/web apps/web
RUN npm run build -w @promos/ui-kit \
 && npm run build -w @promos/web

# 3) Imagen final: solo el servidor standalone, sin node_modules completos ni código fuente
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Usuario sin privilegios
RUN addgroup -S app && adduser -S app -G app

COPY --from=build --chown=app:app /repo/apps/web/.next/standalone ./
COPY --from=build --chown=app:app /repo/apps/web/.next/static ./apps/web/.next/static

USER app
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health > /dev/null || exit 1

# Las credenciales (DB_*, AUDIT_USER, ...) llegan como variables de entorno en tiempo de ejecución.
CMD ["node", "apps/web/server.js"]
