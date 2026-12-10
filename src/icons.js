// Tiny procedural pixel-art icons (16x16), drawn once to data URLs.
const cache = {};
export function icon(kind, color = '#5de8f6') {
  const key = kind + color;
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas'); c.width = 16; c.height = 16; const g = c.getContext('2d');
  const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const frame = (bg, fg = '#120910') => { px(1, 1, fg, 14, 14); px(2, 2, bg, 12, 12); };
  const K = '#120910', W = '#f3ece8';
  switch (kind) {
    case 'rain': frame('#04140a'); for (let x = 3; x < 13; x += 2) { const h = 2 + ((x * 7) % 8); for (let y = 0; y < h; y++) px(x, 3 + y + (x % 3), y === h - 1 ? '#eafff1' : '#3cff8f'); } break;
    case 'rain2': frame(W); px(2, 2, '#c7bcc3', 12, 2); for (let x = 3; x < 13; x += 2) { const h = 2 + ((x * 5) % 7); for (let y = 0; y < h; y++) px(x, 5 + y, y === h - 1 ? '#0b3' : '#7dd8a0'); } break;
    case 'bar': frame('#1a1a22'); px(3, 4, '#aff84d', 8, 2); px(3, 7, '#5de8f6', 10, 2); px(3, 10, '#fb55b1', 5, 2); break;
    case 'goal': px(2, 2, K, 12, 12); px(3, 3, '#ffd166', 10, 10); px(5, 5, K, 6, 6); px(6, 6, '#ffd166', 4, 4); px(7, 7, '#e63946', 2, 2); break;
    case 'veyra': frame('#16112a'); px(3, 5, '#d97757', 5, 5); px(6, 4, '#7dd3fc', 5, 5); px(8, 7, '#b69cff', 5, 5); break;
    case 'atlas': frame('#ff9f6e'); px(4, 4, K, 3, 8); px(7, 4, K, 1, 1); px(9, 4, K, 3, 1); px(9, 7, K, 3, 1); px(9, 10, K, 3, 1); break;
    case 'd20': for (let y = 0; y < 12; y++) { const w = y < 6 ? 2 + y * 2 : 2 + (11 - y) * 2; px(8 - w / 2, 2 + y, y % 4 === 0 ? '#ff8ccf' : '#c0287f', w, 1); } px(7, 6, W, 2, 2); break;
    case 'sketch': px(2, 3, '#f4f1e8', 12, 11); for (let y = 5; y < 14; y += 2) px(3, y, '#c9d8f0', 10, 1); px(4, 6, '#1b2a4a', 6, 1); px(4, 6, '#1b2a4a', 1, 5); px(9, 6, '#1b2a4a', 1, 5); px(4, 11, '#1b2a4a', 6, 1); px(11, 2, '#f2b632', 2, 8); px(11, 10, K, 2, 1); break;
    case 'deck': px(4, 1, K, 8, 14); px(5, 2, '#0b0b12', 6, 12); px(6, 3, '#1d9bf0', 4, 2); px(6, 6, '#3a3a4a', 4, 2); px(6, 9, '#3a3a4a', 4, 2); break;
    case 'games': px(1, 5, K, 14, 8); px(2, 6, '#ffe066', 12, 6); px(4, 7, K, 1, 3); px(3, 8, K, 3, 1); px(11, 7, '#fb55b1', 2, 2); px(9, 9, '#5de8f6', 2, 2); break;
    case 'gym': px(2, 5, '#444', 2, 6); px(4, 4, '#2a2a2a', 2, 8); px(6, 7, '#aaa', 4, 2); px(10, 4, '#2a2a2a', 2, 8); px(12, 5, '#444', 2, 6); break;
    case 'fathom': frame('#0b2a44'); px(2, 2, '#14476b', 12, 4); px(5, 5, '#c9772f', 6, 6); px(6, 6, '#e8a640', 4, 4); px(7, 7, '#5de8f6', 2, 2); px(4, 11, '#c9772f', 8, 2); px(12, 4, '#cfefff'); px(11, 2, '#cfefff'); break;
    case 'fathom-ascii': frame('#0a0604'); px(4, 4, '#ff9a3c', 1, 4); px(11, 4, '#ff9a3c', 1, 4); px(6, 5, '#ffd27a', 4, 2); px(5, 9, '#ff9a3c', 6, 1); px(6, 11, '#c2551f', 1, 2); px(9, 11, '#c2551f', 1, 2); px(3, 13, '#5a2a10', 10, 1); break;
    case 'floppy': px(2, 2, '#3b3b46', 12, 12); px(4, 2, '#a7a7b0', 7, 4); px(8, 3, '#3b3b46', 2, 2); px(4, 8, '#e8e2d0', 8, 6); px(5, 10, '#888', 6, 1); break;
    case 'folder': px(2, 4, '#e0a63a', 5, 2); px(2, 5, '#f2c05a', 12, 9); px(2, 6, '#e0a63a', 12, 1); break;
    case 'text': px(3, 1, K, 10, 14); px(4, 2, W, 8, 12); for (let y = 4; y < 13; y += 2) px(5, y, '#9a8794', 6, 1); break;
    case 'trash': px(4, 2, K, 8, 1); px(3, 3, '#9a8794', 10, 2); px(4, 5, '#c8b8c2', 8, 9); for (let x = 5; x < 12; x += 2) px(x, 6, '#7a6a74', 1, 7); break;
    case 'dcmj': px(0, 0, '#170b15', 16, 16); px(2, 4, '#5de8f6', 8, 2); px(5, 7, '#fb55b1', 9, 2); px(3, 10, '#5de8f6', 6, 1); px(12, 3, '#aff84d'); px(3, 13, '#aff84d'); break;
    default: frame(color);
  }
  return (cache[key] = c.toDataURL());
}
