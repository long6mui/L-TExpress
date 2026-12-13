// Mã lỗi (glossary mục 5.2). Lệnh bị từ chối không đổi dữ liệu và không sinh sự kiện.

/** 14 mã lỗi nghiệp vụ, đúng bảng 5.2 của glossary. */
export const DOMAIN_ERRORS = {
  ERR_ROLE: 403,
  ERR_STATE: 409,
  ERR_CAPACITY_FULL: 409,
  ERR_SHIFT_UNKNOWN: 404,
  ERR_POD_REQUIRED: 422,
  ERR_COLLECT_REQUIRED: 422,
  ERR_EXCEPTION_USED: 409,
  ERR_EXCHANGE_EXISTS: 409,
  ERR_RECEIPT_REQUIRED: 422,
  ERR_EVIDENCE_REQUIRED: 422,
  ERR_OTP_INVALID: 422,
  ERR_NOT_ATTEMPT_OWNER: 403,
  ERR_ADDRESS_UNVERIFIED: 409,
  ERR_LINK_INVALID: 403,
};

/** Hai mã kỹ thuật của tầng API (không phải quy tắc nghiệp vụ): đối tượng không tồn tại, thân request sai. */
export const TRANSPORT_ERRORS = {
  ERR_NOT_FOUND: 404,
  ERR_BAD_REQUEST: 400,
};

export class DomainError extends Error {
  constructor(code, message) {
    super(message);
    if (!(code in DOMAIN_ERRORS) && !(code in TRANSPORT_ERRORS)) throw new Error(`Mã lỗi không có trong glossary: ${code}`);
    this.code = code;
    this.http = DOMAIN_ERRORS[code] ?? TRANSPORT_ERRORS[code];
  }
}

export const fail = (code, message) => { throw new DomainError(code, message); };
