import { useQuery } from '@tanstack/react-query';
import { MdArrowBack } from 'react-icons/md';
import { Link } from 'react-router';
import logoMark from '../assets/logo-mark.svg';
import { api } from '../services/api';

/** Splits the integral notice into blocks: "N. Título" lines become headings. */
function blocks(text) {
  const lines = text.split('\n');
  const result = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    if (/^\d+\.\s/.test(line)) result.push({ type: 'h2', text: line });
    else if (line.startsWith('•')) result.push({ type: 'li', text: line.slice(1).trim() });
    else result.push({ type: 'p', text: line });
  }
  return result;
}

/**
 * Public /privacidad page (no session): the integral privacy notice from GET /privacyNotice,
 * with the simplified one first. Linked from the login, the panel footer and the app.
 */
export default function PrivacyPage() {
  const notice = useQuery({
    queryKey: ['privacyNotice'],
    queryFn: () => api.get('/privacyNotice', { auth: false }),
    staleTime: Infinity,
  });
  const integral = notice.data ? blocks(notice.data.integral ?? notice.data.text) : [];
  const [title, ...body] = integral;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-divider bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-3">
            <img src={logoMark} alt="" className="size-9" />
            <span className="font-bold">Truck On Route</span>
          </Link>
          <Link
            to="/login"
            className="flex min-h-11 items-center gap-2 rounded-control px-3 font-bold text-primary hover:bg-surface-variant"
          >
            <MdArrowBack aria-hidden className="size-5" />
            Volver
          </Link>
        </div>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
        <h1 className="text-3xl font-bold">Aviso de privacidad</h1>
        {notice.isLoading ? <p role="status">Cargando…</p> : null}
        {notice.error ? (
          <p role="alert" className="rounded-control bg-danger-container p-3 text-danger">
            No pudimos cargar el aviso. Intenta de nuevo más tarde.
          </p>
        ) : null}
        {notice.data ? (
          <>
            <p className="text-on-surface-variant">
              Versión {notice.data.version}
              {notice.data.updatedAt ? ` · Actualizado el ${notice.data.updatedAt}` : ''}
            </p>
            <details
              className="rounded-card bg-primary-container p-5 text-on-primary-container"
              open
            >
              <summary className="cursor-pointer font-bold">Aviso simplificado</summary>
              <p className="mt-3 whitespace-pre-line">{notice.data.text}</p>
            </details>
            <article className="flex flex-col gap-3 rounded-card bg-surface p-6 shadow-[var(--shadow-card)]">
              {title ? <h2 className="text-xl font-bold">{title.text}</h2> : null}
              {body.map((block, index) =>
                block.type === 'h2' ? (
                  <h3 key={index} className="pt-3 text-lg font-bold text-primary">
                    {block.text}
                  </h3>
                ) : block.type === 'li' ? (
                  <p key={index} className="pl-4 before:-ml-4 before:mr-2 before:content-['•']">
                    {block.text}
                  </p>
                ) : (
                  <p key={index}>{block.text}</p>
                ),
              )}
            </article>
          </>
        ) : null}
      </main>
    </div>
  );
}
