import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@promos/ui-kit/styles.css';
import './globals.scss';
import { MainNav } from '@/components/MainNav/MainNav';
import styles from './layout.module.scss';

export const metadata: Metadata = {
  title: {
    default: 'Consola de promociones',
    template: '%s · Consola de promociones',
  },
  description: 'Mantenimiento de promociones y recálculo de precios.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>
        <a href="#contenido" className={styles.skipLink}>
          Saltar al contenido
        </a>
        <header className={styles.header}>
          <div className={styles.headerInner}>
            <span className={styles.brand}>Consola de promociones</span>
            <MainNav />
          </div>
        </header>
        <main id="contenido" className={styles.main} tabIndex={-1}>
          {children}
        </main>
      </body>
    </html>
  );
}
