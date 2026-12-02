import 'server-only';
import sql from 'mssql';
import { getConfig } from '@/config/env';

export { sql };

/**
 * Procedimientos que la aplicación puede ejecutar. El tipo actúa como lista
 * blanca: no se puede pasar un nombre arbitrario a `execProc`.
 */
export type ProcName =
  | 'dbo.usp_categoria_listar'
  | 'dbo.usp_producto_listar'
  | 'dbo.usp_promocion_listar'
  | 'dbo.usp_promocion_obtener'
  | 'dbo.usp_promocion_crear'
  | 'dbo.usp_promocion_actualizar'
  | 'dbo.usp_promocion_historial'
  | 'dbo.usp_recalculo_iniciar'
  | 'dbo.usp_recalculo_reportar_progreso'
  | 'dbo.usp_recalculo_finalizar'
  | 'dbo.usp_recalculo_obtener'
  | 'dbo.usp_recalculo_activa'
  | 'dbo.usp_recalculo_listar'
  | 'dbo.usp_recalculo_cerrar_huerfanas';

type SqlType = sql.ISqlType | (() => sql.ISqlType);

export interface ProcParam {
  type: SqlType;
  value: unknown;
}

export interface ProcResult<T> {
  rows: T[];
  output: Record<string, unknown>;
}

// El pool se guarda en globalThis para que el hot reload de `next dev`
// no abra un pool nuevo en cada recarga del módulo.
const globalForDb = globalThis as typeof globalThis & {
  __promosPool?: Promise<sql.ConnectionPool>;
};

export function getPool(): Promise<sql.ConnectionPool> {
  if (!globalForDb.__promosPool) {
    const { db } = getConfig();
    const pool = new sql.ConnectionPool({
      server: db.server,
      port: db.port,
      database: db.database,
      user: db.user,
      password: db.password,
      requestTimeout: db.requestTimeoutMs,
      pool: { max: db.poolMax, min: 0, idleTimeoutMillis: 30_000 },
      options: {
        encrypt: db.encrypt,
        trustServerCertificate: db.trustServerCertificate,
        appName: 'consola-promociones',
        // DATE y DATETIME2 se interpretan en UTC (la BD guarda fechas de auditoría en UTC).
        useUTC: true,
      },
    });

    pool.on('error', (error: unknown) => {
      console.error('[db] Error en el pool de conexiones', error);
    });

    globalForDb.__promosPool = pool.connect().catch((error: unknown) => {
      // Si falla la conexión inicial, se permite reintentar en la siguiente petición.
      globalForDb.__promosPool = undefined;
      throw error;
    });
  }
  return globalForDb.__promosPool;
}

/**
 * Ejecuta un procedimiento almacenado con parámetros tipados.
 * Todos los valores viajan como parámetros (nunca concatenados en SQL),
 * por lo que no hay riesgo de inyección SQL.
 */
export async function execProc<T>(
  name: ProcName,
  params: Record<string, ProcParam> = {},
  outputs: Record<string, SqlType> = {},
): Promise<ProcResult<T>> {
  const pool = await getPool();
  const request = pool.request();

  for (const [key, { type, value }] of Object.entries(params)) {
    request.input(key, type, value ?? null);
  }
  for (const [key, type] of Object.entries(outputs)) {
    request.output(key, type);
  }

  const result = await request.execute<T>(name);
  return {
    rows: (result.recordset as T[] | undefined) ?? [],
    output: result.output,
  };
}
