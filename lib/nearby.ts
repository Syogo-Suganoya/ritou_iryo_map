// 地図で選んだ地点から近い医療機関（/api/nearby）
export const NEARBY_RADIUS_KM = 50;

export type NearbyFacility = {
  id: number;
  name: string;
  lat: number;
  lng: number;
  is_emergency: boolean;
  geocode_fallback: boolean;
  distance_km: number;
};
