const FONT = "'JetBrains Mono', 'Cascadia Code', Consolas, monospace";
const MONO = FONT;

export function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function wrapText(value, maxCharacters) {
  const words = String(value).trim().split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > maxCharacters && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function text(x, y, value, options = {}) {
  const {
    size = 18,
    weight = 600,
    fill = 'currentColor',
    anchor = 'start',
    family = FONT,
    letterSpacing = 0,
    opacity = 1,
    className = '',
  } = options;
  const classAttribute = className ? ` class="${className}"` : '';
  return `<text${classAttribute} x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${letterSpacing}" opacity="${opacity}">${escapeXml(value)}</text>`;
}

export function multiline(x, y, lines, options = {}) {
  const { lineHeight = 28, ...textOptions } = options;
  return lines.map((line, index) => text(x, y + index * lineHeight, line, textOptions)).join('\n');
}

export function roundedRect(x, y, width, height, options = {}) {
  const {
    radius = 18,
    fill = 'none',
    stroke = 'none',
    strokeWidth = 1,
    opacity = 1,
    className = '',
  } = options;
  const classAttribute = className ? ` class="${className}"` : '';
  return `<rect${classAttribute} x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" opacity="${opacity}"/>`;
}

export function chip(x, y, label, palette, options = {}) {
  const { width = Math.max(86, label.length * 8 + 28), accent = palette.cyan } = options;
  return [
    roundedRect(x, y, width, 34, { radius: 8, fill: palette.surfaceAlt, stroke: palette.border }),
    `<rect x="${x + 12}" y="${y + 13}" width="8" height="8" rx="1.5" fill="${accent}"/>`,
    text(x + 29, y + 22, label, { size: 13, fill: palette.text }),
  ].join('\n');
}

export function card(x, y, width, height, palette, options = {}) {
  const { accent = palette.primary, radius = 18 } = options;
  return [
    roundedRect(x, y, width, height, { radius, fill: palette.surfaceAlt, stroke: palette.border, strokeWidth: 1.2 }),
    `<rect x="${x}" y="${y}" width="5" height="${height}" rx="2.5" fill="${accent}"/>`,
  ].join('\n');
}

export function pixelMatrix(x, y, matrix, palette, options = {}) {
  const { size = 9, gap = 2, colors = {} } = options;
  const map = {
    '1': palette.cyan,
    '2': palette.green,
    '3': palette.primary,
    '4': palette.muted,
    ...colors,
  };
  const shapes = [];
  matrix.forEach((row, rowIndex) => {
    [...row].forEach((cell, columnIndex) => {
      if (cell === '0' || cell === ' ') return;
      shapes.push(`<rect x="${x + columnIndex * (size + gap)}" y="${y + rowIndex * (size + gap)}" width="${size}" height="${size}" rx="${Math.max(1, size * 0.16)}" fill="${map[cell] || palette.cyan}"/>`);
    });
  });
  return shapes.join('\n');
}

export function sectionHeading(label, command, palette, options = {}) {
  const { width = 1280 } = options;
  return [
    pixelMatrix(38, 36, ['1110', '1010', '1112', '0012'], palette, { size: 6, gap: 1 }),
    text(82, 61, label, { size: 27, fill: palette.text, className: 'rise' }),
    command ? text(width - 38, 59, command, { size: 16, fill: palette.muted, anchor: 'end' }) : '',
  ].join('\n');
}

export function svgDocument({ width, height, palette, title, description, body, phase = '0s' }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc" style="--phase:${phase}">
  <title id="title">${escapeXml(title)}</title>
  <desc id="desc">${escapeXml(description)}</desc>
  <style>
    text{font-variant-ligatures:none}
    @media (prefers-reduced-motion:no-preference){
      .rise{transform-box:fill-box;transform-origin:center;animation:rise 9s ease-out calc(var(--delay,0s) - var(--phase)) infinite both}
      .pulse{transform-box:fill-box;transform-origin:center;animation:pulse 4.5s ease-in-out calc(var(--delay,0s) - var(--phase)) infinite both}
      .draw{stroke-dasharray:420;stroke-dashoffset:420;animation:draw 9s ease-out calc(var(--delay,0s) - var(--phase)) infinite both}
    }
    @keyframes rise{0%,88%,100%{opacity:.25;transform:translateY(5px)}5%,82%{opacity:1;transform:none}}
    @keyframes pulse{0%,100%{opacity:.65;transform:scale(.94)}50%{opacity:1;transform:scale(1)}}
    @keyframes draw{0%,88%,100%{stroke-dashoffset:420}12%,82%{stroke-dashoffset:0}}
    @media (prefers-reduced-motion:reduce){*{animation:none!important}}
  </style>
  <defs>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${palette.primary}"/>
      <stop offset="55%" stop-color="${palette.cyan}"/>
      <stop offset="100%" stop-color="${palette.green}"/>
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="22" fill="${palette.surface}" stroke="${palette.border}" stroke-width="2"/>
  ${body}
</svg>
`;
}

export { FONT, MONO };
