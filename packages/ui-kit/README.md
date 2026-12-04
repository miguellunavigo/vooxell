# @promos/ui-kit

Kit de componentes React de la consola de promociones. Se compila con **Vite en modo librería**
(ESM + CJS + tipos `.d.ts` + un CSS) y React es `peerDependency`: la aplicación aporta su copia de React.

## Componentes

| Componente     | Descripción                                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| `Button`       | Botón nativo con variantes (`primary`, `secondary`, `danger`, `ghost`), tamaños y `loading`.                    |
| `StatusBadge`  | Etiqueta de estado con tonos (`neutral`, `info`, `success`, `warning`, `danger`) y `pulse`.                     |
| `DataTable<T>` | Tabla genérica tipada: columnas por `field` (con `format` tipado por campo) o `render`, paginación en servidor. |
| `Pagination`   | Paginación accesible reutilizada por `DataTable`.                                                               |

## Uso

```tsx
import { DataTable, StatusBadge, type DataTableColumn } from '@promos/ui-kit';
import '@promos/ui-kit/styles.css'; // una vez, en el layout raíz

const columns: DataTableColumn<Promocion>[] = [
  { id: 'codigo', header: 'Código', field: 'codigo', rowHeader: true },
  { id: 'hasta', header: 'Hasta', field: 'vigenteHasta', format: (v) => formatDate(v) },
  { id: 'estado', header: 'Estado', render: (p) => <StatusBadge label="Activa" tone="success" /> },
];
```

Los tokens de diseño son variables CSS (`--uk-*`) que la aplicación puede sobrescribir.

## Scripts

```bash
npm run build      # dist/ (vite build + tsc para los .d.ts)
npm run test       # Vitest + Testing Library
npm run typecheck
npm run pack:tgz   # genera un .tgz con npm pack (alternativa al workspace)
npm run storybook  # Storybook 8 en http://localhost:6006 (con addon de accesibilidad)
```

## Decisiones

- **Un solo `'use client'`** como banner del bundle: Rollup elimina las directivas por módulo al empaquetar y los
  componentes reciben callbacks, así que en el App Router son Client Components.
- **CSS Modules con SCSS** y prefijo `uk-` en las clases para no chocar con la app. El CSS se distribuye en un archivo
  (`@promos/ui-kit/styles.css`) que la app importa explícitamente.
- **Accesibilidad**: `DataTable` usa `<caption>`, `scope` en encabezados, contenedor con `role="region"` enfocable
  para desplazarse con teclado y `aria-busy` al cargar; la paginación anuncia el rango con `aria-live`.
