import { NextResponse } from 'next/server';
import { withErrorHandling } from '@/server/http';
import { obtenerEjecucionActiva } from '@/server/recalculo/repository';

export const dynamic = 'force-dynamic';

/** GET /api/recalculo/activa — la ejecución en curso, o `null` si no hay ninguna. */
export const GET = withErrorHandling(async () => {
  return NextResponse.json(await obtenerEjecucionActiva(), {
    headers: { 'Cache-Control': 'no-store' },
  });
});
