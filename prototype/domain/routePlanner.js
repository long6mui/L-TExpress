// AC-03 Tối ưu tuyến (AS-12): phân cụm theo quận rồi sắp điểm dừng bằng láng giềng gần nhất, xuất phát từ hub.
// Heuristic, không phải VRP toàn cục (ngoài phạm vi). Chỉ đọc các đơn đã ASSIGNED vào ca:
// không đổi trạng thái đơn, không chạm sổ sức chứa, nên không thể làm vi phạm R1.

const KM_PER_DEG = 111.32;

export function distanceKm(a, b) {
  const dx = (a.lng - b.lng) * KM_PER_DEG * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  const dy = (a.lat - b.lat) * KM_PER_DEG;
  return Math.hypot(dx, dy);
}

/** Quãng đường đi lần lượt các điểm dừng `stops` (đơn có lat, lng) xuất phát từ hub, làm tròn 0,01 km. */
export function routeKm(hub, stops) {
  let km = 0;
  let cur = hub;
  for (const o of stops) { km += distanceKm(cur, o); cur = o; }
  return Math.round(km * 100) / 100;
}

export function planRoutes({ shiftId, orders, hub, routeIds = {} }) {
  const byDistrict = new Map();
  for (const o of orders) {
    if (!byDistrict.has(o.district)) byDistrict.set(o.district, []);
    byDistrict.get(o.district).push(o);
  }
  const routes = [];
  for (const [district, list] of [...byDistrict.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const left = [...list].sort((a, b) => a.id.localeCompare(b.id));
    const stops = [];
    let cur = hub;
    let km = 0;
    while (left.length) {
      let best = 0;
      for (let i = 1; i < left.length; i++) if (distanceKm(cur, left[i]) < distanceKm(cur, left[best])) best = i;
      const next = left.splice(best, 1)[0];
      km += distanceKm(cur, next);
      stops.push({ orderId: next.id, seq: stops.length + 1 });
      cur = next;
    }
    routes.push({ id: `${routeIds[district] ?? `TUY-${district}`}-${shiftId}`, district, shiftId, stops, distanceKm: Math.round(km * 100) / 100 });
  }
  return routes;
}
