import { NextResponse } from 'next/server';
import { AppError } from '@/server/errors';
import { parseId, withErrorHandling } from '@/server/http';
import { obtenerEjecucion } from '@/server/recalculo/repository';

export const dynamic = 'force-dynamic';

/** GET /api/recalculo/:id — estado y progreso de una ejecución (lo consulta la pantalla por sondeo). */
export const GET = withErrorHandling<{ id: string }>(async (_request, { params }) => {
  const id = parseId((await params).id);
  const ejecucion = await obtenerEjecucion(id);
  if (!ejecucion) throw new AppError('NO_ENCONTRADO', 'La ejecución no existe.', 404);
  return NextResponse.json(ejecucion, { headers: { 'Cache-Control': 'no-store' } });
});
