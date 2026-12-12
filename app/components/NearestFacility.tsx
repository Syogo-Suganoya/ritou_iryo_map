import { haversineKm } from "@/lib/geo";
import type { AreaGap, Facility } from "@/lib/gap";

type Nearest = { facility: Facility; km: number };

function findNearest(area: AreaGap, facilities: Facility[]): Nearest | null {
  let best: Nearest | null = null;
  for (const facility of facilities) {
    const km = haversineKm(area.lat, area.lng, facility.lat, facility.lng);
    if (!best || km < best.km) best = { facility, km };
  }
  return best;
}

// 役場付近から見た、最寄りの医療機関と最寄りの救急医療機関。
// 救急はほかの島にしかないことが多いので、海をはさむかどうかも示す
export default function NearestFacility({
  area,
  facilities,
  compact = false,
}: {
  area: AreaGap;
  facilities: Facility[]; // 全エリア分
  compact?: boolean; // トップの右側用。注記を見出しに含めて短くする
}) {
  const nearest = findNearest(area, facilities);
  const emergency = findNearest(area, facilities.filter((f) => f.is_emergency));
  const rows = [
    { label: "最寄り", item: nearest },
    // 最寄りがそのまま救急医療機関なら、同じ行を繰り返さない
    ...(emergency && emergency.facility.id !== nearest?.facility.id
      ? [{ label: "最寄りの救急", item: emergency }]
      : []),
  ];

  return (
    <div className="space-y-2">
      <h4 className="font-bold">
        最寄りの医療機関への交通
        {compact && (
          <span className="text-xs font-normal" style={{ color: "var(--text-ink-muted)" }}>（役場付近から）</span>
        )}
      </h4>
      <dl className="space-y-2">
        {rows.map(({ label, item }) => {
          if (!item) return null;
          const { facility, km } = item;
          const sameArea = facility.area_slug === area.slug;
          const bySea = !sameArea && area.kind === "island";
          return (
            <div key={label} className={compact ? "px-3 py-1.5 flex gap-3" : "px-3 py-2"} style={{ background: "var(--parchment-deep)" }}>
              <dt className={compact ? "text-xs w-18 shrink-0 pt-1" : "text-xs"} style={{ color: "var(--text-ink-muted)" }}>{label}</dt>
              <dd>
                <div className="font-bold">
                  {facility.is_emergency && (
                    <span className="chip chip-emergency mr-1.5 align-middle">救急</span>
                  )}
                  {facility.name}
                </div>
                <div className="text-sm mt-0.5 flex flex-wrap gap-x-2">
                  {bySea ? (
                    <span className="font-bold" style={{ color: "var(--danger)" }}>島の外（船・航空機が必要）</span>
                  ) : (
                    <span>{sameArea ? (area.kind === "island" ? "島内" : "町村内") : "町村の外"}（陸路）</span>
                  )}
                  <span className="font-data whitespace-nowrap">直線 約{km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString()}km</span>
                </div>
              </dd>
            </div>
          );
        })}
      </dl>
      {!compact && (
        <p className="text-xs" style={{ color: "var(--text-ink-muted)" }}>
          役場付近からの距離です。このサイトに載せている医療機関の中で探しています
        </p>
      )}
    </div>
  );
}
