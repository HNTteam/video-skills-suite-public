const qs = new URLSearchParams(location.search);
export const TOKEN = qs.get('t') || '';
export const initialProject = qs.get('project') || '';

async function call(method, url, body, raw = false) {
  const r = await fetch(url, {
    method,
    headers: { 'x-token': TOKEN, 'x-ui': 'xuong-dung', ...(body && !raw ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? (raw ? body : JSON.stringify(body)) : undefined,
  });
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : null;
  if (!r.ok && r.status !== 409 && r.status !== 422) throw Object.assign(new Error(data?.error || `HTTP ${r.status}`), { code: data?.code, status: r.status });
  return { status: r.status, ...(data || {}) };
}
const q = (project) => `project=${encodeURIComponent(project)}`;

export const api = {
  projects: () => call('GET', '/api/projects'),
  timeline: (p) => call('GET', `/api/timeline?${q(p)}`),
  save: (p, timeline, baseRevision) => call('PUT', `/api/timeline?${q(p)}`, { timeline, baseRevision }),
  draft: (p, timeline) => call('POST', `/api/draft?${q(p)}`, { timeline }),
  history: (p) => call('GET', `/api/history?${q(p)}`),
  historyFile: (p, file) => call('GET', `/api/history?${q(p)}&file=${encodeURIComponent(file)}`),
  upload: (p, file) => call('POST', `/api/upload?${q(p)}&name=${encodeURIComponent(file.name)}`, file, true),
  library: () => call('GET', '/api/library'),
  libraryAdd: (p, kind, name) => call('POST', `/api/library/add?${q(p)}`, { kind, name }),
  importProject: (p, rerender) => call('POST', `/api/import?${q(p)}`, { rerender }),
  patchEngine: (p) => call('POST', `/api/patch-engine?${q(p)}`),
  quickExport: (p, range) => call('POST', `/api/export?${q(p)}`, { range }),
  finalize: (p) => call('POST', `/api/finalize?${q(p)}`, { confirm: 'xuat-hoan-thien' }),
  cancel: (id) => call('POST', `/api/jobs/${id}/cancel`),
  reveal: (file) => call('POST', '/api/reveal', { file }),
};
export const thumbUrl = (p, assetId) => `/api/asset-file?${q(p)}&asset=${encodeURIComponent(assetId)}&what=thumbs&t=${TOKEN}`;
export const waveUrl = (p, assetId) => `/api/asset-file?${q(p)}&asset=${encodeURIComponent(assetId)}&what=wave&t=${TOKEN}`;
export const coverUrl = (p) => `/api/cover?${q(p)}&t=${TOKEN}`;
export const events = () => new EventSource(`/api/events?t=${TOKEN}`);
