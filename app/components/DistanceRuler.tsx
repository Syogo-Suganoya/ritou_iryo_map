// 「距離定規」— 本土（都立広尾病院）までの直線距離を海図の距離目盛りに見立てて表示する
// このアプリのシグネチャー要素。伊豆諸島(~100〜350km)と小笠原(~1000km)の桁差を
// 対数目盛りで一本の定規上に収め、遠さを一目で比較できるようにする。

const TICKS_KM = [10, 30, 100, 300, 1000];
const MIN_KM = 10;
const MAX_KM = 1200;

function pos(km: number): number {
  const clamped = Math.min(Math.max(km, MIN_KM), MAX_KM);
  const t = (Math.log10(clamped) - Math.log10(MIN_KM)) / (Math.log10(MAX_KM) - Math.log10(MIN_KM));
  return t * 100;
}

export default function DistanceRuler({
  km,
  tone = "light",
  color,
  label = "本土（広尾病院）まで",
}: {
  km: number;
  tone?: "light" | "dark";
  color?: string;
  label?: string;
}) {
  const lineColor = tone === "light" ? "var(--text-ink-muted)" : "var(--text-parchment-muted)";
  const textColor = tone === "light" ? "var(--text-ink)" : "var(--text-parchment)";
  const markColor = color ?? (tone === "light" ? "var(--accent)" : "var(--accent-bright)");
  const x = pos(km);

  return (
    <div className="w-full select-none">
      <div className="text-xs mb-1" style={{ color: lineColor }}>
        {label}（km）
      </div>
      {/* 幅に合わせてSVGを伸ばすと数字が横に潰れるため、目盛りと文字はHTMLで置く */}
      <div className="relative h-14 font-data">
        <div
          className="absolute top-0 text-base font-bold whitespace-nowrap"
          // 端に寄っても、はみ出さないように自分の幅の分だけ戻す
          style={{ left: `${x}%`, transform: `translateX(-${x}%)`, color: textColor }}
        >
          約{Math.round(km).toLocaleString()}km
        </div>
        <div className="absolute inset-x-0 top-8 border-t" style={{ borderColor: lineColor }} />
        {TICKS_KM.map((t) => (
          <div key={t}>
            <div className="absolute top-8 h-1.5 border-l" style={{ left: `${pos(t)}%`, borderColor: lineColor }} />
            <div
              className={`absolute top-10 text-xs ${t === MIN_KM ? "" : "-translate-x-1/2"}`}
              style={{ left: `${pos(t)}%`, color: lineColor }}
            >
              {t.toLocaleString()}
            </div>
          </div>
        ))}
        <div
          className="absolute top-8 w-3 h-3 rounded-full -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${x}%`, background: markColor }}
        />
      </div>
    </div>
  );
}
