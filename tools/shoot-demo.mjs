#!/usr/bin/env node
// Chụp ảnh giao diện prototype cho Chương 8 và slide (report/figures/demo-*.png).
// Trạng thái của mỗi ảnh được dựng bằng CHÍNH các bước kịch bản trong prototype/public/scenarios.js (chạy tới một bước
// nhất định), nên ảnh khớp với điều test API đã kiểm. Chụp bằng Microsoft Edge headless có sẵn trên Windows, profile mới
// (công tắc "Chi tiết kỹ thuật" mặc định tắt). Không dùng thư viện ngoài.
// Chạy: node tools/shoot-demo.mjs            (biến môi trường EDGE=... nếu Edge cài ở chỗ khác)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROTO = path.join(ROOT, 'prototype');
const OUT = path.join(ROOT, 'report/figures');
const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
if (!fs.existsSync(EDGE)) { console.error(`Không thấy Edge ở ${EDGE}`); process.exit(1); }

process.chdir(PROTO); // server.js đọc data/ và config/ theo đường dẫn tương đối
const { createApp } = await import(pathToFileURL(path.join(PROTO, 'server.js')).href);
const { SCENARIOS, runStep, newVars } = await import(pathToFileURL(path.join(PROTO, 'public/scenarios.js')).href);
const sc = (id) => SCENARIOS.find((s) => s.id === id);

const { server } = createApp();
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

async function run(steps) {
  const vars = newVars(); // OTP, token liên kết, giờ hệ thống: bước sau đọc từ bước trước, như test API
  for (const st of steps) {
    const r = await runStep(st, { base, vars });
    if (r.problems.length) throw new Error(`${st.say}: ${r.problems.join('; ')}`);
  }
  return vars;
}
// Chạy kịch bản tới (không gồm) bước đầu tiên có câu mô tả khớp mẫu
const until = (id, re) => { const s = sc(id).steps; const k = s.findIndex((x) => re.test(x.say ?? '')); return s.slice(0, k < 0 ? s.length : k); };
const call = (method, p, body, role, actor) => runStep({ method, path: p, body, role, actor }, { base });

// execFile bất đồng bộ: server chạy chung tiến trình phải còn phục vụ được trang trong lúc Edge chụp
async function shoot(file, url, h = 820) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lt-shot-'));
  const out = path.join(OUT, file);
  await promisify(execFile)(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`,
    // live=0: không mở luồng đồng bộ SSE, vì kết nối mở mãi làm Edge headless chờ tới hết thời gian
    `--window-size=1280,${h}`, '--force-device-scale-factor=1.5', '--virtual-time-budget=4000', `--screenshot=${out}`, `${base}${url}${url.includes('?') ? '&' : '?'}live=0`],
  { timeout: 60000 });
  fs.rmSync(profile, { recursive: true, force: true });
  console.log(`report/figures/${file}  ←  ${url}`);
}

const SHOTS = [
  {
    // S2 + S5: ca Sáng đầy, đơn thứ 6 vào hàng chờ có hạn, ca Tối có chỗ giữ riêng, tuyến ca Sáng đã tối ưu
    file: 'demo-dieuphoi.png', url: '/?tab=dieuphoi', h: 900,
    build: async () => {
      await run(until('S2', /Gán lại DH-006/));
      await call('POST', '/api/shifts/TOI-15/assignments', { orderIds: ['DH-008', 'DH-009', 'DH-010'] }, 'dispatcher', 'dp-01');
      await call('POST', '/api/shifts/SANG-15/route-plan', {}, 'dispatcher', 'dp-01');
    },
  },
  {
    // S5: khách vắng ca Sáng, mở liên kết trong SMS (kèm token như tin thật); ca Tối chỉ còn chỗ giữ riêng cho khách hẹn lại
    file: 'demo-khach.png', url: '/?tab=khach&order=DH-012', h: 820,
    build: async () => `&token=${encodeURIComponent((await run(until('S5', /^Khách mở liên kết/))).token['DH-012'] ?? '')}`,
  },
  {
    // S3: lần đi giao thứ 3 thất bại, ngân sách 36.000đ đã dùng hết → chờ quản lý quyết định
    file: 'demo-quanly.png', url: '/?tab=quanly', h: 900,
    build: async () => { await run(until('S3', /không duyệt/)); },
  },
];

try {
  for (const s of SHOTS) {
    const extra = await s.build(); // phần thêm vào URL (token liên kết), nếu có
    await shoot(s.file, s.url + (extra ?? ''), s.h);
  }
} finally {
  server.close();
}
