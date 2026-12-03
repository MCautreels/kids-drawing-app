(() => {
  const SIZE = 1024;
  const BRUSH = [9, 22, 48];
  const COLORS = [
    '#ff3b30', '#ff8a00', '#ffd60a', '#fff3a0', '#a8e05f', '#34c759', '#1b8a3a', '#00bfa5', '#5ac8fa',
    '#1e88e5', '#1a3e9a', '#b388ff', '#8e24aa', '#ff9ecb', '#ff2d92', '#ffdbac', '#f1c27d', '#c68642',
    '#8d5524', '#5d4037', '#d4af37', '#bdbdbd', '#616161', '#000000', '#ffffff', 'rainbow',
  ];

  const $ = (s) => document.querySelector(s);
  const colorCv = $('#colorCanvas');
  const lineCv = $('#lineCanvas');
  colorCv.width = colorCv.height = lineCv.width = lineCv.height = SIZE;
  const cctx = colorCv.getContext('2d', { willReadFrequently: true });
  const lctx = lineCv.getContext('2d');

  // Hulpcanvassen voor "binnen de lijntjes" penseel
  const regionCv = document.createElement('canvas');
  const segCv = document.createElement('canvas');
  regionCv.width = regionCv.height = segCv.width = segCv.height = SIZE;
  const rctx = regionCv.getContext('2d');
  const sctx = segCv.getContext('2d');

  let barrier = new Uint8Array(SIZE * SIZE); // 1 = lijn
  const state = {
    tool: 'fill',
    color: COLORS[0],
    size: 1,
    inside: true,
    work: null, // {id, kind:'lib'|'gen'|'up', title, gen, seed}
    sound: localStorage.getItem('kp-sound') !== 'off',
  };
  let undoStack = [];
  let undoBytes = 0;
  let works = [];
  let objectUrls = [];
  let genSeeds = {};

  // ---------- Geluid ----------
  let actx;
  function blip(kind) {
    if (!state.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'sine';
      if (kind === 'fill') {
        o.frequency.setValueAtTime(320, t);
        o.frequency.exponentialRampToValueAtTime(880, t + 0.12);
      } else if (kind === 'undo') {
        o.frequency.setValueAtTime(600, t);
        o.frequency.exponentialRampToValueAtTime(250, t + 0.12);
      } else {
        o.frequency.setValueAtTime(kind === 'pick' ? 660 : 520, t);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(actx.destination);
      o.start(t);
      o.stop(t + 0.22);
    } catch (e) { /* geen geluid, geen probleem */ }
  }

  // ---------- Hulpjes ----------
  const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }
  const randSeed = () => (Math.random() * 2 ** 31) | 0;
  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hsl(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const fn = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [Math.round(fn(0) * 255), Math.round(fn(8) * 255), Math.round(fn(4) * 255)];
  }
  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  }
  function busy(on) { $('#busy').hidden = !on; }
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => (t.hidden = true), 2200);
  }
  function confirmKid(icon, text) {
    return new Promise((resolve) => {
      $('#modalIcon').textContent = icon;
      $('#modalText').textContent = text;
      $('#modal').hidden = false;
      const done = (v) => {
        $('#modal').hidden = true;
        $('#modalYes').onclick = $('#modalNo').onclick = null;
        resolve(v);
      };
      $('#modalYes').onclick = () => done(true);
      $('#modalNo').onclick = () => done(false);
    });
  }

  function svgFor(work) {
    if (work.kind === 'lib') return Drawings.lib.find((d) => d.id === work.ref)?.svg;
    if (work.kind === 'gen') return Drawings.generators.find((g) => g.id === work.gen).make(work.seed);
    return null;
  }

  // ---------- Werken (opgeslagen kleurplaten) ----------
  async function loadWorks() {
    works = (await Store.get('works')) || [];
  }
  async function saveWorks() {
    await Store.set('works', works);
  }

  // ---------- Galerij ----------
  function tile({ title, lines, color, onClick, cls = '', del }) {
    const el = document.createElement('div');
    el.className = 'tile ' + cls;
    el.innerHTML = `<div class="thumb">${color ? `<img src="${color}" alt="">` : ''}<img class="lines" src="${lines}" alt=""></div><div class="lbl"></div>`;
    el.querySelector('.lbl').textContent = title;
    el.addEventListener('click', onClick);
    if (cls.includes('gen')) el.insertAdjacentHTML('beforeend', '<span class="dice">🎲</span>');
    if (del) {
      const b = document.createElement('button');
      b.className = 'del';
      b.textContent = '🗑️';
      b.setAttribute('aria-label', 'Verwijderen');
      b.addEventListener('click', (e) => { e.stopPropagation(); del(); });
      el.appendChild(b);
    }
    return el;
  }

  async function renderGallery() {
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    objectUrls = [];
    const url = (blob) => { const u = URL.createObjectURL(blob); objectUrls.push(u); return u; };
    await loadWorks();

    // Mijn tekeningen
    const my = $('#myGrid');
    my.innerHTML = '';
    const mine = works.slice().sort((a, b) => b.updated - a.updated);
    $('#myHead').hidden = mine.length === 0;
    for (const w of mine) {
      const colorBlob = await Store.get('color:' + w.id);
      let lines;
      if (w.kind === 'up') {
        const lb = await Store.get('lines:' + w.id);
        if (!lb) continue;
        lines = url(lb);
      } else {
        const s = svgFor(w);
        if (!s) continue;
        lines = svgUrl(s);
      }
      my.appendChild(tile({
        title: w.title,
        lines,
        color: colorBlob ? url(colorBlob) : null,
        onClick: () => openWork(w),
        del: async () => {
          if (await confirmKid('🗑️', 'Deze tekening weggooien?')) {
            works = works.filter((x) => x.id !== w.id);
            await saveWorks();
            await Store.del('color:' + w.id);
            await Store.del('lines:' + w.id);
            renderGallery();
          }
        },
      }));
    }

    // Verras me (een generator kan ook in zijn eigen categorie staan)
    const genTile = (g) => {
      const seed = randSeed();
      return tile({
        title: g.title,
        lines: svgUrl(g.make(seed)),
        cls: 'gen',
        onClick: () => openWork({ id: `gen:${g.id}:${seed}`, kind: 'gen', gen: g.id, seed, title: g.title }),
      });
    };
    const gg = $('#genGrid');
    gg.innerHTML = '';
    for (const g of Drawings.generators) gg.appendChild(genTile(g));

    // Bibliotheek, per categorie
    const secs = $('#libSections');
    secs.innerHTML = '';
    const nav = $('#catNav');
    nav.innerHTML = '';
    for (const cat of Drawings.categories) {
      const items = Drawings.lib.filter((d) => d.cat === cat.id);
      const gens = Drawings.generators.filter((g) => g.cat === cat.id);
      if (!items.length && !gens.length) continue;
      const h = document.createElement('h2');
      h.className = 'sec';
      h.id = 'cat-' + cat.id;
      h.textContent = `${cat.icon} ${cat.title}`;
      const grid = document.createElement('div');
      grid.className = 'grid';
      secs.append(h, grid);
      const jump = document.createElement('button');
      jump.className = 'round';
      jump.textContent = cat.icon;
      jump.setAttribute('aria-label', cat.title);
      jump.addEventListener('click', () => h.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      nav.appendChild(jump);
      for (const g of gens) grid.appendChild(genTile(g));
      for (const d of items) {
        const id = 'lib:' + d.id;
        const existing = works.find((w) => w.id === id);
        const colorBlob = existing ? await Store.get('color:' + id) : null;
        grid.appendChild(tile({
          title: d.title,
          lines: svgUrl(d.svg),
          color: colorBlob ? url(colorBlob) : null,
          onClick: () => openWork(existing || { id, kind: 'lib', ref: d.id, title: d.title }),
        }));
      }
    }
  }

  // ---------- Tekening openen ----------
  async function openWork(work) {
    busy(true);
    try {
      state.work = work;
      let img;
      if (work.kind === 'up') {
        const blob = await Store.get('lines:' + work.id);
        const u = URL.createObjectURL(blob);
        img = await loadImage(u);
        URL.revokeObjectURL(u);
      } else {
        img = await loadImage(svgUrl(svgFor(work)));
      }
      prepareLines(img);
      cctx.clearRect(0, 0, SIZE, SIZE);
      const colorBlob = await Store.get('color:' + work.id);
      if (colorBlob) {
        const u = URL.createObjectURL(colorBlob);
        const ci = await loadImage(u);
        URL.revokeObjectURL(u);
        cctx.drawImage(ci, 0, 0, SIZE, SIZE);
      }
      undoStack = [];
      undoBytes = 0;
      updateUndo();
      $('#newBtn').hidden = work.kind !== 'gen';
      show('paint');
      fitStage();
    } catch (e) {
      console.error(e);
      toast('Oeps, deze tekening lukt niet.');
    } finally {
      busy(false);
    }
  }

  // Zet een (wit/zwart) beeld om naar: lijnlaag (zwart met transparantie) + barrière-masker
  function prepareLines(img) {
    lctx.save();
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = '#fff';
    lctx.fillRect(0, 0, SIZE, SIZE);
    lctx.drawImage(img, 0, 0, SIZE, SIZE);
    lctx.restore();
    const id = lctx.getImageData(0, 0, SIZE, SIZE);
    const d = id.data;
    barrier = new Uint8Array(SIZE * SIZE);
    for (let i = 0, p = 0; p < barrier.length; i += 4, p++) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (lum < 165) barrier[p] = 1;
      d[i] = d[i + 1] = d[i + 2] = 0;
      d[i + 3] = lum >= 235 ? 0 : Math.min(255, (235 - lum) * 1.6);
    }
    lctx.putImageData(id, 0, 0);
  }

  // ---------- Vlakvulling ----------
  function regionAt(x0, y0) {
    if (x0 < 0 || y0 < 0 || x0 >= SIZE || y0 >= SIZE) return null;
    if (barrier[y0 * SIZE + x0]) return null;
    const m = new Uint8Array(SIZE * SIZE);
    let minX = x0, maxX = x0, minY = y0, maxY = y0;
    const stack = [x0, y0];
    while (stack.length) {
      const y = stack.pop();
      let x = stack.pop();
      const row = y * SIZE;
      if (m[row + x] || barrier[row + x]) continue;
      while (x > 0 && !barrier[row + x - 1] && !m[row + x - 1]) x--;
      let up = false, down = false;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x < minX) minX = x;
      for (; x < SIZE && !barrier[row + x] && !m[row + x]; x++) {
        m[row + x] = 1;
        if (y > 0) {
          const u = row - SIZE + x;
          const ok = !barrier[u] && !m[u];
          if (ok && !up) { stack.push(x, y - 1); up = true; } else if (!ok) up = false;
        }
        if (y < SIZE - 1) {
          const dn = row + SIZE + x;
          const ok = !barrier[dn] && !m[dn];
          if (ok && !down) { stack.push(x, y + 1); down = true; } else if (!ok) down = false;
        }
      }
      if (x - 1 > maxX) maxX = x - 1;
    }
    // Een paar pixels "onder" de lijn meekleuren: geen witte randjes
    for (let it = 2; it <= 4; it++) {
      minX = Math.max(0, minX - 1); minY = Math.max(0, minY - 1);
      maxX = Math.min(SIZE - 1, maxX + 1); maxY = Math.min(SIZE - 1, maxY + 1);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const i = y * SIZE + x;
          if (m[i] || !barrier[i]) continue;
          if ((x > 0 && m[i - 1] && m[i - 1] < it) || (x < SIZE - 1 && m[i + 1] && m[i + 1] < it) ||
              (y > 0 && m[i - SIZE] && m[i - SIZE] < it) || (y < SIZE - 1 && m[i + SIZE] && m[i + SIZE] < it)) {
            m[i] = it;
          }
        }
      }
    }
    return { m, minX, minY, maxX, maxY };
  }

  function fillAt(x, y) {
    const reg = regionAt(x, y);
    if (!reg) return;
    const { m, minX, minY, maxX, maxY } = reg;
    const w = maxX - minX + 1, h = maxY - minY + 1;
    const img = cctx.getImageData(minX, minY, w, h);
    pushUndo(minX, minY, new ImageData(new Uint8ClampedArray(img.data), w, h));
    const d = img.data;
    const rainbow = state.color === 'rainbow';
    const rgb = rainbow ? null : hexToRgb(state.color);
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        if (!m[(minY + yy) * SIZE + minX + xx]) continue;
        const i = (yy * w + xx) * 4;
        const c = rainbow ? hsl(((xx / Math.max(1, w)) * 300 + (yy / Math.max(1, h)) * 60) % 360, 95, 58) : rgb;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      }
    }
    cctx.putImageData(img, minX, minY);
    blip('fill');
    scheduleSave();
  }

  // ---------- Penseel & gom ----------
  let stroke = null;

  function canvasPoint(e) {
    const r = colorCv.getBoundingClientRect();
    return [((e.clientX - r.left) * SIZE) / r.width, ((e.clientY - r.top) * SIZE) / r.height];
  }

  function startStroke(p) {
    const before = cctx.getImageData(0, 0, SIZE, SIZE);
    let clip = false;
    if (state.inside) {
      const reg = regionAt(Math.floor(p[0]), Math.floor(p[1]));
      if (reg) {
        const mask = rctx.createImageData(SIZE, SIZE);
        const md = mask.data;
        for (let i = 0; i < reg.m.length; i++) if (reg.m[i]) md[i * 4 + 3] = 255;
        rctx.putImageData(mask, 0, 0);
        clip = true;
      }
    }
    stroke = { last: p, before, clip, minX: SIZE, minY: SIZE, maxX: 0, maxY: 0, dist: 0 };
    drawSeg(p, p);
  }

  function drawSeg(a, b) {
    const rad = BRUSH[state.size] / 2;
    const bx = Math.max(0, Math.floor(Math.min(a[0], b[0]) - rad - 2));
    const by = Math.max(0, Math.floor(Math.min(a[1], b[1]) - rad - 2));
    const ex = Math.min(SIZE, Math.ceil(Math.max(a[0], b[0]) + rad + 2));
    const ey = Math.min(SIZE, Math.ceil(Math.max(a[1], b[1]) + rad + 2));
    const bw = ex - bx, bh = ey - by;
    if (bw <= 0 || bh <= 0) return;
    stroke.minX = Math.min(stroke.minX, bx); stroke.minY = Math.min(stroke.minY, by);
    stroke.maxX = Math.max(stroke.maxX, ex); stroke.maxY = Math.max(stroke.maxY, ey);

    let color = state.color;
    if (color === 'rainbow') {
      stroke.dist += Math.hypot(b[0] - a[0], b[1] - a[1]);
      const c = hsl((stroke.dist * 0.6) % 360, 95, 55);
      color = `rgb(${c[0]},${c[1]},${c[2]})`;
    }
    const erase = state.tool === 'eraser';
    const target = stroke.clip ? sctx : cctx;
    if (stroke.clip) sctx.clearRect(bx, by, bw, bh);
    target.save();
    target.globalCompositeOperation = !stroke.clip && erase ? 'destination-out' : 'source-over';
    target.strokeStyle = erase ? '#000' : color;
    target.lineWidth = rad * 2;
    target.lineCap = 'round';
    target.lineJoin = 'round';
    target.beginPath();
    target.moveTo(a[0], a[1]);
    target.lineTo(b[0] + (a[0] === b[0] && a[1] === b[1] ? 0.01 : 0), b[1]);
    target.stroke();
    target.restore();
    if (stroke.clip) {
      sctx.save();
      sctx.globalCompositeOperation = 'destination-in';
      sctx.drawImage(regionCv, bx, by, bw, bh, bx, by, bw, bh);
      sctx.restore();
      cctx.save();
      cctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
      cctx.drawImage(segCv, bx, by, bw, bh, bx, by, bw, bh);
      cctx.restore();
    }
  }

  function endStroke() {
    if (!stroke) return;
    const { before, minX, minY, maxX, maxY } = stroke;
    const w = maxX - minX, h = maxY - minY;
    if (w > 0 && h > 0) {
      const crop = new ImageData(w, h);
      for (let y = 0; y < h; y++) {
        const src = ((minY + y) * SIZE + minX) * 4;
        crop.data.set(before.data.subarray(src, src + w * 4), y * w * 4);
      }
      pushUndo(minX, minY, crop);
      scheduleSave();
    }
    stroke = null;
  }

  let activePointer = null;
  colorCv.addEventListener('pointerdown', (e) => {
    if (activePointer !== null || !e.isPrimary) return;
    e.preventDefault();
    const p = canvasPoint(e);
    if (state.tool === 'fill') {
      fillAt(Math.floor(p[0]), Math.floor(p[1]));
      return;
    }
    activePointer = e.pointerId;
    try { colorCv.setPointerCapture(e.pointerId); } catch (_) {}
    startStroke(p);
  });
  colorCv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activePointer || !stroke) return;
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events.length ? events : [e]) {
      const p = canvasPoint(ev);
      drawSeg(stroke.last, p);
      stroke.last = p;
    }
  });
  const stop = (e) => {
    if (e.pointerId !== activePointer) return;
    activePointer = null;
    endStroke();
  };
  colorCv.addEventListener('pointerup', stop);
  colorCv.addEventListener('pointercancel', stop);

  // ---------- Ongedaan maken ----------
  function pushUndo(x, y, img) {
    undoStack.push({ x, y, img });
    undoBytes += img.data.length;
    while (undoStack.length > 30 || (undoBytes > 60e6 && undoStack.length > 1)) {
      undoBytes -= undoStack.shift().img.data.length;
    }
    updateUndo();
  }
  function undo() {
    const u = undoStack.pop();
    if (!u) return;
    undoBytes -= u.img.data.length;
    cctx.putImageData(u.img, u.x, u.y);
    blip('undo');
    updateUndo();
    scheduleSave();
  }
  function updateUndo() { $('#undoBtn').disabled = undoStack.length === 0; }

  // ---------- Bewaren ----------
  let saveT = null;
  function scheduleSave() {
    clearTimeout(saveT);
    saveT = setTimeout(saveNow, 700);
  }
  async function saveNow() {
    clearTimeout(saveT);
    saveT = null;
    const w = state.work;
    if (!w) return;
    const blob = await new Promise((res) => colorCv.toBlob(res, 'image/png'));
    if (!blob) return;
    await Store.set('color:' + w.id, blob);
    const meta = { id: w.id, kind: w.kind, title: w.title, ref: w.ref, gen: w.gen, seed: w.seed, updated: Date.now() };
    const i = works.findIndex((x) => x.id === w.id);
    if (i >= 0) works[i] = { ...works[i], ...meta };
    else works.push(meta);
    await saveWorks();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && saveT) saveNow();
  });

  async function exportImage() {
    const out = document.createElement('canvas');
    out.width = out.height = SIZE;
    const o = out.getContext('2d');
    o.fillStyle = '#fff';
    o.fillRect(0, 0, SIZE, SIZE);
    o.drawImage(colorCv, 0, 0);
    o.drawImage(lineCv, 0, 0);
    const blob = await new Promise((res) => out.toBlob(res, 'image/png'));
    const name = `kleurplaat-${(state.work?.title || 'tekening').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Mijn kleurplaat' }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Bewaard! 🎉');
  }

  // ---------- Eigen tekening uploaden ----------
  async function handleUpload(file) {
    busy(true);
    try {
      const u = URL.createObjectURL(file);
      const img = await loadImage(u);
      URL.revokeObjectURL(u);
      const blob = await toLineArt(img);
      const id = 'up:' + Date.now();
      await Store.set('lines:' + id, blob);
      const work = { id, kind: 'up', title: 'Mijn tekening', updated: Date.now() };
      works.push(work);
      await saveWorks();
      busy(false);
      openWork(work);
    } catch (e) {
      console.error(e);
      busy(false);
      toast('Deze afbeelding lukt niet 😕');
    }
  }

  // Adaptieve drempel: werkt ook voor foto's van papier met schaduw
  async function toLineArt(img) {
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff';
    x.fillRect(0, 0, SIZE, SIZE);
    const sc = Math.min(SIZE / img.width, SIZE / img.height) * 0.96;
    const w = img.width * sc, h = img.height * sc;
    const ox = (SIZE - w) / 2, oy = (SIZE - h) / 2;
    x.drawImage(img, ox, oy, w, h);
    // rand van de foto overslaan: anders wordt de overgang naar wit een lijn
    const B = 20; // groter dan het venster R hieronder
    const bx0 = Math.ceil(ox) + B, by0 = Math.ceil(oy) + B, bx1 = Math.floor(ox + w) - B, by1 = Math.floor(oy + h) - B;
    const id = x.getImageData(0, 0, SIZE, SIZE);
    const d = id.data;
    const N = SIZE * SIZE;
    const lum = new Float32Array(N);
    for (let i = 0; i < N; i++) lum[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    // integraalbeeld voor lokaal gemiddelde
    const S = SIZE + 1;
    const integ = new Float64Array(S * S);
    for (let y = 0; y < SIZE; y++) {
      let rowSum = 0;
      for (let xx = 0; xx < SIZE; xx++) {
        rowSum += lum[y * SIZE + xx];
        integ[(y + 1) * S + xx + 1] = integ[y * S + xx + 1] + rowSum;
      }
    }
    const R = 16, C = 18;
    const bin = new Uint8Array(N);
    for (let y = 0; y < SIZE; y++) {
      const y0 = Math.max(0, y - R), y1 = Math.min(SIZE, y + R + 1);
      for (let xx = 0; xx < SIZE; xx++) {
        const x0 = Math.max(0, xx - R), x1 = Math.min(SIZE, xx + R + 1);
        const sum = integ[y1 * S + x1] - integ[y0 * S + x1] - integ[y1 * S + x0] + integ[y0 * S + x0];
        const mean = sum / ((x1 - x0) * (y1 - y0));
        const v = lum[y * SIZE + xx];
        if (xx < bx0 || xx > bx1 || y < by0 || y > by1) continue;
        if (v < 70 || (v < mean - C && v < 200)) bin[y * SIZE + xx] = 1;
      }
    }
    // lijnen iets dikker maken zodat kleine gaatjes dicht gaan
    for (let i = 0; i < N; i++) {
      const on = bin[i] || (i % SIZE > 0 && bin[i - 1] === 1) || (i >= SIZE && bin[i - SIZE] === 1);
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0;
      d[i * 4 + 3] = on ? 255 : 0;
      if (on && !bin[i]) bin[i] = 2;
    }
    x.clearRect(0, 0, SIZE, SIZE);
    x.putImageData(id, 0, 0);
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  // ---------- Layout ----------
  function fitStage() {
    const wrap = $('#stageWrap');
    const s = Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight));
    const st = $('#stage');
    st.style.width = st.style.height = s + 'px';
  }
  window.addEventListener('resize', fitStage);
  if (window.ResizeObserver) new ResizeObserver(fitStage).observe($('#stageWrap'));

  // ---------- UI opbouwen ----------
  const pal = $('#palette');
  COLORS.forEach((c) => {
    const b = document.createElement('button');
    b.className = 'swatch' + (c === 'rainbow' ? ' rainbow' : '');
    if (c !== 'rainbow') b.style.background = c;
    b.setAttribute('aria-label', c === 'rainbow' ? 'Regenboog' : c);
    b.addEventListener('click', () => selectColor(c, b));
    pal.appendChild(b);
  });
  function selectColor(c, btn) {
    state.color = c;
    pal.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('active', s === btn));
    document.documentElement.style.setProperty('--cur', c === 'rainbow' ? 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' : c);
    btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
    if (state.tool === 'eraser') selectTool('brush');
    blip('pick');
  }
  function selectTool(t) {
    state.tool = t;
    document.querySelectorAll('.tool').forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
  }
  document.querySelectorAll('.tool').forEach((b) => b.addEventListener('click', () => { selectTool(b.dataset.tool); blip('tap'); }));
  document.querySelectorAll('.size').forEach((b) => b.addEventListener('click', () => {
    state.size = +b.dataset.size;
    document.querySelectorAll('.size').forEach((x) => x.classList.toggle('active', x === b));
    if (state.tool === 'fill') selectTool('brush');
    blip('tap');
  }));
  $('#insideBtn').addEventListener('click', (e) => {
    state.inside = !state.inside;
    e.currentTarget.classList.toggle('on', state.inside);
    toast(state.inside ? '🎯 Binnen de lijntjes: aan' : '🎯 Binnen de lijntjes: uit');
  });
  $('#undoBtn').addEventListener('click', undo);
  $('#homeBtn').addEventListener('click', async () => {
    if (saveT) await saveNow();
    state.work = null;
    show('gallery');
    renderGallery();
  });
  $('#clearBtn').addEventListener('click', async () => {
    if (!(await confirmKid('🗑️', 'Alles weer wit maken?'))) return;
    pushUndo(0, 0, cctx.getImageData(0, 0, SIZE, SIZE));
    cctx.clearRect(0, 0, SIZE, SIZE);
    scheduleSave();
  });
  $('#saveBtn').addEventListener('click', exportImage);
  $('#newBtn').addEventListener('click', async () => {
    const w = state.work;
    if (!w || w.kind !== 'gen') return;
    if (saveT) await saveNow();
    const seed = randSeed();
    openWork({ id: `gen:${w.gen}:${seed}`, kind: 'gen', gen: w.gen, seed, title: w.title });
  });
  $('#uploadInput').addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) handleUpload(f);
  });
  const soundBtn = $('#soundBtn');
  const paintSound = () => (soundBtn.textContent = state.sound ? '🔊' : '🔇');
  soundBtn.addEventListener('click', () => {
    state.sound = !state.sound;
    localStorage.setItem('kp-sound', state.sound ? 'on' : 'off');
    paintSound();
    blip('tap');
  });
  paintSound();

  // iOS: geen pinch-zoom of dubbeltik-zoom
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

  selectColor(COLORS[0], pal.firstChild);
  renderGallery();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
