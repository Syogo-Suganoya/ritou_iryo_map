-- 医療機関の位置と geocode_fallback を直す（既存のDB用。新しいDBは db/init の seed に反映済み）
-- 値は scripts/ingest.mjs の結果と同じ。何度流しても結果は変わらない
-- 使い方: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/001_fix_facility_locations.sql
BEGIN;

UPDATE facilities AS f
SET lat = v.lat, lng = v.lng, geocode_fallback = v.geocode_fallback
FROM (VALUES
  ('okutama', '奥多摩町国民健康保険奥多摩病院', 35.823605, 139.093445, true),
  ('hachijo', '国民健康保険　町立八丈病院', 33.112835, 139.791626, false),
  ('ogasawara', '小笠原村診療所', 27.100689, 142.197836, true),
  ('toshima', '利島村国民健康保険診療所', 34.529148, 139.281952, true),
  ('niijima', '新島村国民健康保険式根島診療所', 34.326527, 139.213501, true),
  ('miyake', '三宅村国民健康保険直営中央診療所', 34.122299, 139.533127, false),
  ('okutama', '社会福祉法人双葉会診療所', 35.787006, 139.124954, true),
  ('aogashima', '青ヶ島村国民健康保険青ヶ島診療所', 32.466946, 139.763336, true),
  ('ogasawara', '母島診療所', 26.641772, 142.158878, true),
  ('okutama', '古里診療所', 35.818459, 139.148499, true),
  ('hachijo', '岩渕クリニック', 33.117092, 139.801743, false),
  ('mikurajima', '東京都御蔵島村国民健康保険直営御蔵島診療所', 33.897301, 139.595917, true),
  ('hinohara', '檜原村国民健康保険檜原診療所', 35.726822, 139.14888, true)
) AS v (area_slug, name, lat, lng, geocode_fallback)
WHERE f.area_slug = v.area_slug AND f.name = v.name;

COMMIT;
