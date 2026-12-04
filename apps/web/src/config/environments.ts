/**
 * Configuración no secreta por ambiente. Lo secreto (credenciales) viene SIEMPRE
 * de variables de entorno; aquí solo hay valores por defecto de comportamiento.
 */
export const APP_ENVS = ['local', 'qa', 'production'] as const;
export type AppEnv = (typeof APP_ENVS)[number];

export interface EnvironmentSettings {
  db: {
    /** Cifrado TLS de la conexión con SQL Server. */
    encrypt: boolean;
    /** Aceptar certificados autofirmados (solo local / QA). */
    trustServerCertificate: boolean;
    poolMax: number;
    requestTimeoutMs: number;
  };
  recalculo: {
    /** Duración aproximada del proceso simulado. */
    durationMs: number;
    /** Probabilidad de fallo del proceso simulado (0 a 1). */
    failureRate: number;
    /** Cada cuánto consulta la pantalla el estado de la ejecución. */
    pollIntervalMs: number;
    /** Minutos sin latido para considerar una ejecución huérfana. */
    orphanMinutes: number;
  };
  /** Mostrar detalles técnicos de errores en las respuestas (nunca en producción). */
  exposeErrorDetails: boolean;
}

export const environments: Record<AppEnv, EnvironmentSettings> = {
  local: {
    db: { encrypt: true, trustServerCertificate: true, poolMax: 5, requestTimeoutMs: 15_000 },
    recalculo: { durationMs: 60_000, failureRate: 0.2, pollIntervalMs: 1_000, orphanMinutes: 2 },
    exposeErrorDetails: true,
  },
  qa: {
    db: { encrypt: true, trustServerCertificate: true, poolMax: 10, requestTimeoutMs: 15_000 },
    recalculo: { durationMs: 60_000, failureRate: 0.2, pollIntervalMs: 2_000, orphanMinutes: 2 },
    exposeErrorDetails: true,
  },
  production: {
    db: { encrypt: true, trustServerCertificate: false, poolMax: 20, requestTimeoutMs: 30_000 },
    recalculo: { durationMs: 60_000, failureRate: 0.2, pollIntervalMs: 2_000, orphanMinutes: 5 },
    exposeErrorDetails: false,
  },
};
