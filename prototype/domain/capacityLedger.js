// AC-02 Lập kế hoạch ca: sổ sức chứa ca DO-LEDGER (ADR-001, glossary mục 3.4).
// Mọi phép đặt chỗ đi qua tryReserve: một "cập nhật có điều kiện", tương đương
//   UPDATE ledger SET reservedX = reservedX + 1
//   WHERE shiftId = ? AND reservedNew + reservedRetry < capacity [AND reservedNew < capacity - retryReserve]
// Trả true nếu đúng một dòng bị ảnh hưởng. Đây là cửa duy nhất làm tăng sức chứa đã đặt (PRI-01).

/** Chỗ dự phòng cho đơn giao lại: chỉ ca Tối có, = floor(capacity × eveningRetryReserveRatio). */
export const retryReserveFor = (slot, capacity, ratio) => (slot === 'TOI' ? Math.floor(capacity * ratio) : 0);

export function createLedger(shift, capacity, ratio) {
  return {
    shiftId: shift.id,
    slot: shift.slot,
    capacity,
    reservedNew: 0,
    reservedRetry: 0,
    retryReserve: retryReserveFor(shift.slot, capacity, ratio),
  };
}

export const reserved = (L) => L.reservedNew + L.reservedRetry;

/** Đơn giao lại: đã có ít nhất một lần đi giao. Đơn mới (kể cả đơn đổi chưa giao lần nào): attemptCount = 0. */
export const kindOf = (order) => (order.attemptCount >= 1 ? 'retry' : 'new');

/** Điều kiện đặt chỗ theo loại đơn (bảng ở glossary mục 3.4). */
export function hasRoom(L, kind) {
  if (reserved(L) >= L.capacity) return false;
  if (kind === 'new') return L.reservedNew < L.capacity - L.retryReserve;
  return true;
}

/** Số chỗ còn đặt được cho loại đơn này. */
export function freeFor(L, kind) {
  const total = L.capacity - reserved(L);
  if (kind === 'new') return Math.max(0, Math.min(total, L.capacity - L.retryReserve - L.reservedNew));
  return Math.max(0, total);
}

/** Cập nhật có điều kiện: chỉ tăng bộ đếm khi còn chỗ. Không bao giờ làm reserved > capacity (R1). */
export function tryReserve(L, kind) {
  if (!hasRoom(L, kind)) return false;
  if (kind === 'new') L.reservedNew += 1;
  else L.reservedRetry += 1;
  return true;
}

/** Đổi sức chứa hoặc tỷ lệ dự phòng (AS-11). Bên gọi đã kiểm capacity >= reserved. */
export function applyCapacity(L, capacity, ratio) {
  L.capacity = capacity;
  L.retryReserve = retryReserveFor(L.slot, capacity, ratio);
}
