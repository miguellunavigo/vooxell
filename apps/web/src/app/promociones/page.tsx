import type { Metadata } from 'next';
import Link from 'next/link';
import { PromocionesFiltros } from '@/features/promociones/components/PromocionesFiltros';
import { PromocionesTabla } from '@/features/promociones/components/PromocionesTabla';
import { parseFiltros } from '@/features/promociones/schema';
import {
  listarCategorias,
  listarProductos,
  listarPromociones,
} from '@/server/promociones/repository';
import styles from './promociones.module.scss';
import { IconPlus } from '@/icons';

export const metadata: Metadata = { title: 'Promociones' };
export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Listado de promociones. Los filtros y la página viven en la URL (se pueden
 * compartir y el botón "atrás" funciona); la consulta y la paginación se hacen
 * en el servidor, en el procedimiento almacenado.
 */
export default async function PromocionesPage({ searchParams }: Props) {
  const filtros = parseFiltros(await searchParams);
  const [resultado, categorias, productos] = await Promise.all([
    listarPromociones(filtros),
    listarCategorias(),
    listarProductos(),
  ]);

  return (
    <>
      <div className={styles.header}>
        <h1>Promociones</h1>
        <Link href="/promociones/nueva" className={styles.primaryLink}>
          <IconPlus />
          Nueva promoción
        </Link>
      </div>

      <PromocionesFiltros filtros={filtros} categorias={categorias} />

      <PromocionesTabla
        resultado={resultado}
        filtros={filtros}
        productos={productos.map(({ id, nombre }) => ({ id, nombre }))}
      />
    </>
  );
}
