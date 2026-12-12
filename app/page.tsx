import { getDb } from "@/lib/db";
import Workbench from "./components/Workbench";

export const dynamic = "force-dynamic";

async function getCounts() {
  try {
    const db = await getDb();
    const { rows } = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM areas)                              AS areas,
         (SELECT COUNT(*) FROM facilities)                         AS facilities,
         (SELECT COUNT(*) FROM facilities WHERE is_emergency)      AS emergencies,
         (SELECT SUM(population) FROM areas)                       AS population`
    );
    return rows[0] as {
      areas: string;
      facilities: string;
      emergencies: string;
      population: string;
    };
  } catch {
    return null;
  }
}

export default async function Home() {
  const counts = await getCounts();

  return (
    <div className="fit-page space-y-3 lg:flex-1 lg:flex lg:flex-col">
      {/* 地図が最初の画面に入るよう、見出しは小さくまとめる */}
      <section className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <div>
          <h1 className="text-2xl font-extrabold leading-snug">
            船で24時間かかる医療圏を、
            <span className="inline-block" style={{ color: "var(--accent-bright)" }}>一枚の海図に。</span>
          </h1>
          <p className="mt-1 text-sm lg:hidden" style={{ color: "var(--text-parchment-muted)" }}>
            東京都の島しょ・へき地の医療機関と、そこまでの遠さを地図で見られます
          </p>
        </div>
        {counts && (
          <p className="text-sm" style={{ color: "var(--text-parchment-muted)" }}>
            {counts.areas}エリア / 医療機関 {counts.facilities}か所（救急{counts.emergencies}） / 人口{" "}
            {Number(counts.population).toLocaleString()}人
          </p>
        )}
      </section>

      <Workbench />
    </div>
  );
}
