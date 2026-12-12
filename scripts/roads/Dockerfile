# 道路網の事前計算に使うDB（PostGIS + pgRouting）。本番では使わない
# pgrouting/pgrouting の16系はamd64のみなので、Apple Siliconでも動くようPGDGのパッケージから作る
FROM postgres:16-bookworm
RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql-16-postgis-3 postgresql-16-pgrouting \
  && rm -rf /var/lib/apt/lists/*
