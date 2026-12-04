import Link from 'next/link';
import { StatusBadge } from '@promos/ui-kit';
import { getConfig } from '@/config/env';
import { execProc } from '@/server/db';
import styles from './page.module.scss';

export const dynamic = 'force-dynamic';

async function databaseStatus(): Promise<'ok' | 'error'> {
  try {
    await execProc('dbo.usp_categoria_listar');
    return 'ok';
  } catch (error) {
    console.error('[inicio] No se pudo conectar a la base de datos', error);
    return 'error';
  }
}

export default async function HomePage() {
  const [status, config] = [await databaseStatus(), getConfig()];

  return (
    <>
      <div className={styles.heading}>
        <h1>Consola de promociones</h1>
        <p className={styles.meta}>
          Ambiente <strong>{config.appEnv}</strong> · Base de datos{' '}
          <StatusBadge
            label={status === 'ok' ? 'Conectada' : 'Sin conexión'}
            tone={status === 'ok' ? 'success' : 'danger'}
          />
        </p>
      </div>

      <div className={styles.cards}>
        <section className={styles.card} aria-labelledby="card-promos">
          <h2 id="card-promos">Promociones</h2>
          <p>Consulta, crea y edita las reglas de descuento por categoría o producto.</p>
          <Link href="/promociones" className={styles.cta}>
            Ir a promociones
          </Link>
        </section>
        <section className={styles.card} aria-labelledby="card-recalculo">
          <h2 id="card-recalculo">Recálculo de precios</h2>
          <p>Lanza el proceso que recalcula los precios en todas las tiendas y sigue su avance.</p>
          <Link href="/recalculo" className={styles.cta}>
            Ir al recálculo
          </Link>
        </section>
      </div>
    </>
  );
}
