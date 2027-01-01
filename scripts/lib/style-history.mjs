/** Lịch sử phong cách đã giao: studio-library/learned/style-history.json. Ghi lúc deliver, không đổi dự án. */
import fs from 'node:fs';
import path from 'node:path';
import { classify } from './feedback-kinds.mjs';
import { historyFile, loadCatalog, loadHistory, projectsBase, styleOfProject } from './style-catalog.mjs';

const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return null; } };
export function historyItem(dir, state, catalog = loadCatalog()) {
  const qc = read(path.join(dir, '06-master-qa', 'qc-report.json'));
  const w = qc?.video?.width; const h = qc?.video?.height;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const kinds = {};
  for (const f of state.feedbackLog || []) for (const n of [].concat(f.notes || [])) for (const c of classify(typeof n === 'string' ? n : n?.text || n?.note || '')) kinds[c.id] = (kinds[c.id] || 0) + 1;
  return {
    project: state.projectName, style: styleOfProject(catalog, state)?.id || null, styleId: state.styleId || null, track: state.track,
    ratio: w && h ? `${w / gcd(w, h)}:${h / gcd(w, h)}` : null, demos: state.demoVersion || 0, feedback: kinds,
    durationSec: qc?.durationSec ?? null, approved: Boolean(state.approved), deliveredAt: state.stages?.deliver?.updatedAt || null,
  };
}
function save(items) {
  fs.mkdirSync(path.dirname(historyFile), { recursive: true });
  fs.writeFileSync(historyFile, JSON.stringify({ schemaVersion: 1, items: items.sort((a, b) => String(a.deliveredAt).localeCompare(String(b.deliveredAt))) }, null, 2) + '\n', 'utf8');
}
export function recordDelivery(dir, state) {
  const item = historyItem(dir, state);
  save([...loadHistory().filter((x) => x.project !== item.project), item]);
  return item;
}
export function rebuildHistory() {
  const catalog = loadCatalog();
  const found = [];
  for (const n of fs.readdirSync(projectsBase)) {
    const dir = path.join(projectsBase, n);
    const s = read(path.join(dir, 'pipeline.state.json'));
    if (s?.stages?.deliver?.status === 'DONE') found.push(historyItem(dir, s, catalog));
  }
  const names = new Set(found.map((x) => x.project));
  save([...loadHistory().filter((x) => !names.has(x.project)), ...found]);
  return found.length;
}
