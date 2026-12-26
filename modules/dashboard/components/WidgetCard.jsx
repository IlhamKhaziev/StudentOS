import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

// Каркас виджета: заголовок с иконкой, содержимое и ссылка в модуль.
export default function WidgetCard({ icon: Icon, title, id, links, children }) {
  return (
    <section className="card card-accent flex h-full min-w-0 flex-col p-4 sm:p-5" aria-labelledby={id}>
      <h2 id={id} className="mb-3 flex items-center gap-2 border-b border-line pb-2 text-lg font-bold">
        <Icon size={17} className="shrink-0 text-brand" aria-hidden="true" />
        <span className="min-w-0 break-words leading-tight">{title}</span>
      </h2>
      <div className="min-w-0 flex-1">{children}</div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3">
        {links.map((l) => (
          <Link key={l.to} to={l.to} className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
            {l.label}<ArrowRight size={14} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
