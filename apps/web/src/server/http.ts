import 'server-only';
import { z } from 'zod';
import { AppError, errorResponse } from '@/server/errors';

type RouteContext<P> = { params: Promise<P> };

/** Envuelve un route handler para responder cualquier error con el formato uniforme. */
export function withErrorHandling<P = Record<string, never>>(
  handler: (request: Request, context: RouteContext<P>) => Promise<Response>,
) {
  return async (request: Request, context: RouteContext<P>): Promise<Response> => {
    try {
      return await handler(request, context);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Lee el cuerpo JSON; si no es JSON válido responde 400 en vez de 500. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError('VALIDACION', 'El cuerpo de la petición no es un JSON válido.', 400);
  }
}

const idSchema = z.coerce.number().int().positive();

/** Valida el id de la ruta; un id mal formado es un 404 (no existe ese recurso). */
export function parseId(value: string): number {
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) throw new AppError('NO_ENCONTRADO', 'El recurso no existe.', 404);
  return parsed.data;
}
