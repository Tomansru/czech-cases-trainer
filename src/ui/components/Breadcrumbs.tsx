/** Breadcrumbs (`.crumbs`): links up the hierarchy, the last item is the current page. */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ru } from '../../i18n/ru';

export interface Crumb {
  label: ReactNode;
  /** omitted for the current page */
  to?: string;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav className="crumbs" aria-label={ru.breadcrumbs}>
      <ol>
        {items.map((c, i) => (
          <li key={i}>{c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}
