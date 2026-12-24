import Link from 'next/link';
import { brand } from '@/content/brand';
import { packages } from '@/content/packages';

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link href="/" className="logo" aria-label={`${brand.name}（${brand.reading}）トップへ`}>
          <span className="logo__mark" aria-hidden="true" />
          {brand.name}
        </Link>
        <nav aria-label="メイン" className="site-nav">
          <Link href="/#modules">機能</Link>
          <Link href="/#packages">業種別パッケージ</Link>
          <Link href="/#pricing">料金</Link>
          <Link href="/#faq">よくある質問</Link>
        </nav>
        <a href="#start" className="btn btn--cta btn--sm">
          無料で試す
        </a>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div>
          <p className="logo">
            <span className="logo__mark" aria-hidden="true" />
            {brand.name}
          </p>
          <p className="muted">現場の仕事を、ひとつに。</p>
        </div>
        <nav aria-label="業種別パッケージ">
          <p className="site-footer__title">パッケージ</p>
          <ul>
            {packages.map((p) => (
              <li key={p.id}>
                {p.href ? <Link href={p.href}>{p.name}</Link> : <span className="muted">{p.name}（近日公開）</span>}
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="container muted site-footer__legal">© {brand.name}</p>
    </footer>
  );
}

/** Sticky bottom CTA on phones (Japanese SMB convention). */
export function StickyCta() {
  return (
    <div className="sticky-cta">
      <p>
        <strong>30日間無料</strong>
        <span>カード登録なし・自動で課金されません</span>
      </p>
      <a href="#start" className="btn btn--cta btn--sm">
        無料で試す
      </a>
    </div>
  );
}
