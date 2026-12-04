import { NextResponse } from 'next/server';
import { withErrorHandling } from '@/server/http';
import { listarCategorias, listarProductos } from '@/server/promociones/repository';

export const dynamic = 'force-dynamic';

/** GET /api/catalogos — categorías y productos activos. */
export const GET = withErrorHandling(async () => {
  const [categorias, productos] = await Promise.all([listarCategorias(), listarProductos()]);
  return NextResponse.json({ categorias, productos });
});
