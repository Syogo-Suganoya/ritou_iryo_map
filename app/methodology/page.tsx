import Link from "next/link";

export const metadata = { title: "優先度の決め方とデータについて | 島しょ・へき地医療アクセス海図" };

export default function MethodologyPage() {
  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <Link href="/#map" className="text-sm underline" style={{ color: "var(--accent-bright)" }}>
          地図に戻る
        </Link>
      </div>

      <div>
        <p className="eyebrow" style={{ color: "var(--accent-bright)" }}>
          METHODOLOGY
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold">優先度の決め方とデータについて</h1>
      </div>

      <div className="panel p-6">
        <ul className="text-sm list-disc pl-5 space-y-2" style={{ color: "var(--text-ink-muted)" }}>
          <li>
            人口・面積: 東京都総務局「東京都の人口（推計）」（東京都オープンデータAPI）
          </li>
          <li>
            医療機関: 東京都保健医療局「救急医療機関一覧」「診療・検査医療機関の一覧」（東京都オープンデータAPI）。
            後者は発熱外来の届出情報のため、小児・妊婦・検査の対応状況は掲載時点のものです
          </li>
          <li>
            優先度と深刻度: 次の値が大きいエリアほど上位・深刻としています。基幹病院（都立広尾病院）までの直線距離 ×
            救急補正（救急告示医療機関なし ×1.5）× 医療機能補正（小児・妊婦対応なし 各×1.2、医療機関ゼロ ×2）
          </li>
          <li>
            最寄りの医療機関は、役場付近からの直線距離で、このサイトに載せている医療機関の中から探しています。
            本土への移動手段は各町村の一般的な交通情報（船・飛行機・ヘリコミューター等）を参考情報として掲載しています
          </li>
          <li>
            医療機関の位置は「国土数値情報（医療機関データ）」（国土交通省）を加工して作成。建物の位置と言い切れない施設は、地図で白抜きのピンにしています
          </li>
          <li>
            道路の所要時間（大島のみ）:
            「国土数値情報（道路データ）」（国土交通省）を加工して作成。このサイトに載せている医療機関のうち、最寄りまでの最短時間を道路ごとに計算しています。
            速度は国道35km/h・都道府県道30km/h・市区町村道20km/hの一律で、一方通行・信号・渋滞・通行止めは含みません。
            徒歩道・石段・庭園路と建設中の道路は除いています。大島の南部診療所が載っていないため、島の南側は実際より長く出ます。優先度には使っていません
          </li>
        </ul>
      </div>
    </div>
  );
}
