// 地図の医療機関ピンを押したときのバルーン（文字の色や大きさは globals.css の .map-popup）
const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function facilityPopupHtml(p: {
  name: string;
  is_emergency: boolean;
  approximate: boolean;
  address?: string;
  phone?: string;
}): string {
  return (
    `<div class="map-popup">` +
    (p.is_emergency ? `<span class="chip chip-emergency">救急告示医療機関</span>` : "") +
    `<div class="map-popup-title">${escapeHtml(p.name)}</div>` +
    (p.address ? `<div>${escapeHtml(p.address)}</div>` : "") +
    (p.phone ? `<div>電話 <span class="font-data">${escapeHtml(p.phone)}</span></div>` : "") +
    (p.approximate ? `<div class="map-popup-note">※おおよその位置です</div>` : "") +
    `</div>`
  );
}
