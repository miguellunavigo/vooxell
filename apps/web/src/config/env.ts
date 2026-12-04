import 'server-only';
import { z } from 'zod';
import { APP_ENVS, environments, type EnvironmentSettings } from './environments';

/**
 * Variables de entorno validadas. `server-only` hace que importar este módulo
 * desde un Client Component rompa el build: las credenciales nunca llegan al navegador.
 */
const envSchema = z.object({
  APP_ENV: z.enum(APP_ENVS).default('local'),
  DB_SERVER: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(1433),
  DB_NAME: z.string().min(1).default('PromocionesDB'),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  AUDIT_USER: z.string().min(1).max(100),
  APP_TIMEZONE: z.string().min(1).default('America/Lima'),
  RECALC_DURATION_MS: z.coerce.number().int().min(1_000).optional(),
  RECALC_FAILURE_RATE: z.coerce.number().min(0).max(1).optional(),
});

export interface AppConfig extends EnvironmentSettings {
  appEnv: z.infer<typeof envSchema>['APP_ENV'];
  auditUser: string;
  timeZone: string;
  db: EnvironmentSettings['db'] & {
    server: string;
    port: number;
    database: string;
    user: string;
    password: string;
  };
}

let cached: AppConfig | undefined;

/**
 * Lee y valida la configuración la primera vez que se necesita (no al importar),
 * para que `next build` no exija credenciales de base de datos.
 */
export function getConfig(): AppConfig {
  if (cached) return cached;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const detalle = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuración inválida. Revisa las variables de entorno (${detalle}).`);
  }

  const env = parsed.data;
  const base = environments[env.APP_ENV];

  cached = {
    ...base,
    appEnv: env.APP_ENV,
    auditUser: env.AUDIT_USER,
    timeZone: env.APP_TIMEZONE,
    db: {
      ...base.db,
      server: env.DB_SERVER,
      port: env.DB_PORT,
      database: env.DB_NAME,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
    },
    recalculo: {
      ...base.recalculo,
      durationMs: env.RECALC_DURATION_MS ?? base.recalculo.durationMs,
      failureRate: env.RECALC_FAILURE_RATE ?? base.recalculo.failureRate,
    },
  };
  return cached;
}
