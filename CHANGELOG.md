# リリースノート

利用者から見える変更を、新しい順にまとめています。

## 未リリース

### 近い医療機関の検索

- 地図で選んだ地点から、50km以内の医療機関を近い順に探せるようになりました。「近い医療機関を探す」ボタンを押してから地図を選びます

参考にした資料:

- スライド: [PostGISの上流から下流まで](https://docs.google.com/presentation/d/1xiOs4VQewtfTmnJ6u8RswFYDMlU4kYkN8uT5w9OH6ds/edit)（PostgreSQL Conference Japan 2026） / リポジトリ: [Kanahiro/jpug-pgcon2026-postgisserver](https://github.com/Kanahiro/jpug-pgcon2026-postgisserver)

### 大島の道路の所要時間

- 大島の道路を、最寄りの医療機関まで車で何分かかるかで色分けできるようになりました。地図の「道路の所要時間（大島）」ボタンで切り替えます
- 大島の南部診療所が載っていないため、島の南側は実際より長く出ます

参考にした資料:

- スライド: [国土数値情報 道路データで作る、全国対応の到達圏・経路探索 Web アプリ](https://www.docswell.com/s/shi-works/Z1Q66P-2026-11-28-132622) / リポジトリ: [shiwaku/ksj-route-search-api](https://github.com/shiwaku/ksj-route-search-api)

### 医療機関の位置の修正

- 八丈島の2つの医療機関が同じ位置に重なり、町立八丈病院のピンを選べなかった問題を直しました
- 父島に表示されていた母島診療所を、母島の集落の位置に直しました
- 三宅島・父島・檜原村・奥多摩町などで、実際と離れた場所に表示されていた医療機関を、建物の位置に直しました
- 正確な位置を確かめられていない医療機関（利島・御蔵島・母島）を、白抜きのピンで見分けられるようになりました

参考にした資料:

- 本: 『現場のプロがわかりやすく教える位置情報エンジニア養成講座』（2023年、ISBN 978-4-7980-6892-3） / リポジトリ: [Kanahiro/location-tech-sample-v1](https://github.com/Kanahiro/location-tech-sample-v1)

## 2026-08-23 初版

- 島しょ9町村と西多摩へき地2町村の医療アクセスを、地図・ランキング・人口対比・優先エリア提案の1画面で見られます
- 島別詳細のページと、スコアの計算方法のページを用意しました
