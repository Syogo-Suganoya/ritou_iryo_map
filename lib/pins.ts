import type maplibregl from "maplibre-gl";

// 医療機関のピン。エリアの円（深刻度で色が変わる）と混ざらないよう、色は青、形は四角で揃える。
// 救急は大きめの四角に十字、番地まで特定できない施設は白抜きにする
export const PIN_COLOR = "#2b4acb";

export const PIN_KINDS = [
  { id: "pin-emergency", size: 20, cross: true, approximate: false },
  { id: "pin-emergency-approx", size: 20, cross: true, approximate: true },
  { id: "pin-clinic", size: 13, cross: false, approximate: false },
  { id: "pin-clinic-approx", size: 13, cross: false, approximate: true },
] as const;

// 拡大率2の画面でもぼやけないよう、2倍の大きさで描く
const RATIO = 2;

function drawPin({ size, cross, approximate }: (typeof PIN_KINDS)[number]): ImageData {
  const px = size * RATIO;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d")!;
  const fill = (color: string, inset: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(inset, inset, px - inset * 2, px - inset * 2);
  };
  // 外側の白いふちで、円の上に重なっても見えるようにする
  fill("#ffffff", 0);
  fill(PIN_COLOR, 1.5 * RATIO);
  if (approximate) fill("#ffffff", 4 * RATIO);
  if (cross) {
    ctx.fillStyle = approximate ? PIN_COLOR : "#ffffff";
    const arm = 10 * RATIO;
    const bar = 3 * RATIO;
    ctx.fillRect((px - bar) / 2, (px - arm) / 2, bar, arm);
    ctx.fillRect((px - arm) / 2, (px - bar) / 2, arm, bar);
  }
  return ctx.getImageData(0, 0, px, px);
}

// features には is_emergency と approximate の2つの属性が要る
export function addFacilityPins(map: maplibregl.Map, source: string, minzoom = 0) {
  for (const kind of PIN_KINDS) map.addImage(kind.id, drawPin(kind), { pixelRatio: RATIO });
  map.addLayer({
    id: "facilities-pin",
    type: "symbol",
    source,
    minzoom,
    layout: {
      "icon-image": [
        "concat",
        ["case", ["get", "is_emergency"], "pin-emergency", "pin-clinic"],
        ["case", ["get", "approximate"], "-approx", ""],
      ],
      // 重なっても消さない。島名の表示も妨げない
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
  });
}
