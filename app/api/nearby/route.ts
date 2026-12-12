import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { NEARBY_RADIUS_KM, type NearbyFacility } from "@/lib/nearby";

const LIMIT = 5;

// 空文字や未指定が 0 と解釈されないよう、数値として読めるものだけを受け付ける
function parseCoord(value: string | null, max: number): number | null {
  if (!value?.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
}

// 指定した地点から近い順に医療機関を返す
export async function GET(req: NextRequest) {
  const lat = parseCoord(req.nextUrl.searchParams.get("lat"), 90);
  const lng = parseCoord(req.nextUrl.searchParams.get("lng"), 180);
  if (lat === null || lng === null) {
    return NextResponse.json({ error: "lat と lng を緯度経度で指定してください" }, { status: 400 });
  }
  try {
    const db = await getDb();
    // geography なので距離はメートル。地球を楕円体とみなして計算される
    const { rows } = await db.query<NearbyFacility>(
      `WITH p AS (SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS point)
       SELECT f.id, f.name, f.lat, f.lng, f.is_emergency, f.geocode_fallback,
              ST_Distance(f.location, p.point) / 1000 AS distance_km
       FROM facilities f, p
       WHERE ST_DWithin(f.location, p.point, $3)
       ORDER BY f.location <-> p.point
       LIMIT $4`,
      [lng, lat, NEARBY_RADIUS_KM * 1000, LIMIT]
    );
    return NextResponse.json({ facilities: rows });
  } catch (e) {
    console.error("近い医療機関の検索に失敗", e);
    return NextResponse.json({ error: "近い医療機関を検索できませんでした" }, { status: 500 });
  }
}
