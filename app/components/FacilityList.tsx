import type { Facility } from "@/lib/gap";

const CARE: { key: "pediatric" | "maternity" | "testing"; label: string }[] = [
  { key: "pediatric", label: "小児" },
  { key: "maternity", label: "妊婦" },
  { key: "testing", label: "検査" },
];

// 医療機関の一覧。表にすると狭い幅で横スクロールになり、電話や診療曜日が隠れるため、1件ずつ縦に並べる
// compact はトップの右側用で、住所と対応を省く（詳細ページには全項目を出す）
export default function FacilityList({ facilities, compact = false }: { facilities: Facility[]; compact?: boolean }) {
  if (!facilities.length) {
    return (
      <p className="text-sm" style={{ color: "var(--danger)" }}>
        オープンデータに登録された医療機関がありません。
      </p>
    );
  }
  return (
    <ul>
      {facilities.map((f) => (
        <li key={f.id} className={compact ? "hairline-t py-1.5" : "hairline-t py-2.5 space-y-1"}>
          <div>
            <div className="font-bold">
              {f.is_emergency && <span className="chip chip-emergency mr-2 align-middle">救急</span>}
              {f.name}
            </div>
            {!compact && <div className="text-sm" style={{ color: "var(--text-ink-muted)" }}>{f.address}</div>}
          </div>
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <div className="flex gap-2">
              <dt style={{ color: "var(--text-ink-muted)" }}>電話</dt>
              <dd className="font-data">
                {f.phone ? <a href={`tel:${f.phone}`} className="underline">{f.phone}</a> : "—"}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0" style={{ color: "var(--text-ink-muted)" }}>診療</dt>
              <dd>{f.open_hours.replace("診療曜日: ", "") || "—"}</dd>
            </div>
            {!compact && (
              <div className="flex gap-2">
                <dt style={{ color: "var(--text-ink-muted)" }}>対応</dt>
                <dd>{CARE.filter((c) => f[c.key]).map((c) => c.label).join("・") || "—"}</dd>
              </div>
            )}
          </dl>
        </li>
      ))}
    </ul>
  );
}
