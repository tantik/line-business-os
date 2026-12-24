import Link from 'next/link';
import type { ReactNode } from 'react';
import { packages, formatYen, taxNote } from '@/content/packages';
import { getModule } from '@/content/modules';
import { ModuleIcon } from './ModuleIcon';

/** Shared section building blocks: every page is assembled from these. */

export function Section({
  id,
  eyebrow,
  title,
  lead,
  alt = false,
  children,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  lead?: string;
  alt?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`section${alt ? ' section--alt' : ''}`} aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="container">
        <div className="section__head">
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h2 id={id ? `${id}-title` : undefined}>{title}</h2>
          {lead ? <p className="section__lead">{lead}</p> : null}
        </div>
        {children}
      </div>
    </section>
  );
}

export function PainGrid({ items }: { items: readonly { title: string; text: string }[] }) {
  return (
    <ul className="pain-grid">
      {items.map((p) => (
        <li key={p.title} className="card pain">
          <span className="pain__mark" aria-hidden="true">
            ?
          </span>
          <h3>{p.title}</h3>
          <p className="muted">{p.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function PackageCards() {
  return (
    <ul className="package-grid">
      {packages.map((p) => (
        <li key={p.id} className={`card package${p.status === 'soon' ? ' is-soon' : ''}`}>
          <div className="package__head">
            <h3>{p.name}</h3>
            {p.status === 'soon' ? <span className="badge-soon">近日公開</span> : <span className="badge-live">提供中</span>}
          </div>
          <p className="muted">{p.tagline}</p>
          <ul className="package__modules" aria-label="含まれる機能">
            {p.modules.map((id) => (
              <li key={id}>
                <ModuleIcon id={id} size={16} />
                {getModule(id).name}
              </li>
            ))}
          </ul>
          <p className="package__price">
            {p.priceFrom === null ? (
              <span className="muted">料金は公開時にお知らせします</span>
            ) : (
              <>
                <strong>{formatYen(p.priceFrom)}</strong>
                <span className="muted">〜 / 店舗・月</span>
              </>
            )}
          </p>
          {p.href ? (
            <Link href={p.href} className="btn btn--ghost">
              くわしく見る
            </Link>
          ) : null}
        </li>
      ))}
      <li className="package-grid__note muted">{taxNote}</li>
    </ul>
  );
}

export function Steps({ items }: { items: readonly { title: string; text: string }[] }) {
  return (
    <ol className="steps">
      {items.map((s, i) => (
        <li key={s.title} className="steps__item">
          <span className="steps__num" aria-hidden="true">
            {String(i + 1).padStart(2, '0')}
          </span>
          <h3>{s.title}</h3>
          <p className="muted">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

export function Faq({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <div className="faq">
      {items.map((f) => (
        <details key={f.q} className="faq__item">
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/** Final CTA with the three Japanese B2B paths: try / documents / consult. */
export function FinalCta({ title }: { title: string }) {
  return (
    <section id="start" className="final-cta" aria-labelledby="start-title">
      <div className="container final-cta__inner">
        <h2 id="start-title">{title}</h2>
        <p>30日間無料・カード登録なし。無料期間のあと、自動で課金されることはありません。</p>
        <div className="final-cta__actions">
          {/* Prototype: destinations are wired in a later step (sign-up flow, PDF, contact). */}
          <a href="#start" className="btn btn--cta btn--lg">
            30日間無料で試す
          </a>
          <a href="#start" className="btn btn--ghost btn--lg">
            資料をダウンロード
          </a>
          <a href="#start" className="btn btn--ghost btn--lg">
            導入について相談する
          </a>
        </div>
      </div>
    </section>
  );
}
