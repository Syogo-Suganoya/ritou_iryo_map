"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import maplibregl from "maplibre-gl";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  LEVELS,
  LEGEND_ORDER,
  gapLevel,
  type AreaGap,
  type Facility,
} from "@/lib/gap";
import { ROAD_AREAS, ROAD_ATTRIBUTION, ROAD_BANDS, ROAD_UNREACHABLE } from "@/lib/roads";
import { NEARBY_RADIUS_KM, type NearbyFacility } from "@/lib/nearby";
import { PIN_COLOR, addFacilityPins } from "@/lib/pins";
import { facilityPopupHtml } from "@/lib/popup";
import AreaDetailPanel from "./AreaDetailPanel";

const GSI_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  glyphs: "https://glyphs.geolonia.com/{fontstack}/{range}.pbf",
  sources: {
    gsi: {
      type: "raster",
      tiles: ["https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution:
        '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
    },
  },
  layers: [{ id: "gsi", type: "raster", source: "gsi" }],
};

const CIRCLE_COLOR: maplibregl.ExpressionSpecification = [
  "match",
  ["get", "level"],
  "critical", LEVELS.critical.color,
  "high", LEVELS.high.color,
  "moderate", LEVELS.moderate.color,
  "low", LEVELS.low.color,
  "#94a3b8",
];

// 道路の色: 最寄りの医療機関までの分数を10分刻みで塗り分け、分数がない道は灰色にする
const ROAD_COLOR: maplibregl.ExpressionSpecification = [
  "case",
  ["!", ["has", "minutes"]], ROAD_UNREACHABLE.color,
  ["<", ["get", "minutes"], ROAD_BANDS[0].max], ROAD_BANDS[0].color,
  ["<", ["get", "minutes"], ROAD_BANDS[1].max], ROAD_BANDS[1].color,
  ["<", ["get", "minutes"], ROAD_BANDS[2].max], ROAD_BANDS[2].color,
  ROAD_BANDS[3].color,
];

const VIEWS: { key: string; label: string; bounds: [number, number, number, number] }[] = [
  { key: "izu", label: "伊豆諸島", bounds: [138.8, 32.2, 140.1, 34.95] },
  { key: "ogasawara", label: "小笠原", bounds: [141.9, 26.5, 142.4, 27.3] },
  { key: "nishitama", label: "西多摩", bounds: [138.95, 35.6, 139.35, 35.95] },
];

type Tab = "map" | "compare";
const TABS: { key: Tab; label: string }[] = [
  { key: "map", label: "地図＋ランキング" },
  { key: "compare", label: "人口対比" },
];

export default function Workbench() {
  const [islands, setIslands] = useState<AreaGap[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(0);
  // 今見ている表示エリア。道路の表示などで別の場所へ移ったら null
  const [view, setView] = useState<string | null>("izu");
  const [tab, setTab] = useState<Tab>("map");
  const [showRoads, setShowRoads] = useState(false);
  // 「近い医療機関を探す」: オンの間は、地図のクリックを地点の指定として扱う
  const [picking, setPicking] = useState(false);
  const pickingRef = useRef(false);
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [nearby, setNearby] = useState<NearbyFacility[] | null>(null);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  // 一覧に戻ったとき、どれを見ていたかを示し続けるために直前の選択を覚えておく
  const [lastSlug, setLastSlug] = useState<string | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const sideRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch("/api/islands")
      .then((r) => r.json())
      .then((d) => (d.error ? setError(d.error) : setIslands(d.islands)))
      .catch(() => setError("エリア情報の取得に失敗しました"));
    fetch("/api/facilities")
      .then((r) => r.json())
      .then((d) => (d.error ? setError(d.error) : setFacilities(d.facilities)))
      .catch(() => setError("医療機関情報の取得に失敗しました"));
    const applyHash = () => {
      const h = window.location.hash.replace("#", "");
      setTab(h === "compare" ? h : "map");
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  const ranked = useMemo(
    () => [...islands].sort((a, b) => Number(a.priority_rank) - Number(b.priority_rank)),
    [islands]
  );
  const selectedArea = useMemo(
    () => ranked.find((a) => a.slug === selectedSlug) ?? null,
    [ranked, selectedSlug]
  );

  // 選択の入口は一覧と地図バブルの2か所。lastSlug は一覧へ戻ったときの
  // ハイライトと復帰位置に使うので、選択時に必ず一緒に更新する
  function selectArea(slug: string) {
    setSelectedSlug(slug);
    setLastSlug(slug);
    setView(null);
  }

  function selectTab(t: Tab) {
    setTab(t);
    history.replaceState(null, "", t === "map" ? "#" : `#${t}`);
  }

  // 地図初期化（タブ切替では破棄せず、表示/非表示のみ切り替える）
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: GSI_STYLE,
      center: [139.5, 33.8],
      zoom: 7,
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    map.addControl(new maplibregl.NavigationControl(), "top-right");
    map.on("load", () => {
      map.resize();
      map.addSource("islands", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addSource("facilities", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "islands-bubble",
        type: "circle",
        source: "islands",
        paint: {
          "circle-radius": ["+", 7, ["*", 0.16, ["sqrt", ["get", "population"]]]],
          "circle-color": CIRCLE_COLOR,
          "circle-opacity": 0.55,
          "circle-stroke-width": 2,
          "circle-stroke-color": CIRCLE_COLOR,
        },
      });
      map.addLayer({
        id: "islands-label",
        type: "symbol",
        source: "islands",
        layout: {
          "text-field": ["get", "name"],
          "text-size": 12,
          "text-offset": [0, 1.8],
          "text-font": ["Noto Sans CJK JP Regular"],
        },
        paint: {
          "text-color": "#334155",
          "text-halo-color": "#ffffff",
          "text-halo-width": 1.5,
        },
      });
      addFacilityPins(map, "facilities", 8.5);

      // 選んだ地点と、近い医療機関までの直線
      map.addSource("nearby", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer(
        {
          id: "nearby-line",
          type: "line",
          source: "nearby",
          filter: ["==", ["geometry-type"], "LineString"],
          paint: { "line-color": "#334155", "line-width": 1.5, "line-dasharray": [3, 2] },
        },
        "facilities-pin"
      );
      map.addLayer({
        id: "nearby-origin",
        type: "circle",
        source: "nearby",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 6,
          "circle-color": "#334155",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
        },
      });
      map.on("click", (e) => {
        if (!pickingRef.current) return;
        const p = e.lngLat.wrap();
        setNearby(null);
        setNearbyError(null);
        setOrigin({ lat: p.lat, lng: p.lng });
      });

      map.on("click", "islands-bubble", (e) => {
        if (pickingRef.current) return;
        const pins = map.queryRenderedFeatures(e.point, { layers: ["facilities-pin"] });
        if (pins.length) return;
        const f = e.features?.[0];
        if (!f) return;
        const p = f.properties as Record<string, string>;
        popupRef.current?.remove();
        // selectArea は setState を呼ぶだけで参照が安定しているため、
        // 初回のみ実行されるこの効果内から直接呼んでよい
        selectArea(p.slug);
        setTab("map");
      });
      map.on("click", "facilities-pin", (e) => {
        if (pickingRef.current) return;
        const f = e.features?.[0];
        if (!f) return;
        const p = f.properties as Parameters<typeof facilityPopupHtml>[0];
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({ offset: 10 })
          .setLngLat(e.lngLat)
          .setHTML(facilityPopupHtml(p))
          .addTo(map);
      });
      for (const layer of ["islands-bubble", "facilities-pin"]) {
        map.on("mouseenter", layer, () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", layer, () => {
          map.getCanvas().style.cursor = "";
        });
      }
      setMapReady((n) => n + 1);
    });
    mapRef.current = map;
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as Record<string, unknown>).__map = map;
    }
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.getSource<maplibregl.GeoJSONSource>("islands")?.setData({
      type: "FeatureCollection",
      features: islands.map((a) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [a.lng, a.lat] },
        properties: {
          slug: a.slug,
          name: a.name,
          population: a.population,
          facility_count: Number(a.facility_count),
          emergency_count: Number(a.emergency_count),
          gap_score: Number(a.gap_score),
          priority_rank: Number(a.priority_rank),
          level: gapLevel(Number(a.gap_score)),
        },
      })),
    });
    map.getSource<maplibregl.GeoJSONSource>("facilities")?.setData({
      type: "FeatureCollection",
      features: facilities.map((f) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [f.lng, f.lat] },
        properties: {
          name: f.name,
          address: f.address,
          phone: f.phone,
          is_emergency: f.is_emergency,
          approximate: f.geocode_fallback,
        },
      })),
    });
  }, [islands, facilities, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.fitBounds(VIEWS[0].bounds, { padding: 40, duration: 800 });
  }, [mapReady]);

  // 同じエリアをもう一度押したときも、元の表示範囲に戻す
  function goView(key: string) {
    setView(key);
    const v = VIEWS.find((v) => v.key === key);
    if (v) mapRef.current?.fitBounds(v.bounds, { padding: 40, duration: 800 });
  }

  // 道路の所要時間。ファイルが大きいので、初めて表示したときに読み込む
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    for (const area of ROAD_AREAS) {
      const id = `roads-${area.id}`;
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, "visibility", showRoads ? "visible" : "none");
        continue;
      }
      if (!showRoads) continue;
      map.addSource(id, {
        type: "geojson",
        data: `/roads/${area.id}.json`,
        attribution: ROAD_ATTRIBUTION,
      });
      map.addLayer(
        {
          id,
          type: "line",
          source: id,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": ROAD_COLOR,
            "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.8, 12, 2, 16, 5],
          },
        },
        "islands-bubble" // 円・ピン・島名より下に敷く
      );
      map.on("click", id, (e) => {
        if (pickingRef.current) return;
        // 円やピンの上では、そちらのクリックを優先する
        if (map.queryRenderedFeatures(e.point, { layers: ["islands-bubble", "facilities-pin"] }).length) return;
        const p = e.features?.[0]?.properties as { minutes?: number; facility?: string } | undefined;
        if (!p) return;
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({ offset: 6 })
          .setLngLat(e.lngLat)
          .setHTML(
            p.minutes == null
              ? `<div class="map-popup map-popup-title">${ROAD_UNREACHABLE.label}</div>`
              : `<div class="map-popup"><div class="map-popup-title">車で約${Math.max(1, Math.round(p.minutes))}分</div>` +
                  `最寄り: ${p.facility}</div>`
          )
          .addTo(map);
      });
    }
  }, [showRoads, mapReady]);

  // 地点が選ばれたら、近い医療機関をDB（PostGIS）に問い合わせる
  useEffect(() => {
    if (!origin) return;
    const abort = new AbortController();
    fetch(`/api/nearby?lat=${origin.lat}&lng=${origin.lng}`, { signal: abort.signal })
      .then((r) => r.json())
      .then((d) => (d.error ? setNearbyError(d.error) : setNearby(d.facilities)))
      .catch(() => {
        if (!abort.signal.aborted) setNearbyError("近い医療機関を検索できませんでした");
      });
    return () => abort.abort(); // 続けて別の地点を選んだら、前の結果は捨てる
  }, [origin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.getSource<maplibregl.GeoJSONSource>("nearby")?.setData({
      type: "FeatureCollection",
      features: origin
        ? [
            {
              type: "Feature",
              properties: {},
              geometry: { type: "Point", coordinates: [origin.lng, origin.lat] },
            },
            ...(nearby ?? []).map((f) => ({
              type: "Feature" as const,
              properties: {},
              geometry: {
                type: "LineString" as const,
                coordinates: [[origin.lng, origin.lat], [f.lng, f.lat]],
              },
            })),
          ]
        : [],
    });
  }, [origin, nearby, mapReady]);

  function togglePicking() {
    const next = !picking;
    setPicking(next);
    pickingRef.current = next;
    popupRef.current?.remove();
    setOrigin(null);
    setNearby(null);
    setNearbyError(null);
  }

  function toggleRoads() {
    const next = !showRoads;
    setShowRoads(next);
    popupRef.current?.remove();
    // 初期表示の縮尺では道路が見えないので、対象の島まで寄せる
    if (next) {
      setView(null);
      mapRef.current?.fitBounds(ROAD_AREAS[0].bounds, { padding: 30, duration: 800 });
    }
  }

  // 一覧・地図ピンからの選択でマップを注視点に寄せる
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedArea) return;
    map.flyTo({ center: [selectedArea.lng, selectedArea.lat], zoom: Math.max(map.getZoom(), 9), duration: 600 });
  }, [selectedArea, mapReady]);

  // 詳細に切り替わったとき、その先頭が視界に入るようにする
  useEffect(() => {
    const el = sideRef.current;
    if (!el) return;
    if (selectedSlug) {
      // lg以上は地図の横にあるので、先頭が画面の上に隠れているときだけ戻す。lg未満は地図の下まで送る。
      // smooth は環境（reduced motion 等）によっては無視されスクロールごと起きないため使わない
      const sideBySide = window.matchMedia("(min-width: 1024px)").matches;
      if (!sideBySide || el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
    } else if (lastSlug) {
      // 一覧へ戻ったら、見ていた項目まで送り返す（先頭に飛ばされると位置を見失うため）
      el.querySelector(`[data-slug="${lastSlug}"]`)?.scrollIntoView({ block: "nearest" });
    }
  }, [selectedSlug, lastSlug]);

  // タブが地図に戻った時にキャンバスサイズを再計測
  useEffect(() => {
    if (tab === "map") {
      requestAnimationFrame(() => mapRef.current?.resize());
    }
  }, [tab]);

  const chartData = ranked.map((a) => ({
    name: a.name,
    population: a.population,
    facility_count: Number(a.facility_count),
  }));

  return (
    <div className="space-y-3 lg:flex-1 lg:flex lg:flex-col">
      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => selectTab(t.key)}
            className="border px-4 py-2 lg:py-1.5 text-sm font-bold eyebrow"
            style={
              tab === t.key
                ? { background: "var(--accent-bright)", color: "var(--ink)", borderColor: "var(--accent-bright)" }
                : { color: "var(--text-parchment-muted)", borderColor: "var(--ink-line-strong)" }
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}

      {/* 地図タブ：常時マウントし、非表示時はCSSで隠すのみ（WebGLコンテキストを保持） */}
      <div className={tab === "map" ? "lg:flex-1 lg:flex lg:flex-col" : "hidden"}>
        <div className="grid grid-cols-1 gap-5 lg:flex-1 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_36rem]">
          {/* 左の列: 上に操作と凡例、下に地図。地図は残りの高さいっぱいに広げる */}
          <div className="min-w-0 flex flex-col gap-2">
            <div className="panel-ink px-3 py-2 space-y-2">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                <div className="segmented" role="group" aria-label="地図の表示エリア">
                  {VIEWS.map((v) => (
                    <button key={v.key} onClick={() => goView(v.key)} aria-pressed={view === v.key}>
                      {v.label}
                    </button>
                  ))}
                </div>
                <button role="switch" aria-checked={picking} onClick={togglePicking} className="map-switch">
                  <span className="map-switch-track" />
                  近い医療機関を探す
                </button>
                <button role="switch" aria-checked={showRoads} onClick={toggleRoads} className="map-switch">
                  <span className="map-switch-track" />
                  道路の所要時間（{ROAD_AREAS.map((a) => a.label).join("・")}）
                </button>
              </div>
              <ul className="map-legend">
                <li className="font-bold">エリアの深刻度</li>
                {LEGEND_ORDER.map((l) => (
                  <li key={l}>
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: LEVELS[l].color }} />
                    {LEVELS[l].label}
                  </li>
                ))}
              </ul>
              <ul className="map-legend">
                <li className="font-bold">医療機関</li>
                <li>
                  <span
                    className="w-4 h-4 border border-white text-white font-bold leading-none flex items-center justify-center"
                    style={{ backgroundColor: PIN_COLOR }}
                  >
                    +
                  </span>
                  救急
                </li>
                <li>
                  <span className="w-3 h-3 border border-white" style={{ backgroundColor: PIN_COLOR }} />
                  診療所等
                </li>
                <li>
                  <span className="w-3 h-3 bg-white" style={{ border: `2px solid ${PIN_COLOR}`, outline: "1px solid #fff" }} />
                  おおよその位置
                </li>
              </ul>
              {showRoads && (
                <div className="border-t pt-2" style={{ borderColor: "var(--ink-line)" }}>
                  <ul className="map-legend">
                    <li className="font-bold">最寄りの医療機関まで車で</li>
                    {[...ROAD_BANDS, ROAD_UNREACHABLE].map((b) => (
                      <li key={b.label}>
                        <span className="w-4 h-1" style={{ backgroundColor: b.color }} />
                        {b.label}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-xs" style={{ color: "var(--text-parchment-muted)" }}>
                    道路の種類ごとの一律の速度で計算した目安です。一方通行・信号・渋滞・通行止めは含みません。
                    大島の南部診療所が未収録のため、島の南側は実際より長く出ます
                  </p>
                </div>
              )}
            </div>
            <div className="relative lg:flex-1 lg:min-h-64">
            <div className="h-[420px] lg:h-auto lg:absolute lg:inset-0">
              <div
                ref={containerRef}
                className="h-full overflow-hidden border"
                style={{ borderColor: "var(--ink-line)" }}
              />
            </div>
            {/* 地図を押すたびに地図の位置がずれないよう、結果は地図に重ねて出す */}
            {picking && (
              <div className="absolute top-2 left-2 right-14 max-w-sm text-sm panel px-3 py-2 space-y-1 shadow-lg" aria-live="polite">
                {!origin && <p>地図を押すと、その地点から{NEARBY_RADIUS_KM}km以内の医療機関を近い順に表示します</p>}
                {origin && !nearby && !nearbyError && <p>検索しています…</p>}
                {nearbyError && <p style={{ color: "var(--danger)" }}>{nearbyError}</p>}
                {nearby?.length === 0 && <p>{NEARBY_RADIUS_KM}km以内に医療機関はありません</p>}
                {nearby && nearby.length > 0 && (
                  <>
                    <ol className="space-y-1">
                      {nearby.map((f, i) => (
                        <li key={f.id} className="leading-snug">
                          {i + 1}. <span className="font-bold">{f.name}</span>
                          {f.is_emergency && "（救急）"}{" "}
                          <span className="font-data whitespace-nowrap">
                            {f.geocode_fallback && "約"}
                            {f.distance_km.toFixed(1)}km
                          </span>
                        </li>
                      ))}
                    </ol>
                    <p className="text-xs" style={{ color: "var(--text-ink-muted)" }}>
                      直線距離です。海をはさむ場合もそのまま測っています
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
          </div>
          {/* 一覧と詳細は排他表示。詳細を一覧の下に積むと、選んでも画面外に出てしまうため */}
          <div
            ref={sideRef}
            className="min-w-0 lg:grid lg:grid-cols-[minmax(0,1fr)] lg:*:col-start-1 lg:*:row-start-1"
          >
          {/* 選ぶエリアで高さが変わらないよう、全エリアの詳細を見えない状態で同じマスに重ね、最長のものに揃える。
              縦に並ぶ狭い画面では、下に大きな空白ができるだけなので使わない */}
          {ranked.map((a) => (
            <div key={a.slug} className="hidden lg:block invisible" aria-hidden inert>
              <AreaDetailPanel
                area={a}
                facilities={facilities.filter((f) => f.area_slug === a.slug)}
                allFacilities={facilities}
                onClose={() => {}}
              />
            </div>
          ))}
          {selectedArea ? (
            <AreaDetailPanel
              area={selectedArea}
              facilities={facilities.filter((f) => f.area_slug === selectedArea.slug)}
              allFacilities={facilities}
              onClose={() => setSelectedSlug(null)}
            />
          ) : (
          // 詳細と同じ高さになるよう、余りは各行に均等に配る
          <div className="lg:flex lg:flex-col">
          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <h2 className="font-bold">オンライン診療を優先したい順</h2>
            <Link href="/methodology" className="text-xs underline" style={{ color: "var(--text-parchment-muted)" }}>
              順位の決め方
            </Link>
          </div>
          <ul className="space-y-1 lg:flex-1 lg:flex lg:flex-col">
            {ranked.map((a) => {
              const lv = LEVELS[gapLevel(Number(a.gap_score))];
              const active = a.slug === (selectedSlug ?? lastSlug);
              return (
                <li key={a.slug} data-slug={a.slug} className="lg:flex-1">
                  <button
                    onClick={() => selectArea(a.slug)}
                    className="panel panel-hover flex items-center gap-3 w-full lg:h-full text-left px-4 py-1.5 leading-snug"
                    style={active ? { borderColor: "var(--accent)", background: "var(--parchment-deep)" } : undefined}
                  >
                    <span className="font-data text-xl font-bold w-8 shrink-0 text-center" style={{ color: lv.color }}>
                      {Number(a.priority_rank)}
                    </span>
                    <span className="min-w-0 flex-1 font-bold">{a.name}</span>
                    <span className="flex gap-x-3 text-sm whitespace-nowrap" style={{ color: "var(--text-ink-muted)" }}>
                      <span>{a.population.toLocaleString()}人</span>
                      <span className="hidden sm:inline lg:hidden xl:inline w-14">
                        {Number(a.emergency_count) > 0 ? "救急あり" : "救急なし"}
                      </span>
                    </span>
                    <span className={`chip shrink-0 ${lv.badge}`}>{lv.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          </div>
          )}
          </div>
        </div>
      </div>

      {tab === "compare" && (
        <section className="panel p-4 sm:p-6">
          <h2 className="font-bold mb-1">人口と医療機関数の対比</h2>
          <p className="text-xs mb-4" style={{ color: "var(--text-ink-muted)" }}>
            人口規模に対して医療機関が少ないエリアほど、1機関への依存度が高くなります（出典: 東京都の人口（推計）・東京都保健医療局）
          </p>
          <div className="h-96">
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--parchment-line)" />
                <XAxis dataKey="name" fontSize={11} interval={0} angle={-30} textAnchor="end" height={70} stroke="var(--text-ink-muted)" />
                <YAxis yAxisId="pop" fontSize={12} width={52} stroke="var(--text-ink-muted)" />
                <YAxis yAxisId="fac" orientation="right" fontSize={12} width={32} allowDecimals={false} stroke="var(--text-ink-muted)" />
                <Tooltip />
                <Legend />
                <Bar isAnimationActive={false} yAxisId="pop" dataKey="population" name="人口" fill="#2f7a68" />
                <Bar isAnimationActive={false} yAxisId="fac" dataKey="facility_count" name="医療機関数" fill="#b0842c" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </div>
  );
}
