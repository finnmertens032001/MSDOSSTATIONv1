import type { TestPatternId } from './types';

/** Compact 5x7 crisp bitmap font for authentic pixel-accurate text testing. */
const FONT_5X7: Record<string, readonly string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '/': ['00001', '00001', '00010', '00100', '01000', '10000', '10000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '>': ['10000', '01000', '00100', '00010', '00100', '01000', '10000'],
  '<': ['00001', '00010', '00100', '01000', '00100', '00010', '00001'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  '*': ['00000', '10101', '01110', '11111', '01110', '10101', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function drawBitmapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
  spacing = 1
): void {
  ctx.fillStyle = color;
  let cx = Math.round(x);
  const sy = Math.round(y);
  const upper = text.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    const glyph = FONT_5X7[ch] ?? FONT_5X7[' '];
    for (let r = 0; r < 7; r++) {
      const row = glyph[r];
      for (let c = 0; c < 5; c++) {
        if (row[c] === '1') {
          ctx.fillRect(cx + c * scale, sy + r * scale, scale, scale);
        }
      }
    }
    cx += (5 + spacing) * scale;
  }
}

function drawLowResPixelArtScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number
): void {
  // Deep obsidian night sky with subtle stepped Bayer-like retro horizon gradient
  ctx.fillStyle = '#020308';
  ctx.fillRect(0, 0, w, h);

  const horizonY = 148;
  // Subtle indigo atmospheric band near horizon on the right side (creates rich blue/cyan bezel response)
  for (let y = 52; y < horizonY; y++) {
    const t = (y - 52) / (horizonY - 52);
    const band = Math.floor(t * 7) / 7;
    const r = Math.round(4 + band * 10);
    const g = Math.round(6 + band * 24);
    const b = Math.round(14 + band * 52);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, w, 1);
  }

  // Right-side cyan/blue aurora & beacon glow strip near right edge
  const beaconPulse = 0.85 + 0.15 * Math.sin(time * 2.1);
  for (let y = 26; y < horizonY; y++) {
    for (let x = 196; x < w; x += 2) {
      const dx = (x - 278) / 76;
      const dy = (y - 68) / 68;
      const d2 = dx * dx + dy * dy;
      if (d2 < 1.3 && ((x + y) % 4 !== 0 || d2 < 0.55)) {
        const fall = Math.max(0, 1 - d2 / 1.3) * beaconPulse;
        const rr = Math.round(18 * fall);
        const gg = Math.round(165 * fall * fall);
        const bb = Math.round(255 * Math.sqrt(fall));
        ctx.fillStyle = `rgba(${rr},${gg},${bb},${(fall * 0.42).toFixed(2)})`;
        ctx.fillRect(x, y, 2, 1);
      }
    }
  }

  // Crisp 1px stars across upper sky
  const stars = [
    [18, 14, '#ffffff'],
    [42, 26, '#bfe3ff'],
    [74, 12, '#ffe6bf'],
    [98, 34, '#e6f4ff'],
    [124, 18, '#ffffff'],
    [146, 40, '#ffd4d4'],
    [168, 15, '#ffffff'],
    [192, 28, '#a8e6ff'],
    [214, 12, '#ffffff'],
    [238, 22, '#cfe9ff'],
    [298, 18, '#ffffff'],
    [308, 36, '#90d8ff'],
    [11, 52, '#ffdddd'],
    [60, 48, '#ffffff'],
    [138, 60, '#cfe5ff'],
    [182, 50, '#ffffff'],
    [224, 46, '#ffffff'],
    [112, 26, '#fff4cc'],
    [158, 27, '#e2f1ff'],
  ] as const;
  for (let i = 0; i < stars.length; i++) {
    const [sx, sy, sc] = stars[i];
    const twinkle = i % 3 === 0 ? 0.65 + 0.35 * Math.sin(time * 3.1 + i * 1.9) : 1;
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = sc;
    ctx.fillRect(sx, sy, 1, 1);
  }
  ctx.globalAlpha = 1;

  // Crescent / glowing pale ivory moon upper-center-right
  const mx = 166;
  const my = 46;
  for (let y = -13; y <= 13; y++) {
    for (let x = -13; x <= 13; x++) {
      if (x * x + y * y <= 156) {
        const edge = Math.sqrt(x * x + y * y) / 12.5;
        const c = edge > 0.85 ? '#d8e8ff' : '#fff8e8';
        ctx.fillStyle = c;
        ctx.fillRect(mx + x, my + y, 1, 1);
      }
    }
  }
  // Subtle crater pixels on moon
  ctx.fillStyle = '#e5dcc6';
  ctx.fillRect(mx - 4, my - 3, 4, 3);
  ctx.fillRect(mx + 3, my + 2, 3, 3);
  ctx.fillRect(mx - 2, my + 5, 3, 2);

  // Moving subtle blinking satellite / aircraft beacon for phosphor persistence testing
  const satX = Math.floor(((time * 36) % (w + 40)) - 20);
  const satY = 22 + Math.floor(Math.sin(time * 0.4) * 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(satX, satY, 2, 1);
  ctx.fillStyle = '#ff3b3b';
  if (Math.sin(time * 8) > 0) {
    ctx.fillRect(satX - 1, satY, 1, 1);
  }

  // Distant dark blue mountain ridge across harbor
  ctx.fillStyle = '#070b18';
  for (let x = 0; x < w; x++) {
    const ridge =
      horizonY -
      14 -
      Math.floor(
        Math.abs(Math.sin(x * 0.022 + 0.5)) * 18 +
          Math.abs(Math.cos(x * 0.055)) * 7
      );
    ctx.fillRect(x, ridge, 1, horizonY - ridge);
  }

  // Dark harbor water surface with crisp horizontal scan reflection bands
  ctx.fillStyle = '#03060f';
  ctx.fillRect(0, horizonY, w, h - horizonY);
  for (let y = horizonY; y < h; y += 2) {
    const depth = (y - horizonY) / (h - horizonY);
    const r = Math.round(5 + (1 - depth) * 10);
    const g = Math.round(12 + (1 - depth) * 18);
    const b = Math.round(28 + (1 - depth) * 34);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, w, 1);
  }

  // Moon reflection shimmering on water
  for (let y = horizonY + 1; y < h - 8; y += 2) {
    const spread = 6 + ((y - horizonY) / (h - horizonY)) * 22;
    const shift = Math.round(Math.sin(y * 0.5 + time * 3.4) * 3);
    const rx = mx + shift - Math.floor(spread * 0.5);
    ctx.fillStyle = y < horizonY + 24 ? '#fff3d4' : '#9cc8ff';
    ctx.fillRect(rx, y, Math.max(4, Math.floor(spread * 0.72)), 1);
    if (y % 4 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx - 3 - shift, y, 6, 1);
    }
  }

  // Left-side vintage brick arcade/harbor building silhouetted with bright CRIMSON NEON
  // This intentionally paints intense red light close to the left bezel edge!
  ctx.fillStyle = '#0b060a';
  ctx.fillRect(0, 62, 102, 118);
  ctx.fillStyle = '#18090e';
  ctx.fillRect(0, 62, 102, 4);
  ctx.fillStyle = '#260b12';
  ctx.fillRect(98, 62, 4, 118);

  // Subtle lit warm brick edge catching neon glow
  for (let y = 70; y < 176; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? '#240b11' : '#18070b';
    ctx.fillRect(2, y, 94, 1);
  }

  // Glowing vivid RED neon sign mounted along the left side (casts dramatic red bezel reflection)
  const neonFlicker = Math.sin(time * 23.0) > -0.88 ? 1.0 : 0.65;
  ctx.globalAlpha = neonFlicker;
  // Soft red bleed halo inside pixel art itself
  ctx.fillStyle = 'rgba(255, 22, 45, 0.28)';
  ctx.fillRect(2, 74, 92, 56);
  // Crisp neon frame
  ctx.fillStyle = '#ff1c33';
  ctx.fillRect(6, 78, 84, 2);
  ctx.fillRect(6, 122, 84, 2);
  ctx.fillRect(6, 78, 2, 46);
  ctx.fillRect(88, 78, 2, 46);
  // Bright white-pink inner filament core for authentic CRT halation
  ctx.fillStyle = '#ff98a4';
  ctx.fillRect(8, 79, 80, 1);
  ctx.fillRect(8, 122, 80, 1);
  drawBitmapText(ctx, 'ARCADE', 14, 88, '#ff2640', 2, 1);
  drawBitmapText(ctx, 'OPEN', 33, 106, '#ffe6e8', 1, 2);
  ctx.globalAlpha = 1;

  // Warm amber shop windows below neon
  const winColors = ['#ffaa22', '#ffcb52', '#ff8c1a'];
  for (let i = 0; i < 3; i++) {
    const wx = 12 + i * 28;
    ctx.fillStyle = '#120806';
    ctx.fillRect(wx - 2, 134, 22, 26);
    ctx.fillStyle = winColors[i];
    ctx.fillRect(wx, 136, 18, 22);
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(wx + 2, 138, 14, 5);
    ctx.fillStyle = '#1b0d09';
    ctx.fillRect(wx + 8, 136, 2, 22);
    ctx.fillRect(wx, 147, 18, 2);
  }

  // Intense red reflection streaks across left water surface
  for (let y = horizonY + 12; y < h - 4; y += 2) {
    const s = Math.sin(y * 0.7 + time * 4.0) * 5;
    ctx.fillStyle = y < horizonY + 42 ? '#ff243c' : '#9c1026';
    ctx.fillRect(8 + Math.round(s), y, 64 - Math.floor((y - horizonY) * 0.3), 1);
    if (y % 4 === 0) {
      ctx.fillStyle = '#ff9ea8';
      ctx.fillRect(16 + Math.round(s * 0.7), y, 24, 1);
    }
  }

  // Foreground timber pier & bollards center-left
  ctx.fillStyle = '#050406';
  ctx.fillRect(0, 174, 138, 8);
  ctx.fillStyle = '#1a1114';
  ctx.fillRect(0, 174, 138, 2);
  for (let px = 14; px < 134; px += 22) {
    ctx.fillStyle = '#040305';
    ctx.fillRect(px, 182, 6, 58);
    ctx.fillStyle = '#2d1218';
    ctx.fillRect(px, 182, 1, 30);
  }

  // Right-side stone breakwater & iconic tall LIGHTHOUSE emitting electric CYAN/BLUE beam!
  ctx.fillStyle = '#060912';
  ctx.fillRect(228, 144, 92, 40);
  ctx.fillStyle = '#0c182c';
  ctx.fillRect(228, 144, 92, 3);

  // Lighthouse tower
  const lx = 266;
  ctx.fillStyle = '#1a2738';
  ctx.fillRect(lx, 74, 24, 72);
  // Classic red/white stripes lit cleanly on left side
  ctx.fillStyle = '#e8eef5';
  ctx.fillRect(lx + 2, 74, 20, 14);
  ctx.fillStyle = '#d93848';
  ctx.fillRect(lx + 1, 88, 22, 14);
  ctx.fillStyle = '#e8eef5';
  ctx.fillRect(lx + 1, 102, 22, 14);
  ctx.fillStyle = '#d93848';
  ctx.fillRect(lx, 116, 24, 14);
  ctx.fillStyle = '#e8eef5';
  ctx.fillRect(lx, 130, 24, 14);
  // Shadow side on tower
  ctx.fillStyle = 'rgba(2, 10, 26, 0.45)';
  ctx.fillRect(lx, 74, 9, 72);

  // Lantern dome
  ctx.fillStyle = '#0b1826';
  ctx.fillRect(lx - 2, 70, 28, 4);
  ctx.fillRect(lx + 2, 54, 20, 16);
  ctx.fillStyle = '#12263f';
  ctx.fillRect(lx + 4, 48, 16, 6);
  ctx.fillRect(lx + 9, 43, 6, 5);

  // Sweeping electric cyan-blue lighthouse beam & incandescent core
  const beamSweep = Math.sin(time * 0.9) * 0.16;
  for (let x = 0; x < 140; x += 2) {
    const t = x / 140;
    const spread = 2 + t * 24;
    const by = Math.round(62 + (beamSweep - 0.08) * x);
    const alpha = Math.max(0, (1 - t) * 0.34);
    ctx.fillStyle = `rgba(90, 225, 255, ${alpha.toFixed(3)})`;
    ctx.fillRect(lx - x, Math.round(by - spread * 0.5), 2, Math.max(1, Math.round(spread)));
  }
  // Right-edge cyan spill beam (lights right bezel unmistakably blue/cyan)
  for (let x = lx + 20; x < w; x++) {
    const t = (x - (lx + 20)) / (w - (lx + 20));
    const spread = 12 + t * 28;
    const alpha = 0.55 - t * 0.12;
    ctx.fillStyle = `rgba(65, 210, 255, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, Math.round(62 - spread * 0.5), 1, Math.round(spread));
  }
  // Blazing white lantern filament core
  ctx.fillStyle = '#b8f7ff';
  ctx.fillRect(lx + 4, 56, 16, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(lx + 6, 58, 12, 8);

  // Cyan/blue reflections across right water surface
  for (let y = horizonY + 4; y < h - 4; y += 2) {
    const s = Math.sin(y * 0.65 - time * 3.1) * 5;
    ctx.fillStyle = y < horizonY + 44 ? '#22d6ff' : '#0f78d8';
    ctx.fillRect(236 + Math.round(s), y, 76, 1);
    if (y % 4 === 0) {
      ctx.fillStyle = '#b5f4ff';
      ctx.fillRect(262 - Math.round(s * 0.6), y, 28, 1);
    }
  }

  // Green phosphor retro terminal strip along bottom dark waterline (adds RGB triad balance)
  ctx.fillStyle = '#010305';
  ctx.fillRect(0, h - 22, w, 22);
  ctx.fillStyle = '#0f2418';
  ctx.fillRect(0, h - 22, w, 1);
  drawBitmapText(ctx, 'SIGNAL: 240P RGB', 12, h - 14, '#5dff8f', 1, 1);
  drawBitmapText(ctx, '4:3  60HZ', 248, h - 14, '#e6f6ff', 1, 1);
}

function drawColorBars(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const topH = Math.floor(h * 0.67);
  const midH = Math.floor(h * 0.08);
  const botH = h - topH - midH;

  // Top 75% SMPTE bars
  const topBars = [
    '#c0c0c0',
    '#c0c000',
    '#00c0c0',
    '#00c000',
    '#c000c0',
    '#c00000',
    '#0000c0',
  ];
  const barW = w / 7;
  topBars.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.floor(i * barW), 0, Math.ceil(barW), topH);
  });

  // Middle castellation bars
  const midBars = [
    '#0000c0',
    '#131313',
    '#c000c0',
    '#131313',
    '#00c0c0',
    '#131313',
    '#c0c0c0',
  ];
  midBars.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.floor(i * barW), topH, Math.ceil(barW), midH);
  });

  // Bottom PLUGE + super-white + near-black steps
  const by = topH + midH;
  ctx.fillStyle = '#00214c';
  ctx.fillRect(0, by, Math.floor(w * (1.25 / 7)), botH);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.floor(w * (1.25 / 7)), by, Math.floor(w * (1.25 / 7)), botH);
  ctx.fillStyle = '#32006a';
  ctx.fillRect(Math.floor(w * (2.5 / 7)), by, Math.floor(w * (1.25 / 7)), botH);
  ctx.fillStyle = '#0c0c0c';
  ctx.fillRect(Math.floor(w * (3.75 / 7)), by, Math.ceil(w * (3.25 / 7)), botH);

  // PLUGE black level bars (-4%, 0%, +4%)
  const plugeX = Math.floor(w * (5.0 / 7));
  const plugeW = Math.floor(w * (1.0 / 7) / 3);
  ctx.fillStyle = '#000000';
  ctx.fillRect(plugeX, by, plugeW, botH);
  ctx.fillStyle = '#0b0b0b';
  ctx.fillRect(plugeX + plugeW, by, plugeW, botH);
  ctx.fillStyle = '#1d1d1d';
  ctx.fillRect(plugeX + plugeW * 2, by, plugeW, botH);
}

function drawGeometryGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const cell = 32;
  ctx.fillStyle = '#d8d8d8';
  // Vertical lines
  for (let x = 0; x < w; x += cell) {
    ctx.fillRect(x, 0, 2, h);
  }
  ctx.fillRect(w - 2, 0, 2, h);

  // Horizontal lines
  for (let y = 0; y < h; y += cell) {
    ctx.fillRect(0, y, w, 2);
  }
  ctx.fillRect(0, h - 2, w, 2);

  // Center bright crosshairs
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.floor(w / 2) - 1, 0, 3, h);
  ctx.fillRect(0, Math.floor(h / 2) - 1, w, 3);

  // Corner convergence color dots
  const corners = [
    [24, 24],
    [w - 24, 24],
    [24, h - 24],
    [w - 24, h - 24],
  ];
  for (const [cx, cy] of corners) {
    ctx.strokeStyle = '#ff3333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx + 10, cy);
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();
  }

  // Primary concentric circle centered in true 4:3 (must read as a pure circle!)
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, h * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#38d6ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, h * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#ffcf38';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, h * 0.13, 0, Math.PI * 2);
  ctx.stroke();

  // Diagonals
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, h);
  ctx.moveTo(w, 0);
  ctx.lineTo(0, h);
  ctx.stroke();

  // Outer overscan safety frame
  ctx.strokeStyle = '#ff4040';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.strokeStyle = '#50ff70';
  ctx.strokeRect(24, 24, w - 48, h - 48);
}

function drawTextTest(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  // Subtle top rule
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(24, 22, w - 48, 2);

  drawBitmapText(ctx, 'CRT OPTICAL SHARPNESS AND HALATION TEST', 24, 34, '#ffffff', 2, 1);
  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(24, 54, w - 48, 1);

  const lines = [
    '0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    'SMALL WHITE TEXT ON PURE BLACK BACKGROUND',
    'CHECK BEAM SOFTNESS, HORIZONTAL BLEED, AND',
    'SUBTLE RED HALATION AROUND BRIGHT GLYPHS.',
    'THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG',
    'RESOLUTION: 320X240 / 640X480  ASPECT: 4:3',
    'BRIGHTNESS CONTRAST: [----------] 100%',
  ];
  let y = 74;
  for (const line of lines) {
    drawBitmapText(ctx, line, 24, y, '#f4f4f4', 2, 1);
    y += 22;
  }

  // Single-pixel (1x) micro-text row on 640x480 logical buffer
  y += 8;
  ctx.fillStyle = '#404040';
  ctx.fillRect(24, y - 6, w - 48, 1);
  drawBitmapText(
    ctx,
    'MICRO 1X BITMAP: 0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ  CHECK PHOSPHOR LEGIBILITY',
    24,
    y + 6,
    '#ffffff',
    1,
    1
  );
  drawBitmapText(
    ctx,
    'LOW-CONTRAST GRAY: THE PHOSPHOR MASK SHOULD REMAIN NATURAL WITHOUT MUDDY TEXT',
    24,
    y + 22,
    '#a4a4a4',
    1,
    1
  );
  drawBitmapText(
    ctx,
    'PURE RED TEXT:   SIGNAL CHROMA AND FRINGING CHECK 12345',
    24,
    y + 42,
    '#ff3333',
    1,
    1
  );
  drawBitmapText(
    ctx,
    'PURE GREEN TEXT: PHOSPHOR LUMINANCE BALANCE CHECK 12345',
    24,
    y + 56,
    '#33ff55',
    1,
    1
  );
  drawBitmapText(
    ctx,
    'PURE BLUE TEXT:  BEAM FOCUS AND CHROMATIC CHECK   12345',
    24,
    y + 70,
    '#4488ff',
    1,
    1
  );

  // High-contrast inverted white bar with crisp black text (tests blooming into dark strokes)
  const barY = h - 108;
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(24, barY, w - 48, 36);
  drawBitmapText(ctx, 'INVERTED CONTRAST: 0123456789 ABCDEF', 36, barY + 11, '#000000', 2, 1);

  // Bottom color accent swatches with text
  drawBitmapText(ctx, 'AMBER PHOSPHOR:  READY>_', 24, h - 52, '#ffae2b', 2, 1);
  drawBitmapText(ctx, 'P31 GREEN>_', 430, h - 52, '#42ff6e', 2, 1);

  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(24, h - 24, w - 48, 2);
}

function drawLinesTest(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  // Quadrant 1 (Top-Left): 1px alternating horizontal lines (scanline interaction)
  for (let y = 16; y < h / 2 - 8; y += 2) {
    ctx.fillStyle = y < h / 4 ? '#ffffff' : '#b8b8b8';
    ctx.fillRect(16, y, w / 2 - 24, 1);
  }

  // Quadrant 2 (Top-Right): 1px / 2px / 4px alternating vertical lines (phosphor mask interaction)
  const xStart = w / 2 + 8;
  for (let x = xStart; x < w - 16; x++) {
    const rel = x - xStart;
    if (rel < 96) {
      if (rel % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, 16, 1, h / 2 - 24);
      }
    } else if (rel < 192) {
      if (rel % 4 < 2) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, 16, 1, h / 2 - 24);
      }
    } else {
      if (rel % 8 < 4) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, 16, 1, h / 2 - 24);
      }
    }
  }

  // Quadrant 3 (Bottom-Left): Colored single-pixel H/V grids
  const by = h / 2 + 8;
  for (let y = by; y < h - 16; y += 4) {
    ctx.fillStyle = '#ff3030';
    ctx.fillRect(16, y, w / 2 - 24, 1);
    ctx.fillStyle = '#30ff40';
    ctx.fillRect(16, y + 2, w / 2 - 24, 1);
  }
  for (let x = 16; x < w / 2 - 8; x += 6) {
    ctx.fillStyle = '#3878ff';
    ctx.fillRect(x, by, 1, h / 2 - 24);
  }

  // Quadrant 4 (Bottom-Right): Converging resolution wedge + thin diagonal sweeps
  const wx = w / 2 + 8;
  const wy = h / 2 + 8;
  const ww = w / 2 - 24;
  const wh = h / 2 - 24;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    ctx.beginPath();
    ctx.moveTo(wx, wy + t * wh);
    ctx.lineTo(wx + ww, wy + wh * 0.5 + (t - 0.5) * wh * 0.28);
    ctx.stroke();
  }

  // Crisp frame dividers
  ctx.fillStyle = '#606060';
  ctx.fillRect(w / 2 - 1, 0, 2, h);
  ctx.fillRect(0, h / 2 - 1, w, 2);
}

function drawCheckerTest(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const halfW = w / 2;
  const halfH = h / 2;

  const drawBlock = (
    ox: number,
    oy: number,
    bw: number,
    bh: number,
    size: number,
    fg: string,
    bg: string
  ) => {
    for (let y = 0; y < bh; y += size) {
      for (let x = 0; x < bw; x += size) {
        const on = ((x / size) + (y / size)) % 2 === 0;
        ctx.fillStyle = on ? fg : bg;
        ctx.fillRect(ox + x, oy + y, Math.min(size, bw - x), Math.min(size, bh - y));
      }
    }
  };

  drawBlock(0, 0, halfW, halfH, 32, '#f0f0f0', '#050505');
  drawBlock(halfW, 0, halfW, halfH, 12, '#ffffff', '#000000');
  drawBlock(0, halfH, halfW, halfH, 4, '#ffffff', '#080808');
  drawBlock(halfW, halfH, halfW, halfH, 2, '#f4f4f4', '#000000');

  // Subtle divider cross
  ctx.fillStyle = '#ff2222';
  ctx.fillRect(halfW - 1, 0, 2, h);
  ctx.fillRect(0, halfH - 1, w, 2);

  // Small floating HV regulation test chip in center
  ctx.fillStyle = '#000000';
  ctx.fillRect(halfW - 60, halfH - 36, 120, 72);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(halfW - 52, halfH - 28, 104, 56);
  ctx.fillStyle = '#000000';
  ctx.fillRect(halfW - 36, halfH - 14, 72, 28);
}

function drawGrayscaleTest(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Smooth continuous ramp top half
  for (let x = 0; x < w; x++) {
    const v = Math.round((x / (w - 1)) * 255);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, Math.floor(h * 0.42));
  }

  // 16-step discrete gamma ramp middle
  const steps = 16;
  const sw = w / steps;
  for (let i = 0; i < steps; i++) {
    const v = Math.round((i / (steps - 1)) * 255);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.floor(i * sw), Math.floor(h * 0.42), Math.ceil(sw), Math.floor(h * 0.28));
  }

  // Reverse RGB channel ramps bottom 30%
  const by = Math.floor(h * 0.7);
  const bh = Math.floor((h - by) / 3);
  for (let x = 0; x < w; x++) {
    const v = Math.round((x / (w - 1)) * 255);
    ctx.fillStyle = `rgb(${v},0,0)`;
    ctx.fillRect(x, by, 1, bh);
    ctx.fillStyle = `rgb(0,${v},0)`;
    ctx.fillRect(x, by + bh, 1, bh);
    ctx.fillStyle = `rgb(0,0,${v})`;
    ctx.fillRect(x, by + bh * 2, 1, h - (by + bh * 2));
  }
}

export class TestPatternRenderer {
  public readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly lowCanvas: HTMLCanvasElement;
  private readonly lowCtx: CanvasRenderingContext2D;

  constructor(width = 640, height = 480) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D context for test pattern generator');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;

    this.lowCanvas = document.createElement('canvas');
    this.lowCanvas.width = 320;
    this.lowCanvas.height = 240;
    const lowCtx = this.lowCanvas.getContext('2d');
    if (!lowCtx) {
      throw new Error('Could not acquire low-res 2D context');
    }
    lowCtx.imageSmoothingEnabled = false;
    this.lowCtx = lowCtx;
  }

  public render(pattern: TestPatternId, timeSeconds = 0): HTMLCanvasElement {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    switch (pattern) {
      case 'pixelart':
        drawLowResPixelArtScene(this.lowCtx, 320, 240, timeSeconds);
        ctx.drawImage(this.lowCanvas, 0, 0, w, h);
        break;
      case 'smpte':
        drawColorBars(ctx, w, h);
        break;
      case 'geometry':
        drawGeometryGrid(ctx, w, h);
        break;
      case 'text':
        drawTextTest(ctx, w, h);
        break;
      case 'lines':
        drawLinesTest(ctx, w, h);
        break;
      case 'checker':
        drawCheckerTest(ctx, w, h);
        break;
      case 'grayscale':
        drawGrayscaleTest(ctx, w, h);
        break;
      case 'white':
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        break;
      case 'red':
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, 0, w, h);
        break;
      case 'green':
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(0, 0, w, h);
        break;
      case 'blue':
        ctx.fillStyle = '#0000ff';
        ctx.fillRect(0, 0, w, h);
        break;
      case 'black':
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, h);
        break;
    }

    return this.canvas;
  }
}
