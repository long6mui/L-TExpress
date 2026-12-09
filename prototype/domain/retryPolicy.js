// AC-05 Bộ chính sách giao lại (ADR-002). Chính sách là dữ liệu DO-POLICY, không phải code (PRI-02, NFR-B4).
import { DomainError } from './errors.js';

const NUMERIC = {
  costPerAttempt: { min: 0, int: true },
  retryBudget: { min: 0, int: true },
  rescheduleTimeoutH: { min: 1 },
  decisionTimeoutH: { min: 1 },
  rescheduleHorizonDays: { min: 0, int: true },
  eveningRetryReserveRatio: { min: 0, max: 1 },
};
const ACTIONS = ['RESCHEDULE', 'RETURN'];
const OWNERS = ['customer', 'care'];

/** Kiểm phần chính sách gửi lên AS-11. Sai thì ném ERR_BAD_REQUEST, không đổi gì. */
export function validatePolicyPatch(patch) {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) throw new DomainError('ERR_BAD_REQUEST', 'policy phải là object');
  const out = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'rules') { out.rules = validateRules(v); continue; }
    const spec = NUMERIC[k];
    if (!spec) throw new DomainError('ERR_BAD_REQUEST', `Tham số chính sách không tồn tại: ${k}`);
    if (typeof v !== 'number' || !Number.isFinite(v) || v < spec.min || (spec.max !== undefined && v > spec.max) || (spec.int && !Number.isInteger(v))) {
      throw new DomainError('ERR_BAD_REQUEST', `Giá trị không hợp lệ cho ${k}: ${v}`);
    }
    out[k] = v;
  }
  return out;
}

function validateRules(rules) {
  if (!Array.isArray(rules) || !rules.length) throw new DomainError('ERR_BAD_REQUEST', 'rules phải là mảng khác rỗng');
  return rules.map((r) => {
    if (!/^RC-[A-Z-]+$/.test(r?.reasonCode ?? '') || !ACTIONS.includes(r.action) || (r.owner && !OWNERS.includes(r.owner))) {
      throw new DomainError('ERR_BAD_REQUEST', `Quy tắc không hợp lệ: ${JSON.stringify(r)}`);
    }
    return { reasonCode: r.reasonCode, label: r.label ?? r.reasonCode, action: r.action, ...(r.owner ? { owner: r.owner } : {}) };
  });
}

export const ruleFor = (policy, reasonCode) => policy.rules.find((r) => r.reasonCode === reasonCode) ?? null;

/** Ngân sách hiện hành của đơn: theo chính sách lúc đánh giá, cộng một lần giao nếu đã được duyệt ngoại lệ. */
export const limitOf = (budget, policy) => policy.retryBudget + (budget.exceptionApprovedBy ? policy.costPerAttempt : 0);

/**
 * T-03.1 Đánh giá chính sách giao lại (business rule task), gọi ngay sau AS-04.
 * Trả quyết định cùng số chuyển trạng thái tương ứng ở glossary mục 5.1 (#6, #7, #8).
 */
export function evaluate({ policy, budget, reasonCode }) {
  const rule = ruleFor(policy, reasonCode);
  if (!rule) throw new Error(`Không có quy tắc cho ${reasonCode}`);
  if (rule.action === 'RETURN') return { decision: 'RETURN', transition: 8, rule };
  const limit = limitOf(budget, policy);
  const left = limit - budget.spent;
  if (left >= policy.costPerAttempt) return { decision: 'RESCHEDULE', transition: 6, owner: rule.owner ?? 'customer', limit, left, rule };
  return { decision: 'DECISION', transition: 7, owner: 'manager', limit, left, rule };
}
