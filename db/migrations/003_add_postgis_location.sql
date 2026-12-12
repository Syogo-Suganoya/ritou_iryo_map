-- 近い医療機関を探せるように、PostGIS と位置の列を足す（既存のDB用）
-- 何度流しても結果は変わらない
BEGIN;

CREATE EXTENSION IF NOT EXISTS postgis;

-- lat / lng から自動で作られる。緯度経度を直せば一緒に変わる
ALTER TABLE facilities ADD COLUMN IF NOT EXISTS location geography(Point, 4326)
  GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography) STORED;

CREATE INDEX IF NOT EXISTS facilities_location_idx ON facilities USING gist (location);

COMMIT;
