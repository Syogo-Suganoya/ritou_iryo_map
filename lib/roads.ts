// 道路ごとの「最寄りの医療機関まで車で何分か」（npm run roads で事前計算した静的ファイル）

// 計算済みの島。増やすときは scripts/roads/build.mjs の ROAD_AREAS と揃える
export const ROAD_AREAS: {
  id: string;
  label: string;
  bounds: [number, number, number, number];
}[] = [{ id: "oshima", label: "大島", bounds: [139.34, 34.67, 139.46, 34.805] }];

// max は「この値未満」。道路の速度は種類ごとの一律の値なので、細かい差は出さず10分刻みにする
export const ROAD_BANDS = [
  { max: 10, label: "10分未満", color: "#2bb39a" },
  { max: 20, label: "10〜20分", color: "#2f80c8" },
  { max: 30, label: "20〜30分", color: "#5b3fa8" },
  { max: Infinity, label: "30分以上", color: "#c2185b" },
];
export const ROAD_UNREACHABLE = { label: "つながっていない道", color: "#94a3b8" };

export const ROAD_ATTRIBUTION =
  '<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N13-2024.html" target="_blank">「国土数値情報（道路データ）」（国土交通省）</a>を加工して作成';
