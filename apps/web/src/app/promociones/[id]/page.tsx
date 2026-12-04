import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@promos/ui-kit';
import { getConfig } from '@/config/env';
import { formatDateTime, todayInTimeZone } from '@/lib/dates';
import { HistorialPromocion } from '@/features/promociones/components/HistorialPromocion';
import { PromocionForm } from '@/features/promociones/components/PromocionForm';
import { VIGENCIA_LABELS, VIGENCIA_TONES } from '@/features/promociones/format';
import {
  historialPromocion,
  listarCategorias,
  listarProductos,
  obtenerPromocion,
} from '@/server/promociones/repository';
import styles from '../promociones.module.scss';
import { IconArrowLeft } from '@/icons';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = parseId((await params).id);
  const promocion = id ? await obtenerPromocion(id) : null;
  return { title: promocion ? `Promoción ${promocion.codigo}` : 'Promoción no encontrada' };
}

export default async function EditarPromocionPage({ params, searchParams }: Props) {
  const id = parseId((await params).id);
  if (!id) notFound();

  const [promocion, categorias, productos, historial] = await Promise.all([
    obtenerPromocion(id),
    listarCategorias(),
    listarProductos(),
    historialPromocion(id),
  ]);
  if (!promocion) notFound();

  const { creada } = await searchParams;
  const { timeZone } = getConfig();

  return (
    <>
      <Link href="/promociones" className={styles.backLink}>
        <IconArrowLeft />
        Promociones
      </Link>
      <div className={styles.header}>
        <h1>
          {promocion.codigo} · {promocion.nombre}
        </h1>
        <StatusBadge
          label={VIGENCIA_LABELS[promocion.estadoVigencia]}
          tone={VIGENCIA_TONES[promocion.estadoVigencia]}
        />
      </div>
      <p className={styles.meta}>
        Última modificación por <strong>{promocion.actualizadoPor}</strong> el{' '}
        <time dateTime={promocion.actualizadoEn}>
          {formatDateTime(promocion.actualizadoEn, timeZone)}
        </time>
      </p>

      {creada === '1' ? (
        <p role="status" className={styles.meta}>
          ✔ Promoción creada correctamente.
        </p>
      ) : null}

      {/* key: si cambia la versión desde el servidor, el formulario se reinicia con los datos nuevos */}
      <PromocionForm
        key={promocion.id}
        promocion={promocion}
        categorias={categorias}
        productos={productos}
        hoy={todayInTimeZone(timeZone)}
      />

      <section className={styles.section} aria-labelledby="historial-titulo">
        <h2 id="historial-titulo">Historial de cambios</h2>
        <HistorialPromocion
          entradas={historial}
          categorias={categorias}
          productos={productos}
          timeZone={timeZone}
        />
      </section>
    </>
  );
}
