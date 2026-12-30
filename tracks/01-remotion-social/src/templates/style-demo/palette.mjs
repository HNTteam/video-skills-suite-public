// Màu nền và màu nhấn của phong cách được giữ nguyên. Kiểm tra từng mặt nền có chữ.
const channels = (hex) => {
  const code = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(hex)?.[1];
  if (!code) return null;
  const full = code.length === 3 ? code.replace(/./g, '$&$&') : code;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
};

export function soften(hex, amount) {
  const rgb = channels(hex);
  if (!rgb) return hex;
  return '#' + rgb.map((v) => Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0')).join('');
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function readableInk(background, preferred, minimum = 4.5) {
  const rgb = channels(background);
  if (!rgb) return preferred || '#1A1917';
  const l = luminance(rgb);
  const contrast = (c) => (Math.max(l, c) + 0.05) / (Math.min(l, c) + 0.05);
  for (const color of [preferred, '#1A1917', '#F4F1EA']) {
    const ink = channels(color);
    if (ink && contrast(luminance(ink)) >= minimum) return color;
  }
  return contrast(0) >= contrast(1) ? '#000000' : '#FFFFFF';
}
