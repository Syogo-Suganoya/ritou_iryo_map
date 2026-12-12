// 道路ごとに「最寄りの医療機関まで車で何分か」を事前計算し、public/roads/<id>.json を生成する
// 使い方: npm run roads（Docker が必要。PostGIS + pgRouting の作業用DB roads-db で計算する）
// 出典: 国土数値情報（道路データ）（国土交通省）を加工して作成
import { createReadStream, existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const CACHE = join(ROOT, "scripts", "roads", ".cache");
const OUT = join(ROOT, "public", "roads");

// ---------- 対象 ----------
// 道路がつながっている島ごとに1件。bbox は [西, 南, 東, 北] で、対岸の道路が入らない範囲にする
const ROAD_AREAS = [
  { id: "oshima", areaSlug: "oshima", meshes: ["5239"], bbox: [139.32, 34.66, 139.47, 34.81] },
];

// 道路分類（N13_003）ごとの速度 km/h。1:国道 2:都道府県道 3:市区町村道等 4:高速 5:その他 6:不明
const SPEED_SQL = `CASE class WHEN '4' THEN 80 WHEN '1' THEN 35 WHEN '2' THEN 30 ELSE 20 END`;

// ---------- 道路データ（国土数値情報 N13 2024年度版） ----------
async function fetchMesh(mesh) {
  const name = `N13-24_${mesh}`;
  const geojson = join(CACHE, `${name}_GEOJSON`, `${name}.geojson`);
  if (existsSync(geojson)) return geojson;
  mkdirSync(CACHE, { recursive: true });
  const zip = join(CACHE, `${name}.zip`);
  if (!existsSync(zip)) {
    const res = await fetch(`https://nlftp.mlit.go.jp/ksj/gml/data/N13/N13-24/${name}_GEOJSON.zip`);
    if (!res.ok) throw new Error(`道路データ ${mesh} の取得に失敗しました（${res.status}）`);
    // 途中で失敗した書きかけのファイルを次回使わないよう、書き終えてから名前を変える
    writeFileSync(`${zip}.part`, Buffer.from(await res.arrayBuffer()));
    renameSync(`${zip}.part`, zip);
  }
  execFileSync("unzip", ["-qo", zip, "-d", CACHE]);
  return geojson;
}

// 1メッシュで100MBを超えるため、1行に1本ずつ書かれていることを利用して順に読む
async function loadMesh(db, mesh) {
  const path = await fetchMesh(mesh);
  let batch = [];
  let count = 0;
  const flush = async () => {
    if (!batch.length) return;
    await db.query(
      `INSERT INTO raw_roads (kind, class, state, geom)
       SELECT f->'properties'->>'N13_002', f->'properties'->>'N13_003', f->'properties'->>'N13_004',
              ST_SetSRID(ST_GeomFromGeoJSON((f->'geometry')::text), 4326)
       FROM json_array_elements($1::json) AS f`,
      [`[${batch.join(",")}]`]
    );
    count += batch.length;
    batch = [];
  };
  for await (const line of createInterface({ input: createReadStream(path) })) {
    if (!line.startsWith('{ "type": "Feature"')) continue;
    batch.push(line.replace(/,\s*$/, ""));
    if (batch.length >= 5000) await flush();
  }
  await flush();
  if (!count) throw new Error(`道路データ ${mesh} から1本も読めませんでした`);
  console.log(`メッシュ ${mesh}: ${count.toLocaleString()} 本`);
}

// ---------- 道路網の作成と計算 ----------
async function buildArea(db, area) {
  // 車で通れない徒歩道・石段と、公園や施設の中の庭園路、建設中の道路を除く。
  // 幅の狭い道は残す（島では幅員5.5m未満の道が生活道路の大半を占める）
  await db.query(
    `CREATE TEMP TABLE roads ON COMMIT DROP AS
     SELECT id::int, geom,
            ST_Length(geom::geography) AS length_m,
            ST_Length(geom::geography) / 1000 / (${SPEED_SQL}) * 60 AS cost_min,
            NULL::int AS source, NULL::int AS target
     FROM raw_roads
     WHERE ST_Intersects(geom, ST_MakeEnvelope($1, $2, $3, $4, 4326))
       AND kind = '1' AND state <> '5'`,
    area.bbox
  );

  // 元データにノードはないので、線の端点をノードにする。座標が同じ端点（1e-7度 ≒ 1cm）は同じノード
  await db.query(`
    CREATE TEMP TABLE nodes ON COMMIT DROP AS
    SELECT row_number() OVER (ORDER BY geom)::int AS id, geom, NULL::bigint AS component
    FROM (
      SELECT ST_SnapToGrid(ST_StartPoint(geom), 1e-7) AS geom FROM roads
      UNION
      SELECT ST_SnapToGrid(ST_EndPoint(geom), 1e-7) FROM roads
    ) AS p;
    CREATE INDEX ON nodes USING gist (geom);
    ANALYZE nodes;
    UPDATE roads SET source = n.id FROM nodes n WHERE n.geom = ST_SnapToGrid(ST_StartPoint(roads.geom), 1e-7);
    UPDATE roads SET target = n.id FROM nodes n WHERE n.geom = ST_SnapToGrid(ST_EndPoint(roads.geom), 1e-7);
    UPDATE nodes SET component = c.component
    FROM pgr_connectedComponents(
      'SELECT id, source, target, cost_min AS cost, cost_min AS reverse_cost FROM roads'
    ) AS c WHERE c.node = nodes.id;
  `);

  // 医療機関を最寄りのノードに合わせる。孤立した小さな道に合わせるとどこにも行けなくなるため、
  // 一番大きなつながりの中から選ぶ
  const { rows: facilities } = await db.query(
    `SELECT f.name, f.geocode_fallback, n.id AS node_id,
            ST_Distance(n.geom::geography, ST_Point(f.lng, f.lat, 4326)::geography) AS snap_m
     FROM facilities f
     CROSS JOIN LATERAL (
       SELECT id, geom FROM nodes
       WHERE component = (SELECT component FROM nodes GROUP BY component ORDER BY count(*) DESC LIMIT 1)
       ORDER BY geom::geography <-> ST_Point(f.lng, f.lat, 4326)::geography LIMIT 1
     ) AS n
     WHERE f.area_slug = $1 AND ST_Intersects(ST_Point(f.lng, f.lat, 4326), ST_MakeEnvelope($2, $3, $4, $5, 4326))`,
    [area.areaSlug, ...area.bbox]
  );
  if (!facilities.length) throw new Error(`${area.id}: 範囲内に医療機関がありません`);
  for (const f of facilities) {
    console.log(`  ${f.name}: 最寄りノードまで ${Math.round(f.snap_m)}m`);
    if (f.geocode_fallback) console.warn(`  ⚠ ${f.name} はおおよその位置。所要時間がずれる`);
  }

  // 全医療機関から同時に広げ、equicost で各ノードに一番近い医療機関だけを残す。
  // 道路の時間は両端の平均、医療機関は近いほうの端に合わせる
  const { rows } = await db.query(
    `WITH reach AS (
       SELECT node, start_vid, agg_cost FROM pgr_drivingDistance(
         'SELECT id, source, target, cost_min AS cost, cost_min AS reverse_cost FROM roads',
         $1::int[], 1e6, directed => false, equicost => true)
     )
     SELECT ST_AsGeoJSON(r.geom, 5)::json AS geometry, r.length_m,
            (s.agg_cost + t.agg_cost) / 2 AS minutes,
            CASE WHEN s.agg_cost <= t.agg_cost THEN s.start_vid ELSE t.start_vid END AS facility_node
     FROM roads r
     LEFT JOIN reach s ON s.node = r.source
     LEFT JOIN reach t ON t.node = r.target
     ORDER BY r.id`,
    [facilities.map((f) => f.node_id)]
  );

  const nameOf = new Map(facilities.map((f) => [Number(f.node_id), f.name]));
  const features = rows.map((r) => ({
    type: "Feature",
    geometry: r.geometry,
    properties:
      r.minutes == null
        ? {} // つながっていない道
        : { minutes: Math.round(r.minutes * 10) / 10, facility: nameOf.get(Number(r.facility_node)) },
  }));

  mkdirSync(OUT, { recursive: true });
  // 拡張子は .json にする（CDNの圧縮対象から漏れないように）
  const body = JSON.stringify({ type: "FeatureCollection", features });
  writeFileSync(join(OUT, `${area.id}.json`), body + "\n");

  const km = (list) => Math.round(list.reduce((sum, r) => sum + r.length_m, 0) / 1000);
  const reached = rows.filter((r) => r.minutes != null);
  console.log(
    `${area.id}: ${rows.length.toLocaleString()} 本・${km(rows)}km / 到達できない道 ${km(rows) - km(reached)}km` +
      ` / 最長 ${Math.round(Math.max(...reached.map((r) => r.minutes)))}分 / ${Math.round(body.length / 1024)}KB`
  );
  for (const [from, to] of [[0, 10], [10, 20], [20, 30], [30, Infinity]]) {
    console.log(`  ${from}〜${to === Infinity ? "" : to}分: ${km(reached.filter((r) => r.minutes >= from && r.minutes < to))}km`);
  }
}

async function main() {
  const db = new pg.Client({
    connectionString: process.env.ROADS_DATABASE_URL ?? "postgres://ritou:ritou@localhost:5437/ritou",
  });
  await db.connect();
  try {
    // JGD2011（EPSG:6668）の経緯度だが、WGS84との差はこの用途では無視できるので4326として扱う
    await db.query(`
      CREATE EXTENSION IF NOT EXISTS postgis;
      CREATE EXTENSION IF NOT EXISTS pgrouting;
      DROP TABLE IF EXISTS raw_roads;
      CREATE TABLE raw_roads (
        id serial PRIMARY KEY, kind text, class text, state text, geom geometry(LineString, 4326)
      );`);
    for (const mesh of new Set(ROAD_AREAS.flatMap((a) => a.meshes))) await loadMesh(db, mesh);
    await db.query(`CREATE INDEX raw_roads_geom_idx ON raw_roads USING gist (geom); ANALYZE raw_roads;`);
    for (const area of ROAD_AREAS) {
      await db.query("BEGIN");
      await buildArea(db, area);
      await db.query("COMMIT"); // 作業用の一時テーブルはここで消える
    }
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
