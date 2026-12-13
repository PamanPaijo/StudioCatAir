{
  const $ = (id) => document.getElementById(id);
  const canvas = $('paper');
  let E;
  try { E = new WatercolorEngine(canvas, { width: 1080, height: 720, seed: 7, undo: 6 }); }
  catch (err) { $('fail').hidden = false; console.error(err); }

  const BRUSH_UI = [
    { id: 'bulat', name: 'Bulat', size: 30, handle: '#1f1d24', tip: 'round' },
    { id: 'pipih', name: 'Pipih', size: 44, handle: '#2f6fb0', tip: 'flat' },
    { id: 'mop', name: 'Mop', size: 90, handle: '#8a5a3b', tip: 'mop' },
    { id: 'liner', name: 'Liner', size: 6, handle: '#b8322f', tip: 'liner' },
    { id: 'kering', name: 'Kuas kering', size: 40, handle: '#4b6b3f', tip: 'dry' },
    { id: 'percik', name: 'Percik', size: 26, handle: '#c99b2e', tip: 'splatter' },
    { id: 'air', name: 'Kuas air', size: 70, handle: '#6aa3d8', tip: 'water' },
    { id: 'spons', name: 'Spons', size: 50, handle: null, tip: 'sponge' },
    { id: 'masking', name: 'Masking', size: 14, handle: null, tip: 'mask' },
  ];
  const state = {
    brush: 'bulat', sizes: Object.fromEntries(BRUSH_UI.map((b) => [b.id, b.size])),
    mix: [{ id: 'ultra', amount: 1 }], water: .65, mode: 'lesson',
    lesson: 0, step: 0, demo: null, drawing: false, pointerId: null,
  };

  // ---------- brush rack ----------
  function brushSVG(b) {
    const h = b.handle;
    const handle = h ? `<rect x="28" y="16" width="34" height="6" rx="3" fill="${h}"/><rect x="20" y="15.5" width="10" height="7" rx="1.5" fill="#c9c7c2"/><rect x="20" y="15.5" width="10" height="2" fill="#e8e6e1"/>` : '';
    const tips = {
      round: '<path d="M20 15.5 C12 15 6 18 2 19 C6 20 12 23 20 22.5Z" fill="#3a2d26"/>',
      flat: '<path d="M20 13 L8 12 L6 26 L20 25Z" fill="#3a2d26"/>',
      mop: '<path d="M20 14 C10 8 2 12 2 19 C2 26 10 30 20 24Z" fill="#4a3a30"/>',
      liner: '<path d="M20 17 C12 17.5 4 18.5 0 19 C4 19.5 12 20.5 20 21Z" fill="#3a2d26"/>',
      dry: '<path d="M20 15 L4 11 M20 17 L2 16 M20 19 L1 20 M20 21 L3 25 M20 23 L6 28" stroke="#3a2d26" stroke-width="2.2" stroke-linecap="round"/>',
      splatter: '<path d="M20 14 L8 13 L8 25 L20 24Z" fill="#3a2d26"/><circle cx="3" cy="9" r="1.8" fill="#c94f6d"/><circle cx="6" cy="30" r="1.4" fill="#3346a8"/><circle cx="2" cy="20" r="1.2" fill="#c94f6d"/>',
      water: '<path d="M20 15.5 C12 15 6 18 2 19 C6 20 12 23 20 22.5Z" fill="#3a2d26"/><path d="M8 4 C8 4 4 9 4 11 a4 4 0 0 0 8 0 C12 9 8 4 8 4Z" fill="#6aa3d8"/>',
      sponge: '<rect x="12" y="8" width="40" height="22" rx="7" fill="#f2d675"/><circle cx="20" cy="15" r="2" fill="#d8b44a"/><circle cx="33" cy="22" r="2.4" fill="#d8b44a"/><circle cx="44" cy="13" r="1.6" fill="#d8b44a"/><circle cx="26" cy="25" r="1.3" fill="#d8b44a"/>',
      mask: '<rect x="26" y="9" width="22" height="22" rx="4" fill="#e9dfa8"/><rect x="30" y="4" width="14" height="6" rx="2" fill="#8f8a7a"/><path d="M26 20 L8 20" stroke="#8f8a7a" stroke-width="3" stroke-linecap="round"/><circle cx="6" cy="20" r="3" fill="#e9dfa8"/>',
    };
    return `<svg viewBox="0 0 64 38" aria-hidden="true">${handle}${tips[b.tip]}</svg>`;
  }
  $('brushes').innerHTML = BRUSH_UI.map((b) => `<button class="brush" data-brush="${b.id}" aria-pressed="false">${brushSVG(b)}<span>${b.name}</span></button>`).join('');
  $('brushes').addEventListener('click', (e) => { const b = e.target.closest('[data-brush]'); if (b) selectBrush(b.dataset.brush); });
  function selectBrush(id) {
    state.brush = id;
    for (const el of document.querySelectorAll('.brush')) el.setAttribute('aria-pressed', String(el.dataset.brush === id));
    $('size').value = state.sizes[id];
    syncLabels();
  }

  // ---------- palette ----------
  const pigById = Object.fromEntries(PIGMENTS.map((p) => [p.id, p]));
  const rgb = (k, amt, white = 0) => `rgb(${k.map((v) => Math.round(255 * .985 * (Math.exp(-v * amt) * (1 - white * .55) + white * .55))).join(',')})`;
  const mixColour = (mix, amt) => rgb(mixPigments(mix), amt, mixWhite(mix));
  $('pans').innerHTML = PIGMENTS.map((p) => `<button class="pan${p.white ? ' white' : ''}" data-pig="${p.id}" title="${p.name}" aria-label="${p.name}" aria-pressed="false" style="--c:${p.white ? '#f8f6f1' : rgb(p.k, 2.4)}"><span></span></button>`).join('');
  $('pans').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pig]'); if (!b) return;
    const id = b.dataset.pig;
    if ($('mix-mode').checked) {
      const part = state.mix.find((m) => m.id === id);
      if (part) part.amount = Math.min(4, part.amount + 1); else state.mix.push({ id, amount: 1 });
    } else state.mix = [{ id, amount: 1 }];
    if (['air', 'spons', 'masking'].includes(state.brush)) selectBrush('bulat');
    syncMix();
    state.well = -1; syncWells();
    if (p_white(id)) setTip('', '<b>Putih Cina.</b> Putih bersifat menutup (seperti guas), dipakai untuk detail terang terakhir atau mencampur warna pastel. Dalam cat air murni, putih biasanya diambil dari kertas.');
    else if (new Set(state.mix.filter((m) => m.id !== 'putih').map((m) => m.id)).size >= 3) setTip('warn', '<b>Hati-hati keruh.</b> Campuran tiga pigmen atau lebih cenderung kusam. Pelukis cat air biasanya mencampur dua, paling banyak tiga.');
  });
  $('mix-clear').addEventListener('click', () => { state.mix = []; syncMix(); });
  function syncMix() {
    for (const el of document.querySelectorAll('.pan')) {
      const part = state.mix.find((m) => m.id === el.dataset.pig);
      el.setAttribute('aria-pressed', String(!!part));
      el.querySelector('b')?.remove();
      if (part && part.amount >= 1.5) el.insertAdjacentHTML('beforeend', `<b>${Math.round(part.amount)}</b>`);
    }
    $('swatch').style.setProperty('--mass', mixColour(state.mix, 2.2)); $('swatch').style.setProperty('--tint', mixColour(state.mix, .7));
    $('mixname').textContent = state.mix.length ? state.mix.map((m) => pigById[m.id].name).join(' + ') : 'Air bersih';
    $('chips').innerHTML = state.mix.map((m, i) => `<span class="chip"><button data-chip="${i}" data-d="-1" aria-label="Kurangi">−</button>${SHORT[m.id] || m.id} ${m.amount < .5 ? 'sedikit' : '×' + (Math.round(m.amount * 10) / 10)}<button data-chip="${i}" data-d="1" aria-label="Tambah">+</button></span>`).join('');
  }
  const p_white = (id) => id === 'putih';
  $('chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-chip]'); if (!b) return;
    const m = state.mix[+b.dataset.chip]; if (!m) return;
    m.amount = Math.round((m.amount + (+b.dataset.d) * (m.amount <= 1 && b.dataset.d === '-1' ? .5 : 1)) * 10) / 10;
    if (m.amount <= 0) state.mix.splice(+b.dataset.chip, 1); else m.amount = Math.min(6, m.amount);
    state.well = -1; syncWells(); syncMix();
  });

  // ---------- mixing palette: wells that keep mixes for reuse ----------
  const PRESET_WELLS = [
    { name: 'Hijau daun', mix: [['sap', 1], ['kuning', .6]] },
    { name: 'Hijau tua', mix: [['viridian', 1], ['payne', .5]] },
    { name: 'Langit', mix: [['serulean', 1], ['ultra', .3]] },
    { name: 'Ungu senja', mix: [['ultra', 1], ['rose', .8]] },
    { name: 'Jingga hangat', mix: [['kuning', 1], ['merah', .5]] },
    { name: 'Abu hangat', mix: [['ultra', 1], ['sienna', 1]] },
    { name: 'Coklat kayu', mix: [['sienna', 1], ['umber', .6]] },
    { name: 'Rona kulit', mix: [['oker', 1], ['rose', .4], ['putih', .5]] },
    { name: 'Gelap netral', mix: [['ultra', 1], ['sienna', .8], ['krimson', .4]] },
    { name: 'Pastel biru', mix: [['ultra', 1], ['putih', 1.2]] },
    null, null,
  ].map((w) => (w ? { name: w.name, mix: w.mix.map(([id, amount]) => ({ id, amount })) } : null));
  let wells;
  try { wells = JSON.parse(localStorage.getItem('sca-wells') || 'null'); } catch (_) { wells = null; }
  if (!Array.isArray(wells) || wells.length !== 12) wells = PRESET_WELLS.map((w) => w && { name: w.name, mix: w.mix.map((m) => ({ ...m })) });
  state.well = -1;
  const saveWells = () => { try { localStorage.setItem('sca-wells', JSON.stringify(wells)); } catch (_) {} };
  const SHORT = { kuning: 'Kuning', oker: 'Oker', jingga: 'Jingga', merah: 'Merah', rose: 'Rose', krimson: 'Krimson', ungu: 'Ungu', ultra: 'Ultramarin', ftalo: 'Ftalo', serulean: 'Serulean', sap: 'Sap', viridian: 'Viridian', sienna: 'Sienna', umber: 'Umber', payne: 'Payne', hitam: 'Hitam', putih: 'Putih' };
  const mixLabel = (mix) => mix.filter((m) => m.amount > 0).map((m) => SHORT[m.id] || m.id).join(' + ');
  function syncWells() {
    const box = $('wells'); box.innerHTML = '';
    wells.forEach((w, i) => {
      const b = document.createElement('button'); b.className = 'well' + (w ? '' : ' empty'); b.dataset.well = i;
      b.setAttribute('aria-pressed', String(i === state.well));
      const dish = document.createElement('span'); dish.className = 'dish';
      if (w) { dish.style.setProperty('--m', mixColour(w.mix, 2)); dish.style.setProperty('--t', mixColour(w.mix, .8)); }
      const lab = document.createElement('small'); lab.textContent = w ? w.name : 'kosong';
      b.title = w ? `${w.name}: ${mixLabel(w.mix)}` : 'Sumur kosong';
      b.append(dish, lab); box.append(b);
    });
  }
  let pressTimer = null, pressed = false;
  $('wells').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-well]'); if (!b) return; pressed = false;
    pressTimer = setTimeout(() => {
      const i = +b.dataset.well; if (!wells[i]) return;
      pressed = true; const name = wells[i].name; wells[i] = null; saveWells(); if (state.well === i) state.well = -1; syncWells();
      setTip('', `<b>Sumur dikosongkan.</b> ${name.replace(/[<>&]/g, '')} dihapus dari palet campuran.`);
    }, 650);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) $('wells').addEventListener(ev, () => clearTimeout(pressTimer));
  $('wells').addEventListener('click', (e) => {
    const b = e.target.closest('[data-well]'); if (!b || pressed) return;
    const i = +b.dataset.well; const w = wells[i];
    if (!w) { if (state.mix.length) storeMix(i); else setTip('', 'Sumur kosong. Buat campuran dulu dengan mengetuk pigmen sambil <b>Campur</b> aktif, lalu ketuk sumur ini untuk menyimpannya.'); return; }
    state.mix = w.mix.map((m) => ({ ...m })); state.well = i;
    if (['air', 'spons', 'masking'].includes(state.brush)) selectBrush('bulat');
    syncMix(); syncWells();
    setTip('', `<b>${w.name.replace(/[<>&]/g, '')}</b> dimuat ke kuas: ${mixLabel(w.mix).replace(/[<>&]/g, '')}.`);
  });
  function storeMix(i) {
    if (!state.mix.length) { setTip('warn', 'Kuas belum berisi campuran. Ketuk pigmen dulu.'); return; }
    if (i === undefined) { i = wells.indexOf(null); if (i < 0) i = state.well >= 0 ? state.well : wells.length - 1; }
    const name = mixLabel(state.mix).slice(0, 22) || 'Campuran';
    wells[i] = { name, mix: state.mix.map((m) => ({ ...m })) }; state.well = i; saveWells(); syncWells();
    setTip('', `<b>Campuran disimpan</b> di sumur ${i + 1}. Ketuk sumur itu kapan saja untuk memakainya lagi. Tahan untuk mengosongkan.`);
  }
  $('well-save').addEventListener('click', () => storeMix());
  $('wells-reset').addEventListener('click', () => { wells = PRESET_WELLS.map((w) => w && { name: w.name, mix: w.mix.map((m) => ({ ...m })) }); state.well = -1; saveWells(); syncWells(); setTip('', 'Palet campuran dikembalikan ke warna siap pakai.'); });
  syncWells();

  // ---------- sliders, weather, tools ----------
  const waterName = (w) => (w < .32 ? 'Mentega' : w < .52 ? 'Krim' : w < .74 ? 'Susu' : 'Teh');
  function syncLabels() {
    $('water-name').textContent = `${waterName(state.water)} · ${Math.round(state.water * 100)}% air`;
    $('size-name').textContent = `${state.sizes[state.brush]} px`;
  }
  $('water').addEventListener('input', (e) => { state.water = +e.target.value; syncLabels(); });
  $('size').addEventListener('input', (e) => { state.sizes[state.brush] = +e.target.value; syncLabels(); });
  const WEATHER = { kemarau: 1 / (60 * 14), lembap: 1 / (60 * 24), hujan: 1 / (60 * 40) };
  document.querySelector('.weather').addEventListener('click', (e) => {
    const b = e.target.closest('[data-weather]'); if (!b) return;
    for (const x of document.querySelectorAll('[data-weather]')) x.setAttribute('aria-pressed', String(x === b));
    E.evap = WEATHER[b.dataset.weather];
    setTip('', { kemarau: '<b>Kemarau.</b> Kertas cepat kering, jadi kerja wash harus cepat.', lembap: '<b>Udara lembap.</b> Waktu kering sedang.', hujan: '<b>Musim hujan.</b> Kertas lama basah. Basah di basah lebih mudah, tapi butuh sabar (atau Pengering) sebelum detail.' }[b.dataset.weather]);
  });
  if (E) E.evap = WEATHER.lembap;
  const dryer = $('dryer');
  const dryOn = (on) => { if (E) E.dryer = on ? 1 : 0; dryer.classList.toggle('on', on); };
  dryer.addEventListener('pointerdown', (e) => { dryer.setPointerCapture(e.pointerId); dryOn(true); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) dryer.addEventListener(ev, () => dryOn(false));
  dryer.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); dryOn(true); } });
  dryer.addEventListener('keyup', () => dryOn(false));
  $('undo').addEventListener('click', () => { if (E.undo()) setTip('', '<b>Dibatalkan.</b> Sapuan terakhir dihapus. Tekan Ulangi untuk mengembalikannya.'); syncUndo(); });
  $('redo').addEventListener('click', () => { if (E.redo()) setTip('', '<b>Diulangi.</b> Sapuan dikembalikan.'); syncUndo(); });
  $('unmask').addEventListener('click', () => { E.clearMask(); setTip('', '<b>Masking dilepas.</b> Area di bawahnya tetap putih kertas.'); syncUndo(); });
  let clearArm = 0;
  $('clear').addEventListener('click', () => {
    const btn = $('clear');
    if (Date.now() - clearArm > 2500) { clearArm = Date.now(); btn.classList.add('confirm'); btn.firstChild.textContent = 'Ketuk lagi'; setTimeout(() => { btn.classList.remove('confirm'); btn.firstChild.textContent = 'Kertas baru'; }, 2500); return; }
    clearArm = 0; btn.classList.remove('confirm'); btn.firstChild.textContent = 'Kertas baru';
    stopDemo(); E.pushUndo(); E.clear(); setTip('', '<b>Kertas baru.</b> Bisa dibatalkan dengan Batalkan.'); syncUndo();
  });
  const syncUndo = () => { $('undo').disabled = !E || !E.canUndo(); $('redo').disabled = !E || !E.canRedo(); };

  // ---------- tips ----------
  function setTip(kind, html) { const t = $('tip'); t.dataset.kind = kind || ''; t.innerHTML = html; }
  const wetState = (w) => (w > .3 ? 'basah' : w > .03 ? 'lembap' : 'kering');
  function adviseStroke(p, brush) {
    const s = wetState(p.water);
    if (p.mask > .3 && brush !== 'masking') return setTip('', '<b>Area bermasking.</b> Cat tidak menempel di sini sampai masking dilepas.');
    if (brush === 'masking') return setTip('', '<b>Masking fluid.</b> Area ini dilindungi supaya tetap putih kertas. Lepaskan setelah cat di sekitarnya kering.');
    if (brush === 'spons') return setTip('', s === 'kering' ? '<b>Mengangkat di kertas kering.</b> Pigmen sudah menempel, jadi hanya sedikit yang terangkat.' : '<b>Mengangkat selagi basah.</b> Spons menyerap air dan pigmen. Cara ini cocok untuk awan dan garis cahaya.');
    const wetter = brush === 'air' || state.water > .72;
    if (s === 'lembap' && wetter && p.pigment > .05) return setTip('warn', '<b>Awas bloom!</b> Kertas di sini setengah kering. Air yang lebih banyak akan mendorong pigmen keluar dan membentuk tepi bergerigi (bunga). Pakai cat lebih kental, atau tunggu kering.');
    if (s === 'basah') return setTip('', '<b>Basah di basah.</b> Warna menyebar dan tepinya lembut. Cat yang lebih kental akan menyebar lebih sedikit.');
    if (s === 'lembap') return setTip('', '<b>Kertas lembap.</b> Tepi agak lembut. Cat kental aman, cat encer berisiko bloom.');
    if (brush === 'kering') return setTip('', '<b>Kuas kering.</b> Hanya puncak tekstur kertas yang terkena cat.');
    return setTip('', p.pigment > .05 ? '<b>Glazing di kertas kering.</b> Lapisan baru menumpuk bening di atas lapisan lama tanpa teraduk.' : '<b>Basah di kering.</b> Tepi tegas, dan pigmen berkumpul di pinggir sapuan.');
  }

  // ---------- view: zoom, rotate, pan ----------
  const sheetEl = $('sheet'), wrapEl = $('sheet-wrap');
  var view = { s: 1, r: 0, tx: 0, ty: 0 };
  function applyView() {
    sheetEl.style.transform = `translate(${view.tx}px, ${view.ty}px) rotate(${view.r}rad) scale(${view.s})`;
    $('zoom-label').textContent = `${Math.round(view.s * 100)}%${Math.abs(view.r) > .001 ? ` · ${Math.round(view.r * 180 / Math.PI)}°` : ''}`;
  }
  // centre of the sheet before the transform, in client coordinates
  function baseCentre() { const w = wrapEl.getBoundingClientRect(); return [w.left + sheetEl.offsetLeft + sheetEl.offsetWidth / 2, w.top + sheetEl.offsetTop + sheetEl.offsetHeight / 2]; }
  function clientToLocal(cx, cy) {
    const [ox, oy] = baseCentre();
    let dx = cx - ox - view.tx, dy = cy - oy - view.ty;
    const c = Math.cos(-view.r), s = Math.sin(-view.r);
    const rx = (dx * c - dy * s) / view.s, ry = (dx * s + dy * c) / view.s;
    const W = sheetEl.offsetWidth, Hh = sheetEl.offsetHeight;
    return [rx + W / 2, ry + Hh / 2, W, Hh];
  }
  function zoomAt(cx, cy, factor, dr = 0) {
    const [ox, oy] = baseCentre();
    const ns = Math.max(.5, Math.min(6, view.s * factor)); const k = ns / view.s;
    // keep the point under the fingers fixed while scaling and rotating around it
    const px = cx - ox - view.tx, py = cy - oy - view.ty;
    const c = Math.cos(dr), s = Math.sin(dr);
    const qx = (px * c - py * s) * k, qy = (px * s + py * c) * k;
    view.tx += px - qx; view.ty += py - qy; view.s = ns; view.r += dr;
    applyView();
  }
  function resetView() { view.s = 1; view.r = 0; view.tx = 0; view.ty = 0; applyView(); }
  $('zoom-in').addEventListener('click', () => { const [x, y] = baseCentre(); zoomAt(x + view.tx, y + view.ty, 1.25); });
  $('zoom-out').addEventListener('click', () => { const [x, y] = baseCentre(); zoomAt(x + view.tx, y + view.ty, 1 / 1.25); });
  $('zoom-reset').addEventListener('click', resetView);
  wrapEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * .01));
    else if (e.altKey) zoomAt(e.clientX, e.clientY, 1, e.deltaY * .002);
    else { view.tx -= e.deltaX; view.ty -= e.deltaY; applyView(); }
  }, { passive: false });

  // ---------- painting input ----------
  const probe = $('probe');
  function toSim(e) { const [lx, ly, W, Hh] = clientToLocal(e.clientX, e.clientY); return [lx / W * E.W, ly / Hh * E.H, lx, ly]; }
  const pressureOf = (e) => (e.pointerType === 'pen' ? Math.max(.15, e.pressure || .5) : 1);
  function brushNow() {
    const b = state.brush;
    const plain = ['air', 'spons', 'masking'].includes(b);
    return { type: b, size: state.sizes[b], water: b === 'air' ? 1 : state.water, pigment: plain ? [0, 0, 0] : mixPigments(state.mix), white: plain ? 0 : mixWhite(state.mix) };
  }
  function placeProbe(e) { const [, , lx, ly] = toSim(e); probe.style.left = `${lx}px`; probe.style.top = `${ly}px`; }
  function showProbe(e, p) {
    const s = wetState(p.water);
    probe.hidden = false; probe.dataset.s = s; probe.textContent = `Kertas ${s}`; placeProbe(e);
  }
  // Touch points on the paper: one finger paints, two fingers pinch to zoom, rotate and pan.
  const touches = new Map(); let pinch = null;
  function pinchState() {
    const [a, b] = [...touches.values()];
    return { d: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
  function startStroke(e) {
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {} state.drawing = true; state.pointerId = e.pointerId; state.strokeStart = performance.now();
    const [x, y] = toSim(e);
    const p = E.probe(x, y); showProbe(e, p); adviseStroke(p, state.brush);
    if (state.brush !== 'masking' && state.brush !== 'spons' && state.brush !== 'air' && !state.mix.length) setTip('warn', '<b>Kuas belum berisi warna.</b> Pilih pigmen di palet, atau pakai Kuas air untuk membasahi.');
    E.beginStroke(brushNow(), x, y, pressureOf(e));
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!E || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      if (touches.size === 2) {
        // a second finger means a gesture: cancel the mark the first finger just started
        if (state.drawing) { state.drawing = false; E.endStroke(); if (performance.now() - state.strokeStart < 400) E.undo(false); syncUndo(); probe.hidden = true; }
        pinch = { ...pinchState(), s: view.s };
        return;
      }
      if (touches.size > 2) return;
    }
    if (state.demo) return;
    startStroke(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && touches.size === 2) {
        const now = pinchState();
        let dr = now.ang - pinch.ang; if (dr > Math.PI) dr -= 2 * Math.PI; if (dr < -Math.PI) dr += 2 * Math.PI;
        view.tx += now.mx - pinch.mx; view.ty += now.my - pinch.my;
        zoomAt(now.mx, now.my, now.d / Math.max(1, pinch.d), dr);
        pinch = { ...now };
        return;
      }
    }
    if (!state.drawing || e.pointerId !== state.pointerId) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ce of evs.length ? evs : [e]) { const [x, y] = toSim(ce); E.strokeTo(x, y, pressureOf(ce)); }
    placeProbe(e);
  });
  const end = (e) => {
    if (touches.has(e.pointerId)) {
      touches.delete(e.pointerId);
      if (pinch && touches.size < 2) {
        pinch = null;
        // snap a nearly straight sheet back to straight
        if (Math.abs(view.r) < .07) { view.r = 0; applyView(); }
        fit();
      }
    }
    if (!state.drawing || e.pointerId !== state.pointerId) return;
    state.drawing = false; E.endStroke(); syncUndo();
    setTimeout(() => { if (!state.drawing) probe.hidden = true; }, 700);
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  addEventListener('keydown', (e) => {
    if (e.target.closest('input, select')) return;
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); $('redo').click(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $('undo').click(); return; }
    if (e.key === '0' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); resetView(); return; }
    if (e.key === '[' || e.key === ']') { const v = state.sizes[state.brush] * (e.key === '[' ? .85 : 1.18); state.sizes[state.brush] = Math.round(Math.max(2, Math.min(160, v))); $('size').value = state.sizes[state.brush]; syncLabels(); }
    const n = +e.key; if (n >= 1 && n <= BRUSH_UI.length) selectBrush(BRUSH_UI[n - 1].id);
  });

  // ---------- lessons ----------
  $('lesson-pick').innerHTML = LESSONS.map((l, i) => `<option value="${i}">${l.title} · ${l.level}</option>`).join('');
  $('lesson-pick').addEventListener('change', (e) => { stopDemo(); state.lesson = +e.target.value; state.step = 0; showLesson(true); });
  const sketchCanvas = document.createElement('canvas'); sketchCanvas.width = 1080; sketchCanvas.height = 720;
  function drawSketch() {
    const g = sketchCanvas.getContext('2d'); g.clearRect(0, 0, 1080, 720);
    if (state.mode !== 'lesson' || !$('sketch-toggle').checked) { E.guideAlpha = 0; return; }
    g.strokeStyle = 'rgba(60,60,70,1)'; g.lineWidth = 1.4; g.lineCap = 'round'; g.lineJoin = 'round';
    const l = LESSONS[state.lesson]; const ref = WC_REFERENCES[l.id];
    g.save(); ref.sketch(g); g.restore();
    E.setGuide(sketchCanvas); E.guideAlpha = .42;
  }
  function showLesson(resetSketch) {
    const l = LESSONS[state.lesson]; const s = l.steps[state.step];
    $('lesson-pick').value = state.lesson;
    $('ref-img').src = `ref/${l.id}.webp`; $('ref-big').src = `ref/${l.id}.webp`;
    $('step-count').textContent = `Langkah ${state.step + 1} dari ${l.steps.length}`;
    $('step-title').textContent = s.t; $('step-text').textContent = s.d;
    $('step-prev').disabled = state.step === 0; $('step-next').disabled = state.step === l.steps.length - 1;
    if (resetSketch) drawSketch();
  }
  $('step-prev').addEventListener('click', () => { state.step = Math.max(0, state.step - 1); showLesson(); });
  $('step-next').addEventListener('click', () => { state.step = Math.min(LESSONS[state.lesson].steps.length - 1, state.step + 1); showLesson(); });
  $('step-use').addEventListener('click', () => {
    const u = LESSONS[state.lesson].steps[state.step].use;
    state.mix = u.mix.map(([id, amount]) => ({ id, amount })); state.well = -1; syncWells();
    state.water = u.water; $('water').value = u.water;
    state.sizes[u.brush] = u.size; selectBrush(u.brush); syncMix(); syncLabels();
    setTip('', `<b>Kuas siap:</b> ${BRUSH_UI.find((b) => b.id === u.brush).name}, ${u.mix.length ? u.mix.map(([id]) => pigById[id].name).join(' + ') : 'air bersih'}, kekentalan ${waterName(u.water).toLowerCase()}.`);
  });
  $('sketch-toggle').addEventListener('change', drawSketch);
  $('ref-btn').addEventListener('click', () => $('ref-dialog').showModal());
  function setMode(m) {
    state.mode = m; stopDemo();
    $('mode-lesson').setAttribute('aria-selected', String(m === 'lesson')); $('mode-free').setAttribute('aria-selected', String(m === 'free'));
    $('lesson').hidden = m !== 'lesson'; drawSketch(); fit();
  }
  $('mode-lesson').addEventListener('click', () => setMode('lesson'));
  $('mode-free').addEventListener('click', () => setMode('free'));

  // ---------- demo ----------
  const SPEEDS = [3, 6, 12];
  let speedIx = 0;
  $('demo-play')?.addEventListener('click', () => {
    if (state.demo) return;
    try {
      E.flush(); E.stroke = null; E.dryer = 0;
      E.pushUndo(); E.clear(); syncUndo();
      const l = LESSONS[state.lesson];
      state.demo = { gen: WC_REFERENCES[l.id].paint(E), count: 0 };
      state.step = 0; showLesson();
      $('demo-badge').hidden = false; canvas.style.cursor = 'wait';
      setTip('', '<b>Demo berjalan.</b> Perhatikan urutan, kekentalan, dan kapan kertas dibiarkan kering. Setelah selesai, tekan Kertas baru lalu coba sendiri.');
    } catch (err) { demoFailed(err); }
  });
  $('demo-stop').addEventListener('click', stopDemo);
  $('demo-speed').addEventListener('click', () => { speedIx = (speedIx + 1) % SPEEDS.length; $('demo-speed').textContent = `${[1, 2, 4][speedIx]}×`; });
  function stopDemo() { if (!state.demo) return; state.demo = null; E.flush(); E.stroke = null; E.dryer = 0; $('demo-badge').hidden = true; canvas.style.cursor = ''; syncUndo(); }
  function demoFailed(err) {
    console.error(err); stopDemo();
    setTip('warn', `<b>Demo terhenti.</b> Terjadi galat: ${String(err && err.message || err).replace(/[<>&]/g, '')}`);
  }
  // A fixed number of script steps per frame keeps the demo at a watchable pace and stops the
  // GPU queue from flooding on fast tablets (a flooded queue can freeze or reset the canvas).
  function runDemo() {
    try {
      for (let i = 0; i < SPEEDS[speedIx]; i++) {
        const r = state.demo.gen.next();
        state.demo.count++;
        if (r.done) { stopDemo(); setTip('', '<b>Demo selesai.</b> Tekan Batalkan untuk kembali ke kertasmu, atau Kertas baru untuk mencoba sendiri.'); return; }
        if (r.value && r.value.step !== undefined) { state.step = r.value.step; showLesson(); }
      }
      $('demo-progress').textContent = `Langkah ${state.step + 1}/${LESSONS[state.lesson].steps.length}`;
    } catch (err) { demoFailed(err); }
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); state.demo = null; setTip('warn', '<b>Kanvas direset oleh perangkat.</b> Muat ulang halaman untuk melanjutkan.'); });

  // ---------- layout and loop ----------
  function fit() {
    const wrap = $('sheet-wrap').getBoundingClientRect(); const sheet = $('sheet');
    const portrait = getComputedStyle($('sheet-wrap')).flexGrow === '0';
    const sw = portrait ? wrap.width : Math.min(wrap.width, wrap.height * 1.5);
    sheet.style.width = `${Math.floor(sw)}px`; sheet.style.height = `${Math.floor(sw / 1.5)}px`;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(2, Math.min(2160, Math.round(sw * dpr * (view?.s || 1)))), h = Math.max(2, Math.round(w * 2 / 3));
    if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
  }
  new ResizeObserver(fit).observe($('sheet-wrap'));
  let last = performance.now(), slow = 0, sub = 2;
  function frame(now) {
    const dt = now - last; last = now;
    if (dt > 45) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 40 && sub > 1) { sub = 1; slow = 0; }
    try {
      if (state.demo) runDemo(); else E.step(sub);
      E.render();
    } catch (err) { console.error(err); }
    requestAnimationFrame(frame);
  }
  // ---------- saving: works gallery, progress and image export ----------
  // Works are kept only in this browser (IndexedDB), never in a cloud account. Painting state is packed losslessly enough into PNGs.
  const store = { kind: 'local', db: null, assets: null, uid: null, downloads: null };
  state.workId = null; state.workTitle = '';
  function syncStoreLabel() {
    $('save-where').textContent = 'tersimpan di perangkat ini';
  }
  syncStoreLabel();
  if (window.claude && typeof window.claude.use === 'function') {
    claude.use('downloads').then((d) => { store.downloads = d; }).catch(() => {});
  }
  const idb = {
    open() { return this.p || (this.p = new Promise((res, rej) => { const r = indexedDB.open('studio-cat-air', 1); r.onupgradeneeded = () => r.result.createObjectStore('karya', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
    async run(mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction('karya', mode); const req = fn(t.objectStore('karya')); t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error); }); },
  };
  const toBlob = (c, type = 'image/png', q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal membuat gambar'))), type, q));
  async function imgToPng(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').putImageData(img, 0, 0); return toBlob(c); }
  async function packState() {
    const s = E.exportState(); const W = E.W, H = E.H, n = W * H;
    const [d1, d2, pw, wm] = [0, 1, 2, 3].map(() => new ImageData(W, H));
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      for (let c = 0; c < 3; c++) {
        const v = Math.round(Math.min(1, Math.max(0, s.D[o + c] / 16)) * 65535);
        d1.data[o + c] = v >> 8; d2.data[o + c] = v & 255;
        pw.data[o + c] = Math.round(Math.min(1, Math.max(0, s.P[o + c] / 12)) * 255);
      }
      wm.data[o] = Math.round(Math.min(1, Math.max(0, s.A[o] / 2.5)) * 255);
      wm.data[o + 1] = Math.round(Math.min(1, Math.max(0, s.A[o + 2])) * 255);
      d1.data[o + 3] = d2.data[o + 3] = pw.data[o + 3] = wm.data[o + 3] = 255;
    }
    return Promise.all([d1, d2, pw, wm].map(imgToPng));
  }
  async function pixelsOf(blob) {
    const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    if (bmp.width !== E.W || bmp.height !== E.H) throw new Error('Ukuran berkas tidak cocok');
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
    return g.getImageData(0, 0, c.width, c.height).data;
  }
  async function unpackState(blobs) {
    const [d1, d2, pw, wm] = await Promise.all(blobs.map(pixelsOf));
    const n = E.W * E.H; const A = new Float32Array(n * 4), P = new Float32Array(n * 4), D = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      for (let c = 0; c < 3; c++) { D[o + c] = ((d1[o + c] << 8) | d2[o + c]) / 65535 * 16; P[o + c] = pw[o + c] / 255 * 12; }
      A[o] = wm[o] / 255 * 2.5; A[o + 2] = wm[o + 1] / 255;
    }
    E.importState({ A, P, D });
  }
  // The painting as a clean picture: no pencil sketch, no masking tint.
  async function paintingCanvas(scale) {
    const w = canvas.width, h = canvas.height, ga = E.guideAlpha, sm = E.showMask;
    canvas.width = Math.round(E.W * scale); canvas.height = Math.round(E.H * scale);
    E.guideAlpha = 0; E.showMask = 0; E.render();
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    c.getContext('2d').drawImage(canvas, 0, 0);
    canvas.width = w; canvas.height = h; E.guideAlpha = ga; E.showMask = sm; E.render();
    return c;
  }
  async function thumbBlob() { const big = await paintingCanvas(.5); const c = document.createElement('canvas'); c.width = 480; c.height = 320; c.getContext('2d').drawImage(big, 0, 0, 480, 320); return toBlob(c, 'image/jpeg', .85); }

  const fmtDate = (t) => new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const newId = () => `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  async function saveWork(asNew) {
    const title = ($('save-title').value || '').trim() || `Lukisan ${fmtDate(Date.now())}`;
    const id = asNew || !state.workId ? newId() : state.workId;
    const meta = { id, title, savedAt: Date.now(), lesson: state.lesson, step: state.step, mode: state.mode };
    $('save-new').disabled = $('save-update').disabled = true; $('save-note').textContent = 'Menyimpan…';
    try {
      const [parts, thumb] = await Promise.all([packState(), thumbBlob()]);
      await idb.run('readwrite', (st) => st.put({ ...meta, parts, thumb }));
      state.workId = id; state.workTitle = title;
      $('save-dialog').close();
      setTip('', `<b>Tersimpan.</b> “${title.replace(/[<>&]/g, '')}” ada di Galeri karya, di perangkat ini.`);
    } catch (err) {
      console.error(err); $('save-note').textContent = `Gagal menyimpan: ${String(err && err.message || err)}`;
    } finally { $('save-new').disabled = $('save-update').disabled = false; }
  }
  $('save-open').addEventListener('click', () => {
    $('save-title').value = state.workTitle || (state.mode === 'lesson' ? `${LESSONS[state.lesson].title} — latihan` : '');
    $('save-update').hidden = !state.workId;
    $('save-new').textContent = state.workId ? 'Simpan sebagai baru' : 'Simpan';
    $('save-note').textContent = 'Disimpan di browser perangkat ini. Kertas yang masih basah ikut tersimpan.';
    $('save-dialog').showModal(); $('save-title').focus();
  });
  $('save-cancel').addEventListener('click', () => $('save-dialog').close());
  $('save-new').addEventListener('click', () => saveWork(true));
  $('save-update').addEventListener('click', () => saveWork(false));
  $('save-title').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveWork(!state.workId); } });

  async function listWorks() {
    const all = (await idb.run('readonly', (st) => st.getAll())) || [];
    return all.sort((a, b) => b.savedAt - a.savedAt).map((v) => ({ ...v, thumbUrl: URL.createObjectURL(v.thumb) }));
  }
  async function loadWork(w) {
    stopDemo();
    setTip('', '<b>Membuka karya…</b>');
    const blobs = w.parts;
    await unpackState(blobs);
    state.workId = w.id; state.workTitle = w.title;
    if (Number.isInteger(w.lesson) && LESSONS[w.lesson]) { state.lesson = w.lesson; state.step = Math.min(w.step || 0, LESSONS[w.lesson].steps.length - 1); }
    setMode(w.mode === 'free' ? 'free' : 'lesson'); showLesson(true); syncUndo();
    setTip('', `<b>Karya dibuka:</b> ${String(w.title).replace(/[<>&]/g, '')}. Lanjutkan melukis. Batalkan akan mengembalikan kertas sebelumnya.`);
  }
  async function deleteWork(w) {
    await idb.run('readwrite', (st) => st.delete(w.id));
    if (state.workId === w.id) { state.workId = null; state.workTitle = ''; }
  }
  async function renderGallery() {
    const list = $('gallery-list');
    $('gallery-note').textContent = 'Karya tersimpan di browser perangkat ini. Menghapus data browser akan menghapusnya juga.';
    list.innerHTML = '<div class="empty">Memuat…</div>';
    let works;
    const timer = setTimeout(() => { list.innerHTML = '<div class="empty">Galeri belum bisa dimuat. Coba tutup lalu buka lagi.</div>'; }, 10000);
    try { works = await listWorks(); } catch (err) { clearTimeout(timer); list.innerHTML = ''; const d = document.createElement('div'); d.className = 'empty'; d.textContent = `Gagal memuat galeri: ${err && err.message || err}`; list.append(d); return; }
    clearTimeout(timer);
    list.innerHTML = '';
    if (!works.length) { list.innerHTML = '<div class="empty">Belum ada karya. Tekan <b>Simpan karya</b> untuk menyimpan lukisanmu.</div>'; return; }
    for (const w of works) {
      const card = document.createElement('div'); card.className = 'card';
      const img = document.createElement('img'); img.src = w.thumbUrl; img.alt = '';
      const meta = document.createElement('div'); meta.className = 'meta';
      const b = document.createElement('b'); b.textContent = w.title || 'Tanpa judul';
      const sp = document.createElement('span'); sp.textContent = fmtDate(w.savedAt) + (w.id === state.workId ? ' · sedang dibuka' : '');
      meta.append(b, sp);
      const act = document.createElement('div'); act.className = 'card-actions';
      const open = document.createElement('button'); open.textContent = 'Buka';
      open.addEventListener('click', async () => { $('gallery-dialog').close(); try { await loadWork(w); } catch (err) { console.error(err); setTip('warn', `<b>Gagal membuka karya.</b> ${String(err && err.message || err).replace(/[<>&]/g, '')}`); } });
      const del = document.createElement('button'); del.textContent = 'Hapus'; del.className = 'del';
      del.addEventListener('click', async () => {
        if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = 'Yakin hapus?'; setTimeout(() => { del.classList.remove('armed'); del.textContent = 'Hapus'; }, 3000); return; }
        del.disabled = true; try { await deleteWork(w); card.remove(); if (!list.children.length) renderGallery(); } catch (err) { del.disabled = false; del.textContent = 'Gagal'; }
      });
      act.append(open, del); card.append(img, meta, act); list.append(card);
    }
  }
  $('gallery-open').addEventListener('click', () => { $('gallery-dialog').showModal(); renderGallery(); });
  $('gallery-close').addEventListener('click', () => $('gallery-dialog').close());
  $('image-close').addEventListener('click', () => $('image-dialog').close());

  let lastImageUrl = null;
  $('export-img').addEventListener('click', async () => {
    const btn = $('export-img'); btn.disabled = true;
    try {
      const blob = await toBlob(await paintingCanvas(2));
      const stamp = new Date(); const pad = (n) => String(n).padStart(2, '0');
      const base = (state.workTitle || 'lukisan cat air').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'lukisan';
      const filename = `${base}-${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(stamp.getDate())}-${pad(stamp.getHours())}${pad(stamp.getMinutes())}.png`;
      if (store.downloads) {
        try { await store.downloads.save({ filename, data: blob }); setTip('', '<b>Gambar disimpan.</b> Cek folder Download atau aplikasi Galeri di perangkatmu.'); return; }
        catch (err) { if (err && err.code === 'declined') { setTip('', 'Penyimpanan gambar dibatalkan.'); return; } }
      }
      // fallback: show the picture so it can be saved with a long press
      if (lastImageUrl) URL.revokeObjectURL(lastImageUrl);
      lastImageUrl = URL.createObjectURL(blob); $('image-out').src = lastImageUrl; $('image-dialog').showModal();
    } catch (err) { console.error(err); setTip('warn', `<b>Gagal membuat gambar.</b> ${String(err && err.message || err).replace(/[<>&]/g, '')}`); }
    finally { btn.disabled = false; }
  });

  if (E) {
    selectBrush('bulat'); syncMix(); syncLabels(); syncUndo();
    $('water').value = state.water;
    fit(); showLesson(true);
    requestAnimationFrame(frame);
  }
}
