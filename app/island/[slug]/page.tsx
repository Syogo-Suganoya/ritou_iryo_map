import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { FACILITY_COLUMNS, LEVELS, gapLevel, gapReasons, type AreaGap, type Facility } from "@/lib/gap";
import IslandMiniMap from "./IslandMiniMap";
import DistanceRuler from "../../components/DistanceRuler";
import FacilityList from "../../components/FacilityList";
import NearestFacility from "../../components/NearestFacility";

export const metadata = { title: "島別詳細 | 島しょ・へき地医療アクセスマップ" };

export default async function IslandPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!/^[a-z]+$/.test(slug)) notFound();

  const db = await getDb();
  const { rows } = await db.query<AreaGap>(
    `SELECT * FROM area_gap WHERE slug = $1`,
    [slug]
  );
  const area = rows[0];
  if (!area) notFound();

  // 最寄りの救急はほかのエリアにもあるため、全件を取ってから絞る
  const { rows: allFacilities } = await db.query<Facility>(
    `SELECT ${FACILITY_COLUMNS} FROM facilities f ORDER BY f.is_emergency DESC, f.name`
  );
  const facilities = allFacilities.filter((f) => f.area_slug === slug);

  const lv = LEVELS[gapLevel(Number(area.gap_score))];
  const distKm = Number(area.distance_to_hub_km);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <Link href="/#map" className="text-sm underline" style={{ color: "var(--accent-bright)" }}>
          地図に戻る
        </Link>
      </div>

      {/* ヘッダー */}
      <div className="panel p-6 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="eyebrow" style={{ color: "var(--text-ink-muted)" }}>
              {area.kind === "island" ? "ISLAND" : "REMOTE AREA"}
            </p>
            <h1 className="text-2xl font-bold">{area.name}</h1>
            <p className="text-sm mt-1" style={{ color: "var(--text-ink-muted)" }}>
              {area.municipality}（{area.subprefecture}）
            </p>
            <p className="text-sm mt-2">
              オンライン診療の優先度{" "}
              <span className="text-2xl font-extrabold font-data" style={{ color: lv.color }}>
                {Number(area.priority_rank)}位
              </span>
              <span style={{ color: "var(--text-ink-muted)" }}> / 11エリア中</span>
            </p>
            <p className="text-sm">
              <span style={{ color: "var(--text-ink-muted)" }}>優先とする理由 </span>
              {gapReasons(area).join("・")}
            </p>
          </div>
          <span className={`chip ${lv.badge}`}>医療アクセスギャップ: {lv.label}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3" style={{ background: "var(--parchment-deep)" }}>
            <div className="text-xs" style={{ color: "var(--text-ink-muted)" }}>人口</div>
            <div className="text-xl font-bold font-data">{area.population.toLocaleString()} 人</div>
          </div>
          <div className="p-3" style={{ background: "var(--parchment-deep)" }}>
            <div className="text-xs" style={{ color: "var(--text-ink-muted)" }}>世帯数</div>
            <div className="text-xl font-bold font-data">
              {area.households ? Number(area.households).toLocaleString() : "—"} 世帯
            </div>
          </div>
          <div className="p-3" style={{ background: "var(--parchment-deep)" }}>
            <div className="text-xs" style={{ color: "var(--text-ink-muted)" }}>面積</div>
            <div className="text-xl font-bold font-data">
              {area.area_km2 ? Number(area.area_km2).toLocaleString() : "—"} km²
            </div>
          </div>
          <div className="p-3" style={{ background: "var(--parchment-deep)" }}>
            <div className="text-xs" style={{ color: "var(--text-ink-muted)" }}>医療機関</div>
            <div className="text-xl font-bold font-data">
              {Number(area.facility_count)} か所
              <span className="text-sm font-normal" style={{ color: "var(--text-ink-muted)" }}>
                （救急 {Number(area.emergency_count)}）
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 交通手段 */}
      <div className="panel p-6 grid md:grid-cols-2 gap-x-8 gap-y-4">
        <NearestFacility area={area} facilities={allFacilities} />
        <div className="space-y-3">
          <DistanceRuler km={distKm} tone="light" color={lv.color} label="基幹病院（都立広尾病院）まで直線" />
          <p className="text-sm">
            本土への移動手段: {area.transport}
            {area.travel_note && `（${area.travel_note}）`}
          </p>
          {area.kind === "island" && (
            <p className="text-xs" style={{ color: "var(--text-ink-muted)" }}>
              急患時はヘリコプター等による東京消防庁・自衛隊の救急搬送体制があります
            </p>
          )}
        </div>
      </div>

      {/* 医療機関一覧 */}
      <div className="panel p-6 space-y-4">
        <h2 className="font-bold">医療機関一覧（{facilities.length}か所）</h2>
        <FacilityList facilities={facilities} />
        <IslandMiniMap center={{ lat: area.lat, lng: area.lng }} facilities={facilities} />
        <p className="text-xs" style={{ color: "var(--text-ink-muted)" }}>
          出典: 救急医療機関一覧・診療・検査医療機関の一覧（東京都保健医療局）。「対応」は掲載時点の届出情報にもとづくもので、最新の診療体制は各医療機関にご確認ください。地図の白抜きのピンは、おおよその位置に置いた施設です
        </p>
      </div>

      <div className="text-center">
        <Link href="/#map" className="btn btn-outline inline-flex">
          ランキングで全エリアを比較する
        </Link>
      </div>
    </div>
  );
}
