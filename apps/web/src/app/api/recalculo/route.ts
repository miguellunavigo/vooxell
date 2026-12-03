import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withErrorHandling } from '@/server/http';
import { listarEjecuciones } from '@/server/recalculo/repository';
import { lanzarRecalculo } from '@/server/recalculo/service';

export const dynamic = 'force-dynamic';

const paginaSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  pageSize: z.coerce.number().int().min(1).max(50).catch(10),
});

/** GET /api/recalculo?page=&pageSize= — ejecuciones anteriores, de la más reciente a la más antigua. */
export const GET = withErrorHandling(async (request) => {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const { page, pageSize } = paginaSchema.parse(params);
  return NextResponse.json(await listarEjecuciones(page, pageSize));
});

/**
 * POST /api/recalculo — inicia el recálculo y responde de inmediato con
 * 202 Accepted y el id de la ejecución (no espera a que termine).
 * 409 RECALCULO_EN_CURSO si ya hay una ejecución activa.
 */
export const POST = withErrorHandling(async () => {
  const ejecucion = await lanzarRecalculo();
  return NextResponse.json(ejecucion, {
    status: 202,
    headers: { Location: `/api/recalculo/${ejecucion.id}` },
  });
});
