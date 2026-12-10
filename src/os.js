// Act 3 — DCMJ OS 26: a small retro desktop where every icon is a project.
import { PROJECTS, byId } from './projects.js';
import { sound } from './sound.js';
import { icon } from './icons.js';
import { createRainCanvas, LOOKS } from './rain.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// only ever link out to http(s)
const safeUrl = (h) => (/^https?:\/\//.test(h) ? esc(h) : '#');

export function createOS(root, { onShutdown, phone = false }) {
  root.innerHTML = `
    <div class="menubar">
      <button class="logo" data-menu="dcmj"><img src="${icon('dcmj')}" alt="">DCMJ</button>
      <button data-menu="file">File</button><button data-menu="view">View</button><button data-menu="special">Special</button>
      <div class="spacer"></div>
      <div class="tray" title="CodexBar: usage this week"><i style="--v:.72;--c:#aff84d"></i><i style="--v:.45;--c:#5de8f6"></i><i style="--v:.88;--c:#fb55b1"></i></div>
      <span class="clock"></span>
    </div>
    <div class="dropdown" hidden></div>
    <div class="desktop">
      <div class="icons"></div>
      <div class="wallmark">dontcallmejames</div>
    </div>`;
  const desktop = root.querySelector('.desktop');
  const iconsEl = root.querySelector('.icons');
  const dropdown = root.querySelector('.dropdown');
  const clock = root.querySelector('.clock');
  const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  tick(); setInterval(tick, 15000);

  // ---------- icons
  const items = [
    { id: '__about', label: 'About James.txt', ic: icon('text') },
    { id: '__rain', label: 'Digital Rain.exe', ic: icon('rain') },
    ...PROJECTS.filter((p) => p.featured).map((p) => ({ id: p.id, label: p.file, ic: icon(p.icon, p.color) })),
    { id: '__folder', label: 'More Projects', ic: icon('folder') },
    { id: '__trash', label: 'Trash', ic: icon('trash') },
  ];
  for (const it of items) {
    const b = document.createElement('button'); b.className = 'dicon'; b.dataset.id = it.id;
    b.innerHTML = `<img src="${it.ic}" alt=""><span>${esc(it.label)}</span>`;
    b.addEventListener('dblclick', () => open(it.id));
    b.addEventListener('click', (e) => { sound.click(); iconsEl.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); if (phone || e.detail === 0 || matchMedia('(pointer:coarse)').matches) open(it.id); });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(it.id); });
    iconsEl.appendChild(b);
  }

  // ---------- window manager
  let z = 10; const wins = new Map(); let cascade = 0;
  function makeWin(id, title, html, { w = 560, h = null, cls = '' } = {}) {
    if (wins.has(id)) { focus(wins.get(id)); return wins.get(id); }
    if (id === '__nope') sound.nope(); else sound.open();
    const el = document.createElement('section'); el.className = 'win ' + cls; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    const vw = desktop.clientWidth, vh = desktop.clientHeight;
    const width = Math.min(w, vw - 24);
    const x = Math.max(12, Math.min(vw - width - 12, 150 + (cascade % 6) * 34 + (vw - 1100) / 2));
    const y = Math.max(12, Math.min(vh - 200, 40 + (cascade % 6) * 30)); cascade++;
    el.style.cssText = `left:${x}px;top:${y}px;width:${width}px;max-height:${vh - y - 12}px;${h ? `height:${Math.min(h, vh - y - 12)}px;` : ''}`;
    el.innerHTML = `<header><button class="close" aria-label="Close"></button><h2>${esc(title)}</h2><button class="zoom" aria-label="Maximize"></button></header><div class="content">${html}</div>`;
    desktop.appendChild(el); wins.set(id, el); focus(el);
    el.addEventListener('pointerdown', () => focus(el));
    el.querySelector('.close').onclick = () => close(id);
    el.querySelector('.zoom').onclick = () => el.classList.toggle('max');
    // drag
    const hd = el.querySelector('header');
    hd.addEventListener('pointerdown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      const sx = e.clientX - el.offsetLeft, sy = e.clientY - el.offsetTop; hd.setPointerCapture(e.pointerId);
      const mv = (ev) => { el.style.left = Math.max(-width + 80, Math.min(vw - 80, ev.clientX - sx)) + 'px'; el.style.top = Math.max(0, Math.min(desktop.clientHeight - 30, ev.clientY - sy)) + 'px'; };
      const up = () => { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); };
      hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up);
    });
    requestAnimationFrame(() => el.classList.add('in'));
    return el;
  }
  function focus(el) { el.style.zIndex = ++z; desktop.querySelectorAll('.win.active').forEach((w) => w.classList.remove('active')); el.classList.add('active'); }
  function close(id, quiet) { const el = wins.get(id); if (!el) return; if (!quiet) sound.close(); el.classList.remove('in'); el.classList.add('out'); wins.delete(id); setTimeout(() => el.remove(), 180); }

  // ---------- content
  function projectHTML(p) {
    const facts = (p.facts || []).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    const links = (p.links || []).map(([l, h], i) => `<a class="btn ${i === 0 ? 'primary' : ''}" href="${safeUrl(h)}" target="_blank" rel="noopener noreferrer">${esc(l)} ↗<span class="sr"> (opens in a new tab)</span></a>`).join('');
    const shots = (p.shots || []).map((s) => `<img src="${esc(s)}" alt="${esc(p.title)} screenshot" loading="lazy">`).join('');
    const live = p.live === 'rain' ? `<div class="live"><canvas class="raincv"></canvas><div class="looks">${Object.keys(LOOKS).map((k, i) => `<button class="${i === 0 ? 'on' : ''}" data-look="${esc(k)}">${esc(k)}</button>`).join('')}<span>live shader · move & click</span></div></div>` : '';
    const tr = p.transcript ? `<div class="term">${p.transcript.map(([who, txt]) => `<p class="${esc(who)}"><b>${who === 'you' ? '&gt;' : 'coach'}</b> ${esc(txt)}</p>`).join('')}</div>` : '';
    return `<div class="proj" style="--pc:${esc(p.color)}">
      <div class="phead"><img src="${icon(p.icon, p.color)}" alt=""><div><h3>${esc(p.title)}</h3><p class="status">${esc(p.status)}${p.private ? ' · <em>private — preview only</em>' : ''}</p></div></div>
      ${live}${tr}
      <p class="sum">${esc(p.summary)}</p>
      ${facts ? `<dl>${facts}</dl>` : ''}
      ${shots ? `<div class="shots">${shots}</div>` : ''}
      ${links ? `<div class="links">${links}</div>` : ''}
    </div>`;
  }
  function wireLive(el) {
    const cv = el.querySelector('.raincv'); if (!cv) return;
    const r = createRainCanvas(cv);
    el.querySelectorAll('.looks button').forEach((b) => b.onclick = () => { el.querySelectorAll('.looks button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); r && r.setLook(b.dataset.look); });
  }

  function open(id) {
    if (id === '__about') {
      return makeWin(id, 'About James.txt', `<div class="txt">
        <p><b>Hi, I'm James.</b> I build things. I tinker with things. I wrangle a council of AI agents (Claude, Codex, Hermes) to help me with that.</p>
        <p class="dim">Everything on this desktop is something I made. ${phone ? 'Tap' : 'Double-click'} around.</p>
        <p><a href="https://github.com/dontcallmejames" target="_blank" rel="noopener">github.com/dontcallmejames ↗</a> · <a href="https://x.com/dontcallmejames" target="_blank" rel="noopener">@dontcallmejames ↗</a></p></div>`, { w: 460 });
    }
    if (id === '__rain') {
      const el = makeWin(id, 'Digital Rain.exe', `<div class="live big"><canvas class="raincv"></canvas><div class="looks">${Object.keys(LOOKS).map((k, i) => `<button class="${i === 0 ? 'on' : ''}" data-look="${esc(k)}">${esc(k)}</button>`).join('')}<span>the real shader from Hermes Animated Themes · move & click</span></div></div>`, { w: 720, cls: 'dark' });
      wireLive(el); return el;
    }
    if (id === '__folder') {
      const rest = PROJECTS.filter((p) => !p.featured);
      return makeWin(id, 'More Projects', `<div class="folder">${rest.map((p) => `<button class="dicon" data-open="${esc(p.id)}"><img src="${icon(p.icon, p.color)}" alt=""><span>${esc(p.file)}</span></button>`).join('')}</div>`, { w: 520 })
        .querySelectorAll('[data-open]').forEach((b) => { b.ondblclick = () => open(b.dataset.open); b.onclick = (e) => { if (phone || matchMedia('(pointer:coarse)').matches || e.detail === 0) open(b.dataset.open); }; });
    }
    if (id === '__trash') {
      return makeWin(id, 'Trash', `<div class="folder"><div class="dicon"><img src="${icon('text')}" alt=""><span>old_site_v1.astro</span></div></div><p class="trashnote">1 item · “too polite.” Emptied on schedule, never.</p>`, { w: 380 });
    }
    const p = byId[id]; if (!p) return;
    const el = makeWin(id, p.title, projectHTML(p), { w: p.live ? 640 : 560 });
    wireLive(el); return el;
  }

  // ---------- menus
  const MENUS = {
    dcmj: [['About DCMJ OS', () => makeWin('__os', 'About DCMJ OS', `<div class="txt center"><img class="big" src="${icon('dcmj')}" alt=""><p><b>DCMJ OS 26</b></p><p class="dim">Built with three.js, one borrowed shader and too much coffee.<br>Memory: plenty. Dignity: some.</p></div>`, { w: 340 })], ['—'], ['Shut Down…', () => onShutdown()]],
    file: [['Open About James.txt', () => open('__about')], ['Open More Projects', () => open('__folder')], ['—'], ['Close All Windows', () => [...wins.keys()].forEach(close)]],
    view: [['Digital Rain.exe', () => open('__rain')], ['Plain list', () => document.getElementById('listbtn').click()], ['—'], ['Sound On/Off', () => sound.toggle()]],
    special: [['Empty Trash', () => makeWin('__nope', 'Nope', `<div class="txt center"><p>The trash cannot be emptied.<br><span class="dim">It's a reminder.</span></p></div>`, { w: 300 })], ...(phone ? [] : [['Back to the desk', () => onShutdown()]])],
  };
  root.querySelectorAll('[data-menu]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation(); sound.click();
    const m = MENUS[b.dataset.menu]; if (!dropdown.hidden && dropdown.dataset.for === b.dataset.menu) { dropdown.hidden = true; return; }
    dropdown.innerHTML = m.map(([l], i) => l === '—' ? '<hr>' : `<button data-i="${i}">${esc(l)}</button>`).join('');
    dropdown.style.left = b.offsetLeft + 'px'; dropdown.hidden = false; dropdown.dataset.for = b.dataset.menu;
    dropdown.querySelectorAll('button').forEach((x) => x.onclick = () => { dropdown.hidden = true; m[+x.dataset.i][1](); });
    if (e.detail === 0) dropdown.querySelector('button').focus(); // opened from the keyboard
  }));
  addEventListener('click', () => { dropdown.hidden = true; });

  // ---------- keyboard: arrows walk an open menu, Escape closes the menu, then the top window
  root.addEventListener('keydown', (e) => {
    if (!dropdown.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const items = [...dropdown.querySelectorAll('button')], i = items.indexOf(document.activeElement);
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); e.preventDefault(); return;
    }
    if (e.key !== 'Escape' || e.shiftKey) return;
    if (!dropdown.hidden) { dropdown.hidden = true; root.querySelector(`[data-menu="${dropdown.dataset.for}"]`).focus(); e.preventDefault(); return; }
    const top = [...wins.entries()].sort((a, b) => +b[1].style.zIndex - +a[1].style.zIndex)[0];
    if (top) { close(top[0]); (iconsEl.querySelector(`[data-id="${top[0]}"]`) || iconsEl.querySelector('.dicon')).focus(); e.preventDefault(); }
  });

  return {
    open,
    boot(firstId) { setTimeout(() => { open('__about'); if (firstId) setTimeout(() => open(firstId), 250); iconsEl.querySelector('.dicon').focus({ preventScroll: true }); }, 150); },
    closeAll() { [...wins.keys()].forEach((id) => close(id, true)); },
  };
}

export function renderList(el) {
  el.innerHTML = `<div class="plain"><header><h1>dontcallmejames</h1><p>Agent wrangler · Tool maker · Game tinkerer</p><button id="closelist">back to the fun version</button></header>
  <ol>${PROJECTS.map((p) => `<li><h2>${esc(p.title)} <small>${esc(p.status)}</small></h2><p>${esc(p.summary)}</p>${(p.links || []).map(([l, h]) => `<a href="${safeUrl(h)}" target="_blank" rel="noopener noreferrer">${esc(l)} ↗<span class="sr"> (opens in a new tab)</span></a>`).join(' ')}</li>`).join('')}</ol>
  <footer><a href="https://github.com/dontcallmejames" target="_blank" rel="noopener noreferrer">GitHub</a> · <a href="https://x.com/dontcallmejames" target="_blank" rel="noopener noreferrer">X</a></footer></div>`;
}
