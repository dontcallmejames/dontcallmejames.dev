// Shared pixel grid + palette for the intro (loader and tunnel), so both draw
// on exactly the same grid and their centres land on the same pixel.

// The site palette, extended with darker steps so the dithering has somewhere to go.
export const PALETTE = [
  '#07040a', '#160a1f', '#2e1240', '#5a1f6e', // night → violet
  '#9b2f72', '#fb55b1',                       // magenta
  '#163f4a', '#2f8fa0', '#5de8f6',            // teal → cyan
  '#2f8a4e', '#aff84d',                       // green → lime
  '#ffc86b', '#f3ece8',                       // gold, ink
];
export const PALETTE_RGB = PALETTE.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));

// size of one "pixel" in CSS px: one screen pixel on a desktop (about 900 rows), never finer than 1px
export const ROWS = 900;
export function pixelGrid(rows = ROWS) {
  const px = Math.max(1, Math.round(Math.min(innerHeight, innerWidth * 1.2) / rows));
  const w = Math.ceil(innerWidth / px), h = Math.ceil(innerHeight / px);
  return { px, w, h };
}

// size a canvas to the grid and scale it up with hard edges. The canvas is laid
// out at w*px × h*px (a hair past the viewport at most), so every pixel is the
// same size and the grid centre is the same for every canvas that uses this.
export function fitCanvas(canvas, g = pixelGrid()) {
  canvas.width = g.w; canvas.height = g.h;
  Object.assign(canvas.style, { width: g.w * g.px + 'px', height: g.h * g.px + 'px', imageRendering: 'pixelated' });
  return g;
}

export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
