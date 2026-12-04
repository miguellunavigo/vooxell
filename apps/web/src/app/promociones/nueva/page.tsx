import type { Metadata } from 'next';
import Link from 'next/link';
import { getConfig } from '@/config/env';
import { todayInTimeZone } from '@/lib/dates';
import { PromocionForm } from '@/features/promociones/components/PromocionForm';
import { listarCategorias, listarProductos } from '@/server/promociones/repository';
import styles from '../promociones.module.scss';
import { IconArrowLeft } from '@/icons';

export const metadata: Metadata = { title: 'Nueva promoción' };
export const dynamic = 'force-dynamic';

export default async function NuevaPromocionPage() {
  const [categorias, productos] = await Promise.all([listarCategorias(), listarProductos()]);

  return (
    <>
      <Link href="/promociones" className={styles.backLink}>
        <IconArrowLeft />
        Promociones
      </Link>
      <h1>Nueva promoción</h1>
      <PromocionForm
        categorias={categorias}
        productos={productos}
        hoy={todayInTimeZone(getConfig().timeZone)}
      />
    </>
  );
}
