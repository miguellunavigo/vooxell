import { NextResponse } from 'next/server';
import { getConfig } from '@/config/env';
import { execProc } from '@/server/db';

// Siempre se evalúa en cada petición (nunca se prerenderiza en el build).
export const dynamic = 'force-dynamic';

/** Verificación de salud: la app responde y puede ejecutar procedimientos en la BD. */
export async function GET() {
  try {
    const { appEnv } = getConfig();
    await execProc('dbo.usp_categoria_listar');
    return NextResponse.json({ status: 'ok', env: appEnv, db: 'ok' });
  } catch (error) {
    console.error('[health] La base de datos no responde', error);
    return NextResponse.json({ status: 'error', db: 'unavailable' }, { status: 503 });
  }
}
