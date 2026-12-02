import { NextResponse } from 'next/server';
import { parseFiltros, promocionInputSchema } from '@/features/promociones/schema';
import { readJson, withErrorHandling } from '@/server/http';
import { crearPromocion, listarPromociones } from '@/server/promociones/repository';

export const dynamic = 'force-dynamic';

/** GET /api/promociones?categoria=&tipo=&activo=&vigencia=&q=&page=&pageSize= */
export const GET = withErrorHandling(async (request) => {
  const filtros = parseFiltros(new URL(request.url).searchParams);
  return NextResponse.json(await listarPromociones(filtros));
});

/** POST /api/promociones — crea una promoción (y su historial, en el SP). */
export const POST = withErrorHandling(async (request) => {
  const input = promocionInputSchema.parse(await readJson(request));
  const promocion = await crearPromocion(input);
  return NextResponse.json(promocion, {
    status: 201,
    headers: { Location: `/api/promociones/${promocion.id}` },
  });
});
