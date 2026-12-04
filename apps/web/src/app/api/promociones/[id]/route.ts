import { NextResponse } from 'next/server';
import { actualizarPromocionSchema, promocionInputSchema } from '@/features/promociones/schema';
import { AppError } from '@/server/errors';
import { parseId, readJson, withErrorHandling } from '@/server/http';
import { actualizarPromocion, obtenerPromocion } from '@/server/promociones/repository';

export const dynamic = 'force-dynamic';

type Params = { id: string };

/** GET /api/promociones/:id */
export const GET = withErrorHandling<Params>(async (_request, { params }) => {
  const id = parseId((await params).id);
  const promocion = await obtenerPromocion(id);
  if (!promocion) throw new AppError('NO_ENCONTRADO', 'La promoción no existe.', 404);
  return NextResponse.json(promocion);
});

/**
 * PUT /api/promociones/:id — el cuerpo incluye `version` (rowversion en hex).
 * 409 CONFLICTO_CONCURRENCIA si otra persona la modificó; `details.actual` trae la versión vigente.
 */
export const PUT = withErrorHandling<Params>(async (request, { params }) => {
  const id = parseId((await params).id);
  const body = await readJson(request);
  const { version } = actualizarPromocionSchema.parse(body);
  const input = promocionInputSchema.parse(body);
  return NextResponse.json(await actualizarPromocion(id, version, input));
});
