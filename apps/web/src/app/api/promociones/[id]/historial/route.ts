import { NextResponse } from 'next/server';
import { parseId, withErrorHandling } from '@/server/http';
import { historialPromocion } from '@/server/promociones/repository';

export const dynamic = 'force-dynamic';

/** GET /api/promociones/:id/historial — cambios de la promoción, del más reciente al más antiguo. */
export const GET = withErrorHandling<{ id: string }>(async (_request, { params }) => {
  const id = parseId((await params).id);
  return NextResponse.json(await historialPromocion(id));
});
