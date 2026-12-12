import Link from "next/link";
import { LEVELS, gapLevel, gapReasons, type AreaGap, type Facility } from "@/lib/gap";
import DistanceRuler from "./DistanceRuler";
import FacilityList from "./FacilityList";
import NearestFacility from "./NearestFacility";

// 一覧から選んだエリアの詳細を、ページ遷移せずその場で開くパネル。
// エリア名を押すと /island/[slug] の詳細ページ（ミニマップつき）へ移る。
export default function AreaDetailPanel({
  area,
  facilities,
  allFacilities,
  onClose,
}: {
  area: AreaGap;
  facilities: Facility[];
  allFacilities: Facility[]; // 最寄りの救急はほかのエリアにもあるため、全件から探す
  onClose?: () => void;
}) {
  const lv = LEVELS[gapLevel(Number(area.gap_score))];
  const distKm = Number(area.distance_to_hub_km);
  const hasEmergency = Number(area.emergency_count) > 0;

  return (
    <div className="panel px-5 pt-5 pb-2 space-y-2.5">
      {onClose && (
        <button
          onClick={onClose}
          // 詳細を下まで読んでも、いつでも一覧に戻れるように上に固定する
          className="sticky top-0 z-10 -mx-5 -mt-5 px-5 py-2 text-sm font-bold hairline-b text-left"
          style={{ color: "var(--accent)", background: "var(--parchment)", width: "calc(100% + 2.5rem)" }}
        >
          ランキング一覧に戻る
        </button>
      )}
      {/* 見出しを押すと、ミニマップのある詳細ページへ移る */}
      <Link
        href={`/island/${area.slug}`}
        className="group flex items-start justify-between gap-4"
      >
        <div>
          <p className="eyebrow" style={{ color: "var(--text-ink-muted)" }}>
            {area.kind === "island" ? "ISLAND" : "REMOTE AREA"} · 優先度 {Number(area.priority_rank)}位
          </p>
          <h3 className="text-2xl font-bold underline underline-offset-4 decoration-1 group-hover:text-[var(--accent)]">
            {area.name}
          </h3>
          <p className="mt-1 text-sm flex flex-wrap gap-x-4">
            <span>人口 {area.population.toLocaleString()}人</span>
            <span>
              医療機関 {Number(area.facility_count)}か所
              {hasEmergency ? `（救急 ${Number(area.emergency_count)}）` : "（救急なし）"}
            </span>
          </p>
          <p className="text-sm">
            <span style={{ color: "var(--text-ink-muted)" }}>優先とする理由 </span>
            {gapReasons(area).join("・")}
          </p>
        </div>
        <span className={`chip shrink-0 ${lv.badge}`}>{lv.label}</span>
      </Link>

      <div className="hairline-t pt-2.5">
        <NearestFacility area={area} facilities={allFacilities} compact />
      </div>

      <div className="hairline-t pt-2.5">
        <DistanceRuler km={distKm} tone="light" color={lv.color} label="基幹病院（都立広尾病院）まで直線" />
      </div>

      <div className="hairline-t pt-2.5 space-y-1">
        <div className="flex items-baseline justify-between gap-3">
          <h4 className="font-bold">医療機関一覧（{facilities.length}か所）</h4>
          <Link href={`/island/${area.slug}`} className="text-sm underline shrink-0" style={{ color: "var(--accent)" }}>
            住所・対応を見る
          </Link>
        </div>
        <FacilityList facilities={facilities} compact />
      </div>
    </div>
  );
}
