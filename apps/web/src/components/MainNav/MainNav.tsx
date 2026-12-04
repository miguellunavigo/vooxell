'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './MainNav.module.scss';

const links = [
  { href: '/promociones', label: 'Promociones' },
  { href: '/recalculo', label: 'Recálculo de precios' },
] as const;

/** Navegación principal; marca la sección actual con aria-current. */
export function MainNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Principal">
      <ul className={styles.list}>
        {links.map(({ href, label }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link href={href} className={styles.link} aria-current={active ? 'page' : undefined}>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
