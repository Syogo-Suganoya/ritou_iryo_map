# ローカル用のDB。PostGIS はアプリ（近い医療機関の検索）、pgRouting は道路網の事前計算（npm run roads）で使う
# pgrouting/pgrouting の16系はamd64のみなので、Apple Siliconでも動くようPGDGのパッケージから作る
FROM postgres:16-bookworm
RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql-16-postgis-3 postgresql-16-pgrouting \
  && rm -rf /var/lib/apt/lists/*
