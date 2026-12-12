-- 医療機関の位置を、国土数値情報（医療機関データ）の建物の位置に直す（既存のDB用）
-- 全16件を書き換えるので、001 を流していないDBにはこれだけ流せばよい。何度流しても結果は変わらない
BEGIN;

UPDATE facilities AS f
SET lat = v.lat, lng = v.lng, geocode_fallback = v.geocode_fallback
FROM (VALUES
  ('okutama', '奥多摩町国民健康保険奥多摩病院', 35.800414, 139.088648, false),
  ('oshima', '大島医療センター', 34.74934, 139.357031, false),
  ('hachijo', '国民健康保険　町立八丈病院', 33.112898, 139.791728, false),
  ('ogasawara', '小笠原村診療所', 27.098983, 142.19596, false),
  ('toshima', '利島村国民健康保険診療所', 34.529352, 139.282585, true),
  ('niijima', '新島村国民健康保険式根島診療所', 34.326403, 139.214945, false),
  ('miyake', '三宅村国民健康保険直営中央診療所', 34.122246, 139.531219, false),
  ('okutama', '社会福祉法人双葉会診療所', 35.800645, 139.11662, false),
  ('aogashima', '青ヶ島村国民健康保険青ヶ島診療所', 32.466508, 139.763324, false),
  ('ogasawara', '母島診療所', 26.641766, 142.158878, true),
  ('okutama', '古里診療所', 35.815258, 139.149915, false),
  ('niijima', '新島村国民健康保険本村診療所', 34.37058, 139.257119, false),
  ('hachijo', '岩渕クリニック', 33.117058, 139.802028, false),
  ('kouzushima', '東京都神津島村国民健康保険直営診療所', 34.204605, 139.135412, false),
  ('mikurajima', '東京都御蔵島村国民健康保険直営御蔵島診療所', 33.89701, 139.59515, true),
  ('hinohara', '檜原村国民健康保険檜原診療所', 35.735491, 139.144135, false)
) AS v (area_slug, name, lat, lng, geocode_fallback)
WHERE f.area_slug = v.area_slug AND f.name = v.name;

COMMIT;
