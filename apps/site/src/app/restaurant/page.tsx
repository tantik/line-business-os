import type { Metadata } from 'next';
import { brand } from '@/content/brand';
import { getPackage, formatYen, taxNote } from '@/content/packages';
import { ModuleShowcase } from '@/components/ModuleShowcase';
import { PackageConstructor } from '@/components/PackageConstructor';
import { Faq, FinalCta, PainGrid, Section, Steps } from '@/components/Sections';

const pkg = getPackage('restaurant');

export const metadata: Metadata = {
  title: `${pkg.name} | ${brand.name}`,
  description: pkg.tagline,
};

const pains = [
  { title: 'シフト作りが休日の仕事に', text: 'ホールとキッチンの希望をチャットで集めて、表計算で組み直していませんか。' },
  { title: '朝になって牛乳がない', text: '在庫の減りに気づくのは、使う直前。買い出しが二重になることも。' },
  { title: 'HACCPの記録用紙', text: '冷蔵庫の温度や清掃の記録が紙のまま。書き忘れの確認も大変です。' },
  { title: 'レシピが人によって違う', text: '作り方やアレルゲンの情報が、ベテランの頭の中にしかありません。' },
  { title: '引き継ぎが口頭だけ', text: '昼から夜へ、伝えたつもりが伝わっていない。' },
  { title: '2店舗目から見えなくなる', text: '店舗が増えると、どの店がどうなっているのか分からなくなります。' },
] as const;

const plans = [
  { name: 'S', price: 9800, staff: 'スタッフ20人まで' },
  { name: 'M', price: 14800, staff: 'スタッフ21〜50人' },
] as const;

const steps = [
  { title: '無料で申し込む', text: 'カード登録は不要です。' },
  { title: '店舗とメニューを登録', text: '店舗、スタッフ、品目、衛生チェックの項目を設定します。初期設定の代行もできます。' },
  { title: 'スタッフを招待', text: 'メールで招待するだけ。スタッフは自分のスマホで使えます。' },
  { title: '営業しながら使う', text: '希望提出、記録、引き継ぎが、その日から回り始めます。' },
] as const;

const faq = [
  { q: '1店舗だけでも使えますか？', a: 'はい。1店舗から使えて、店舗が増えたら同じアプリで追加できます。' },
  { q: 'HACCPの記録に使えますか？', a: '温度や清掃などのチェック項目を設定して、スマホで記録できます。基準外の値はすぐに分かります。' },
  { q: 'アルバイトでも使いこなせますか？', a: 'スタッフの画面は、その日に必要なことだけを表示します。スマホがあれば使えます。' },
  { q: '無料期間が終わったらどうなりますか？', a: '自動で課金されることはありません。お申し込みいただいた場合のみ、続けてご利用いただけます。' },
] as const;

export default function RestaurantPage() {
  return (
    <>
      <section className="hero hero--package">
        <div className="container hero__inner">
          <div className="hero__copy">
            <p className="eyebrow">{pkg.name}</p>
            <h1>
              カフェ・レストランの
              <br />
              毎日を、ひとつのアプリで。
            </h1>
            <p className="hero__lead">
              シフト、勤怠、在庫、発注、レシピ、衛生チェック、引き継ぎ。飲食店の現場に必要な機能を、ひとつのパッケージにまとめました。
            </p>
            <div className="hero__actions">
              <a href="#start" className="btn btn--cta btn--lg">
                30日間無料で試す
              </a>
              <a href="#pricing" className="btn btn--ghost btn--lg">
                料金を見る
              </a>
            </div>
            <p className="hero__note muted">カード登録なし・自動で課金されません</p>
          </div>
          <div className="hero__visual">
            <PackageConstructor fixed="restaurant" />
          </div>
        </div>
      </section>

      <Section id="pains" eyebrow="こんなお悩みありませんか？" title="飲食店の「いつものこと」を、もっとラクに。" alt>
        <PainGrid items={pains} />
      </Section>

      <Section id="modules" eyebrow="機能" title="ホールもキッチンも、同じアプリで。">
        <ModuleShowcase ids={pkg.modules} variant="restaurant" />
      </Section>

      <Section id="pricing" eyebrow="料金" title="店舗ごとの月額料金。" lead="すべての機能が使えます。店舗の数だけお申し込みください。" alt>
        <div className="pricing">
          {plans.map((p) => (
            <div key={p.name} className="card pricing__plan">
              <p className="pricing__name">プラン {p.name}</p>
              <p className="pricing__price">
                <strong>{formatYen(p.price)}</strong>
                <span className="muted"> / 店舗・月</span>
              </p>
              <p className="muted">{p.staff}</p>
              <p className="pricing__day muted">1日あたり約{formatYen(Math.round(p.price / 30))}</p>
            </div>
          ))}
          <div className="card pricing__plan pricing__plan--partner">
            <p className="pricing__name">導入パートナー（先着10社）</p>
            <p className="pricing__price">
              <strong>{formatYen(6980)}</strong>
              <span className="muted"> / 店舗・月 × 12か月</span>
            </p>
            <p className="muted">1店舗限定。月1回30分のヒアリングと、匿名での導入事例へのご協力をお願いする特別価格です。</p>
          </div>
        </div>
        <p className="muted pricing__note">{taxNote}</p>
      </Section>

      <Section id="flow" eyebrow="導入の流れ" title="営業を止めずに始められます。">
        <Steps items={steps} />
      </Section>

      <Section id="faq" eyebrow="よくある質問" title="よくある質問" alt>
        <Faq items={faq} />
      </Section>

      <FinalCta title="まずは30日間、お店で試してみませんか。" />
    </>
  );
}
