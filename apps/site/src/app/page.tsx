import { brand } from '@/content/brand';
import { modules } from '@/content/modules';
import { PackageConstructor } from '@/components/PackageConstructor';
import { ModuleShowcase } from '@/components/ModuleShowcase';
import { Faq, FinalCta, PackageCards, PainGrid, Section, Steps } from '@/components/Sections';

/** Platform home: sells the platform; each industry has its own package page. */
const pains = [
  { title: 'シフト作りに毎月何時間も', text: '希望の回収はチャット、作成は表計算。休みの日に作業していませんか。' },
  { title: '「切れていた」に後から気づく', text: '在庫の数は誰かの頭の中。買い忘れや二重の買い出しが起きがちです。' },
  { title: '記録が紙のまま', text: '衛生や点検の記録用紙。書き忘れの確認も、保管も手間がかかります。' },
  { title: '「聞いてない」が起きる', text: '引き継ぎやトラブルの共有が口頭だけ。次のシフトに伝わりません。' },
  { title: '現場にいないと分からない', text: '今日は回っているか、問題はないか。電話で確認していませんか。' },
  { title: 'アプリがバラバラ', text: '機能ごとに別のサービス。スタッフが覚えきれず、結局使われません。' },
] as const;

const steps = [
  { title: '無料で申し込む', text: 'カード登録は不要です。' },
  { title: '業種のパッケージを選ぶ', text: '店舗・スタッフ・品目などを登録します。初期設定の代行もご相談ください。' },
  { title: 'スタッフを招待', text: 'メールで招待するだけ。スタッフは自分のスマホで使えます。' },
  { title: '毎日の運用へ', text: 'シフト・記録・引き継ぎが、ひとつのアプリで回り始めます。' },
] as const;

const faq = [
  { q: 'どんな業種で使えますか？', a: '現在は飲食店向けパッケージを提供しています。在庫管理だけのパッケージや、サロン向けパッケージも準備中です。' },
  { q: 'LINEがなくても使えますか？', a: 'はい、LINEがなくても使えます。お店のLINE公式アカウントと連携することもできます。' },
  { q: 'スマホだけで使えますか？', a: 'はい。スタッフはスマホで、店長・オーナーはスマホでもパソコンでも使えます。' },
  { q: '無料期間が終わったらどうなりますか？', a: '自動で課金されることはありません。お申し込みいただいた場合のみ、続けてご利用いただけます。' },
  { q: 'スタッフに見せたくない情報はありますか？', a: '役割（オーナー・店長・スタッフ）と店舗ごとに、見られる範囲を分けています。' },
] as const;

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__copy">
            <p className="eyebrow">業種別パッケージで使う、現場のための業務アプリ</p>
            <h1>
              現場の仕事を、
              <br />
              ひとつに。
            </h1>
            <p className="hero__lead">
              シフト、勤怠、在庫、衛生チェック、引き継ぎ。{brand.name}
              は、必要な機能を業種ごとのパッケージにまとめて、チームの毎日をひとつのアプリにします。
            </p>
            <div className="hero__actions">
              <a href="#start" className="btn btn--cta btn--lg">
                30日間無料で試す
              </a>
              <a href="#modules" className="btn btn--ghost btn--lg">
                機能を見る
              </a>
            </div>
            <p className="hero__note muted">カード登録なし・自動で課金されません</p>
          </div>
          <PackageConstructor />
        </div>
      </section>

      <Section id="pains" eyebrow="こんなお悩みありませんか？" title="現場の「あるある」、そのままにしていませんか。" alt>
        <PainGrid items={pains} />
      </Section>

      <Section
        id="modules"
        eyebrow="機能"
        title="ひとつのアプリに、現場の仕事をまとめる。"
        lead="機能はすべて同じ画面・同じ操作。パッケージを変えても、使い方は変わりません。"
      >
        <ModuleShowcase ids={modules.filter((m) => m.status === 'available').map((m) => m.id)} variant="generic" />
      </Section>

      <Section
        id="packages"
        eyebrow="業種別パッケージ"
        title="あなたの業種に合わせた組み合わせで。"
        lead="必要な機能だけをまとめたパッケージ。お店が増えても、同じアプリで管理できます。"
        alt
      >
        <div id="pricing" />
        <PackageCards />
      </Section>

      <Section id="flow" eyebrow="導入の流れ" title="今日から始められます。">
        <Steps items={steps} />
      </Section>

      <Section id="faq" eyebrow="よくある質問" title="よくある質問" alt>
        <Faq items={faq} />
      </Section>

      <FinalCta title="まずは30日間、無料で試してみませんか。" />
    </>
  );
}
