// Which Chromium to launch: Playwright's own build if it is there, else CHROME_PATH, else any Chromium already on the machine
// (cloud workspaces often ship one that doesn't match the installed Playwright version).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const has = (p) => { try { return !!p && fs.existsSync(p); } catch { return false; } };
export function chromePath(chromium) {
  if (has(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  try { const own = chromium.executablePath(); if (has(own)) return own; } catch {}
  const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH, '/opt/pw-browsers', path.join(os.homedir(), '.cache/ms-playwright'), path.join(os.homedir(), 'Library/Caches/ms-playwright'), process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright')].filter(has);
  for (const r of roots) for (const d of fs.readdirSync(r).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse())
    for (const e of ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-win64/chrome.exe', 'chrome-win/chrome.exe']) if (has(path.join(r, d, e))) return path.join(r, d, e);
  return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(has);
}
