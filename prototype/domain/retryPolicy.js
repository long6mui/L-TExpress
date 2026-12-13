// AC-05 Bộ chính sách giao lại (ADR-002). Chính sách là dữ liệu DO-POLICY, không phải code (PRI-02, NFR-B4).
import { DomainError } from './errors.js';

/** Miền giá trị từng tham số (glossary mục 3.3). Ngoài miền thì AS-11 từ chối, không đổi gì. */
const NUMERIC = {
  costPerAttempt: { min: 1000, int: true },
  retryBudget: { min: 0, int: true },
  rescheduleTimeoutH: { min: 1, max: 72 },
  decisionTimeoutH: { min: 1, max: 24 },
  rescheduleHorizonDays: { min: 1, max: 7, int: true },
  eveningRetryReserveRatio: { min: 0, max: 1 },
  evidenceRadiusM: { min: 50, max: 2000, int: true },
};
const ACTIONS = ['RESCHEDULE', 'RETURN'];
const OWNERS = ['customer', 'care'];

/** Kiểm phần chính sách gửi lên AS-11. Sai thì ném ERR_BAD_REQUEST, không đổi gì. */
export function validatePolicyPatch(patch) {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) throw new DomainError('ERR_BAD_REQUEST', 'policy phải là object');
  const out = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'rules') { out.rules = validateRules(v); continue; }
    const spec = Object.hasOwn(NUMERIC, k) ? NUMERIC[k] : null;
    if (!spec) throw new DomainError('ERR_BAD_REQUEST', `Tham số chính sách không tồn tại: ${k}`);
    if (typeof v !== 'number' || !Number.isFinite(v) || v < spec.min || (spec.max !== undefined && v > spec.max) || (spec.int && !Number.isInteger(v))) {
      throw new DomainError('ERR_BAD_REQUEST', `Giá trị không hợp lệ cho ${k}: ${v} (miền ${spec.min}${spec.max !== undefined ? `–${spec.max}` : ' trở lên'})`);
    }
    out[k] = v;
  }
  return out;
}

function validateRules(rules) {
  if (!Array.isArray(rules) || !rules.length) throw new DomainError('ERR_BAD_REQUEST', 'rules phải là mảng khác rỗng');
  const seen = new Set();
  return rules.map((r) => {
    if (!/^RC-[A-Z-]+$/.test(r?.reasonCode ?? '') || !ACTIONS.includes(r.action) || (r.owner && !OWNERS.includes(r.owner))
      || (r.label !== undefined && typeof r.label !== 'string') || (r.callRequired !== undefined && typeof r.callRequired !== 'boolean')) {
      throw new DomainError('ERR_BAD_REQUEST', `Quy tắc không hợp lệ: ${JSON.stringify(r).slice(0, 200)}`);
    }
    if (seen.has(r.reasonCode)) throw new DomainError('ERR_BAD_REQUEST', `Mã lý do ${r.reasonCode} bị trùng trong rules`);
    seen.add(r.reasonCode);
    return { reasonCode: r.reasonCode, label: (r.label ?? r.reasonCode).slice(0, 60), action: r.action, ...(r.owner ? { owner: r.owner } : {}), ...(r.callRequired ? { callRequired: true } : {}) };
  });
}

export const ruleFor = (policy, reasonCode) => policy.rules.find((r) => r.reasonCode === reasonCode) ?? null;

/** Trần chi phí giao lại của đơn: đã chốt ở lần đánh giá gần nhất; chưa đánh giá thì theo chính sách hiện hành cộng lượt bù. */
export const limitOf = (budget, policy) => budget.limit ?? policy.retryBudget + (budget.bonus ?? 0);

/**
 * T-03.1 Đánh giá chính sách giao lại (business rule task), gọi ngay sau AS-04.
 * Trần = chính sách lúc đánh giá + lượt bù (ngoại lệ, khiếu nại), không thấp hơn số đã chi, nên đổi chính sách không hồi tố.
 * Trả quyết định cùng số chuyển trạng thái tương ứng ở glossary mục 5.1 (#6, #7, #8).
 */
export function evaluate({ policy, budget, reasonCode }) {
  const rule = ruleFor(policy, reasonCode);
  if (!rule) throw new Error(`Không có quy tắc cho ${reasonCode}`);
  if (rule.action === 'RETURN') return { decision: 'RETURN', transition: 8, rule };
  const limit = Math.max(policy.retryBudget + (budget.bonus ?? 0), budget.spent);
  const left = limit - budget.spent;
  if (left >= policy.costPerAttempt) return { decision: 'RESCHEDULE', transition: 6, owner: rule.owner ?? 'customer', limit, left, rule };
  return { decision: 'DECISION', transition: 7, owner: 'manager', limit, left, rule };
}
