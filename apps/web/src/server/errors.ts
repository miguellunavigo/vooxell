import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getConfig } from '@/config/env';

export type ErrorCode =
  | 'VALIDACION'
  | 'NO_ENCONTRADO'
  | 'CONFLICTO_CONCURRENCIA'
  | 'CODIGO_DUPLICADO'
  | 'RECALCULO_EN_CURSO'
  | 'ERROR_INTERNO';

/** Error de negocio con su código HTTP. El mensaje es seguro para mostrar al usuario. */
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/** Errores THROW 5000x de los procedimientos almacenados (ver db/scripts/03_procedures.sql). */
const SQL_ERRORS: Record<number, { code: ErrorCode; status: number }> = {
  50001: { code: 'VALIDACION', status: 400 },
  50002: { code: 'NO_ENCONTRADO', status: 404 },
  50003: { code: 'CONFLICTO_CONCURRENCIA', status: 409 },
  50004: { code: 'CODIGO_DUPLICADO', status: 409 },
  50005: { code: 'RECALCULO_EN_CURSO', status: 409 },
};

function sqlErrorNumber(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'number' in error) {
    const value = (error as { number: unknown }).number;
    return typeof value === 'number' ? value : undefined;
  }
  return undefined;
}

/** Convierte cualquier error en un AppError (los desconocidos se vuelven 500 genéricos). */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  if (error instanceof ZodError) {
    return new AppError('VALIDACION', 'Los datos enviados no son válidos.', 400, error.flatten());
  }

  const number = sqlErrorNumber(error);
  const mapped = number !== undefined ? SQL_ERRORS[number] : undefined;
  if (mapped && error instanceof Error) {
    return new AppError(mapped.code, error.message, mapped.status);
  }

  return new AppError('ERROR_INTERNO', 'Ocurrió un error inesperado. Intenta de nuevo.', 500);
}

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; details?: unknown };
}

/** Respuesta JSON de error uniforme para los route handlers. */
export function errorResponse(error: unknown): NextResponse<ApiErrorBody> {
  const appError = toAppError(error);
  if (appError.status >= 500) {
    // El detalle técnico se registra en el servidor; al cliente solo va un mensaje genérico.
    console.error('[api] Error no controlado', error);
  }

  let exposeDetails = false;
  try {
    exposeDetails = getConfig().exposeErrorDetails;
  } catch {
    exposeDetails = false;
  }

  const details =
    appError.status < 500
      ? appError.details
      : exposeDetails && error instanceof Error
        ? error.message
        : undefined;

  return NextResponse.json(
    { error: { code: appError.code, message: appError.message, details } },
    { status: appError.status },
  );
}
