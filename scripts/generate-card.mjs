#!/usr/bin/env node
/**
 * Generate a crisp PNG title card from HTML/CSS using Satori + Resvg.
 * Cross-platform font auto-discovery (Windows, macOS, Linux, or local workspace/assets/fonts).
 * Usage:
 *   npm run assets:card -- --title "Tiêu đề" --subtitle "Mô tả ngắn" --out workspace/assets/cards/card.png
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const suiteRoot = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const title = getArg('--title', 'Video Title Card');
const subtitle = getArg('--subtitle', 'Generated cleanly with Satori');
const width = Number(getArg('--width', '1920'));
const height = Number(getArg('--height', '1080'));
const outPath = getArg('--out', path.join(suiteRoot, 'workspace/assets/cards/title-card.png'));

const localFontsDir = path.join(suiteRoot, 'workspace', 'assets', 'fonts');
const studioFontsDir = path.join(suiteRoot, 'studio-library', 'fonts');
const collectFonts = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => /\.(ttf|otf)$/i.test(f)).map((f) => path.join(dir, f))
    : [];
const localFonts = [...collectFonts(localFontsDir), ...collectFonts(studioFontsDir)];

const fontCandidates = [
  getArg('--font', ''),
  ...localFonts,
  // Windows
  'C:/Windows/Fonts/segoeuib.ttf',
  'C:/Windows/Fonts/arialbd.ttf',
  'C:/Windows/Fonts/arial.ttf',
  // macOS
  '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
  '/System/Library/Fonts/Supplemental/Arial.ttf',
  '/Library/Fonts/Arial Bold.ttf',
  // Linux
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
  '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
].filter(Boolean);

const fontFile = fontCandidates.find((p) => fs.existsSync(p));
if (!fontFile) {
  console.error('No TTF/OTF font found. Put a font in workspace/assets/fonts/ or pass --font <path/to/font.ttf>');
  process.exit(1);
}

const fontData = fs.readFileSync(fontFile);

const svg = await satori(
  {
    type: 'div',
    props: {
      style: {
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        color: '#f8fafc',
        padding: 96,
        textAlign: 'center',
        fontFamily: 'MainFont',
      },
      children: [
        {
          type: 'div',
          props: {
            style: { fontSize: 84, fontWeight: 700, color: '#f97316', lineHeight: 1.15 },
            children: title,
          },
        },
        {
          type: 'div',
          props: {
            style: { fontSize: 40, color: '#cbd5e1', marginTop: 28 },
            children: subtitle,
          },
        },
      ],
    },
  },
  {
    width,
    height,
    fonts: [{ name: 'MainFont', data: fontData, weight: 700, style: 'normal' }],
  },
);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
const png = new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
fs.writeFileSync(outPath, png);
console.log(`Generated title card: ${path.resolve(outPath)} (${width}x${height})`);
