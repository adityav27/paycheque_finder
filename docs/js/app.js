/* The page: choose what to run, run the model (engine.js), show the answer in dots (dots.js) and in charts. */
(function () {
  'use strict';
  const PF = window.PF, TEXT = window.PF_TEXT, root = document.documentElement, $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), phone = matchMedia('(max-width:700px)'), run$ = $('run');
  const PEOPLE = [['PF-042', 'delivery_rider'], ['PF-048', 'tailor'], ['PF-084', 'farm_labourer'], ['PF-039', 'street_vendor'], ['PF-089', 'construction_worker'], ['PF-037', 'kirana_shop'], ['PF-094', 'salary_plus_gig'], ['PF-043', 'electrician_plumber'], ['PF-059', 'miss']];
  const SIZE = { own: 100, hard: 100, kit: 5 }, SAME = ['loan', 'bounce', 'refund', 'blind'], LESS = ['peak', 'last', 'stop', 'cash'];
  const ICON = {
    delivery_rider: '<circle cx="6" cy="18" r="2.6"/><circle cx="18.5" cy="18" r="2.6"/><path d="M8.6 18h6.2l2-8H14M16.8 10l2 5.4M3 14c2-2 5-1.6 6 .4h5M3.5 6.5h6v5h-6z"/>',
    tailor: '<circle cx="6" cy="18" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M7.5 15.8 17 3.5M16.5 15.8 7 3.5"/>',
    farm_labourer: '<path d="M12 21V9M12 9c-2.4-1-2.4-4 0-6 2.4 2 2.4 5 0 6zM12 14c-3 .4-4.6-1.600-4.600-4 2.600 0 4.600 1.400 4.600 4zM12 14c3 .4 4.600-1.600 4.600-4-2.600 0-4.600 1.400-4.600 4zM12 19c-3 .4-4.600-1.600-4.600-4 2.600 0 4.600 1.400 4.600 4zM12 19c3 .4 4.600-1.600 4.600-4-2.600 0-4.600 1.400-4.600 4z"/>',
    street_vendor: '<path d="M2.5 8 5 3.5h14L21.5 8zM5 8v6M19 8v6M3 14h18l-1.5 4h-15z"/><circle cx="8" cy="20" r="1.7"/><circle cx="16" cy="20" r="1.7"/>',
    construction_worker: '<path d="M3 17h18M5 17v-2a7 7 0 0 1 14 0v2M10 8.4V5.5h4v2.9M10 12V8.4M14 12V8.4"/>',
    kirana_shop: '<path d="M3 9l1.5-5h15L21 9M4.5 11.5V20h15v-8.5M10 20v-5h4v5M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
    salary_plus_gig: '<path d="M3 8h18v12H3zM9 8V5h6v3M3 13h18M12 12v2.5"/>',
    electrician_plumber: '<path d="M9 2.5V8M15 2.5V8M6.5 8h11v3a5.5 5.5 0 0 1-11 0zM12 16.5v5"/>',
    miss: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.5a2.7 2.7 0 1 1 3.9 2.4c-.8.5-1.2 1-1.2 1.9M12 17v.1"/>',
    mine: '<path d="M5 3h9l5 5v13H5zM14 3v5h5M9 13h6M9 17h6"/>', many: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M2.5 20c0-4 2.5-6.500 5.500-6.500s5.500 2.500 5.500 6.500M15.500 14c3.500-.8 6 1.500 6 5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>', table: '<path d="M3.5 5h17v14h-17zM3.5 10h17M3.5 14.500h17M9.500 5v14"/>', fill: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500"/>', example: '<path d="M12 4v11M7 10.500l5 5 5-5M4 20h16"/>', format: '<path d="M9 4C6 4 7.500 11 4.500 12 7.500 13 6 20 9 20M15 4c3 0 1.500 7 4.500 8-3 1-1.500 8-4.500 8"/>',
    tick: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  const icon = (k, c) => `<svg viewBox="0 0 24 24" aria-hidden="true"${c ? ` class="${c}"` : ''}>${ICON[k] || ICON.mine}</svg>`;

  /* pick: what Run will read. {type:'one', id, kind, c} or {type:'set', name}. run: what is on the screen now. */
  const S = { pick: { type: 'one', id: PEOPLE[0][0], kind: PEOPLE[0][1] }, what: new Set(), set: { ...PF.DEFAULTS }, draft: null, files: [], fileName: '', run: null, removed: new Set(), month: null, filter: 'all', tryEmi: null, past: [], edit: null, editMonth: null, report: null };
  let model = null, now = null, rows = [], T = TEXT.en, lang = 'en', busy = false, again = false, fileNo = 0;

  // ---------------------------------------------------------------- small helpers
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rs = v => '₹' + Math.round(v).toLocaleString('en-IN'), pct = v => Math.round(100 * v) + '%', one = v => (Math.round(v * 10) / 10).toFixed(1), plain = v => one(v).replace(/\.0$/, '');
  const short = v => v >= 1e5 ? '₹' + (v / 1e5).toFixed(v < 1e6 ? 1 : 0).replace(/\.0$/, '') + 'L' : v >= 1000 ? '₹' + (v / 1000).toFixed(v < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'k' : '₹' + Math.round(v);
  const loc = () => lang === 'hi' ? 'hi-IN' : 'en-IN', at = s => new Date(s + 'T00:00:00');
  const day = s => at(s).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }), dayM = s => at(s).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }), mon = (s, y) => at(s + '-01').toLocaleDateString(loc(), y ? { month: 'short', year: '2-digit' } : { month: 'short' });
  const num = s => Math.round(at(s).getTime() / 864e5 - at('2000-01-01').getTime() / 864e5), iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(r => setTimeout(r, ms || 0));
  const store = o => { try { localStorage.setItem('pf', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('pf') || '{}'), o))); } catch (e) { /* private mode: fine */ } };
  const loaded = {}, data = name => loaded[name] || (loaded[name] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'data/' + name + '.js'; s.onload = ok; s.onerror = no; document.head.append(s); }).catch(e => { delete loaded[name]; throw e; }));
  const ready = () => Promise.all([data('own'), data('model')]).then(() => { model = window.PF_MODEL; });
  const monthsOf = tx => [...new Set(tx.map(t => String(t.date).slice(0, 7)))].sort();
  const copyText = async (text, button) => {
    try { await navigator.clipboard.writeText(text); } catch (e) { const a = document.createElement('textarea'); a.className = 'sr'; a.value = text; (button.closest('dialog') || document.body).append(a); a.select(); document.execCommand('copy'); a.remove(); }
    button.textContent = T.copied; setTimeout(() => { button.textContent = T[button.dataset.t]; }, 1400);
  };
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  const unpack = r => ({ case_id: r[0], months_available: r[2], transactions: r[5].map(t => ({ date: t[0], amount: t[1], direction: t[2] ? 'credit' : 'debit', mode: PF.KIT_MODES[t[3]], narration: t[4] })), truth: { true_monthly_income: r[3], existing_emi: r[4] || 0 } });
  const truthOf = c => c.truth && typeof c.truth.true_monthly_income === 'number' && c.truth.true_monthly_income > 0 ? c.truth.true_monthly_income : null;
  const caseOf = p => p.c || (p.c = unpack(window.PF_SETS.own.find(r => r[0] === p.id)));
  const wrap = (id, tx) => ({ case_id: id, months_available: monthsOf(tx).length, transactions: tx });
  const isDefault = s => Object.keys(PF.DEFAULTS).every(k => s[k] === PF.DEFAULTS[k]);
  const tip = $('tip'), hideTip = () => tip.classList.remove('on');
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.classList.add('on'); const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.transform = `translate(${clamp(x + 14, 8, innerWidth - w - 8)}px,${y - h - 14 < 8 ? y + 18 : y - h - 14}px)`;
  }

  // ---------------------------------------------------------------- what if: change the statement, not the real income
  function change(tx, on, level, log = {}) {
    tx = tx.map(t => ({ ...t })); let m = monthsOf(tx); const total = tx.length;
    if (on.has('last')) { tx = tx.filter(t => t.date.startsWith(m[m.length - 1])); log.last = [m[m.length - 1], tx.length, total]; m = monthsOf(tx); }
    if (on.has('stop')) { const cut = tx.filter(t => !t.date.startsWith(m[m.length - 1]) || +t.date.slice(8) <= 14); if (cut.some(t => t.direction === 'credit')) { log.stop = [m[m.length - 1], tx.length - cut.length]; tx = cut; } m = monthsOf(tx); }
    const work = () => new Set(PF.creditsUsed({ transactions: tx }).filter(u => u.ok).map(u => u.t));
    if (on.has('cash')) { const w = work(); let i = 0; const all = tx; tx = tx.filter(t => !w.has(t) || i++ % 2 === 0); const gone = all.filter(t => !tx.includes(t)); log.cash = [gone.length, PF.fsum(gone.map(t => t.amount))]; }
    if (on.has('peak') && m.length > 1) { const w = work(), k = m[Math.floor((m.length - 1) / 2)]; const some = tx.filter(t => w.has(t) && t.date.startsWith(k)), a = PF.fsum(some.map(t => t.amount)); for (const t of some) t.amount = +(t.amount * 2.2).toFixed(2); log.peak = [k, a, PF.fsum(some.map(t => t.amount))]; }
    const add = (k, d, amount, direction, mode, narration) => { const t = { date: k + '-' + d, amount, direction, mode, narration }; tx.push(t); if (direction === 'credit') (log[by] = log[by] || []).push(t); }; let by = 'loan';
    if (on.has('loan')) add(m[Math.floor(m.length / 2)], '06', Math.max(1000, Math.round(2 * level / 1000) * 1000), 'credit', 'IMPS', 'IMPS/LOAN DISBURSAL/481920');
    by = 'refund'; if (on.has('refund')) m.forEach((k, i) => add(k, '09', +(level * [.5, .46, .55, .48, .52, .5][i % 6]).toFixed(2), 'credit', 'NEFT', 'NEFT/DISTRIBUTOR REFUND/' + (730115 + 977 * i)));
    by = 'bounce'; if (on.has('bounce')) m.forEach((k, i) => { const a = +(level * [.62, .71, .58, .66, .6, .69][i % 6]).toFixed(2), n = 'UPI/' + (614220 + 311 * i); add(k, '04', a, 'debit', 'UPI', n); add(k, '05', a, 'credit', 'UPI', n); });
    tx.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    if (on.has('blind')) log.blind = [tx.length];
    if (on.has('blind')) tx.forEach((t, i) => { t.narration = t.mode === 'CASH' ? 'BY CASH' : 'TRF ' + (318204 + 137 * i); });
    return tx;
  }

  // ---------------------------------------------------------------- the dots
  const dots = window.PF_DOTS($('dots'));
  const spot = () => { const a = $('dots').getBoundingClientRect(), b = $('spot').getBoundingClientRect(); return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }; };
  let big = '';
  const fontReady = document.fonts ? document.fonts.load('800 100px Anek', '₹0123456789,%').catch(() => 0) : Promise.resolve();
  function showBig(text) { big = text; $('stBig').textContent = text; fontReady.then(() => { if (S.run && big === text) { dots.size(); dots.form(text, spot()); } }); }

  // ---------------------------------------------------------------- the input box
  const pickLabel = p => p.type === 'set' ? (p.name === 'mine' ? S.fileName || T.sets.mine[0] : T.sets[p.name][0]) : p.kind === 'mine' ? p.id : T.kinds[p.kind] || p.id;
  function composer() {
    $('pickName').textContent = pickLabel(S.pick); $('pickBtn').setAttribute('aria-label', T.pick + ': ' + pickLabel(S.pick));
    $('whatName').textContent = S.what.size ? T.whatN(S.what.size) : T.whatIf;
    $('chips').innerHTML = [...S.what].map(k => `<button type="button" data-w="${k}" aria-label="${T.remove(T.tricks[k][0])}">${T.tricks[k][0]}${icon('x')}</button>`).join('');
    const on = !isDefault(S.set); $('setBtn').classList.toggle('on', on); $('setBtn').title = on ? T.settingsOn : T.settings; $('setBtn').setAttribute('aria-label', $('setBtn').title);
    $('addBtn').title = T.addData; $('addBtn').setAttribute('aria-label', T.addData); $('box').placeholder = phone.matches ? T.phShort : T.ph;
  }
  $('chips').onclick = e => { const b = e.target.closest('[data-w]'); if (b) { S.what.delete(b.dataset.w); composer(); $('whatBtn').focus(); if (S.run) go(); } };
  const grow = () => { const b = $('box'); b.style.height = 'auto'; b.style.height = Math.min(190, b.scrollHeight) + 'px'; b.classList.toggle('code', /^\s*[[{]/.test(b.value)); };
  $('box').oninput = grow;
  $('box').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } };
  $('composer').onsubmit = e => { e.preventDefault(); go(); };
  function quick() {
    $('quick').innerHTML = PEOPLE.slice(0, 4).concat([PEOPLE[8]]).map(([id, k]) => `<button type="button" data-id="${id}" data-k="${k}">${icon(k)}${T.kinds[k]}</button>`).join('') + `<button type="button" data-set="hard">${icon('many')}${T.sets.hard[0]}</button>`;
  }
  const choose = b => { S.pick = b.dataset.set ? { type: 'set', name: b.dataset.set } : { type: 'one', id: b.dataset.id, kind: b.dataset.k }; composer(); };
  $('quick').onclick = e => { const b = e.target.closest('button'); if (b) { choose(b); go(); } };

  // ---- menus that open up or down, wherever there is room
  const menu = $('menu'); let opener = null;
  const item = (attrs, svg, a, b, cur) => `<button type="button" ${attrs}${cur == null ? ' role="menuitem"' : ` role="menuitemradio" aria-checked="${cur}"`}>${svg}<span><b>${a}</b>${b ? `<small>${b}</small>` : ''}</span>${cur == null ? '' : icon('tick', 'cur')}</button>`;
  const MENUS = {
    addBtn: () => Object.entries(T.add).map(([k, [a, b]]) => item(`data-add="${k}"`, icon(k), a, b)).join(''),
    pickBtn: () => {
      const p = S.pick, one = (id, k) => item(`data-id="${id}" data-k="${k}"`, icon(k), T.kinds[k], '', p.type === 'one' && p.id === id && p.kind === k), set = (k, a, b) => item(`data-set="${k}"`, icon(k === 'mine' ? 'mine' : 'many'), a, b, p.type === 'set' && p.name === k);
      const mine = p.type === 'one' && p.kind === 'mine' ? item('data-keep="1"', icon('mine'), esc(p.id), '', true) : '', files = S.files.length > 1 ? set('mine', esc(S.fileName || T.sets.mine[0]), T.allIn(S.files.length)) : '';
      return (mine || files ? `<h4>${T.gMine}</h4>` + files + mine : '') + `<h4>${T.gOne}</h4><div class="pair">` + PEOPLE.map(q => one(...q)).join('') + '</div>' + `<h4>${T.gMany}</h4><div class="pair">` + ['own', 'hard', 'kit'].map(k => set(k, ...T.sets[k])).join('') + '</div>';
    },
    whatBtn: () => { const row = k => `<button type="button" role="menuitemcheckbox" data-w="${k}" aria-checked="${S.what.has(k)}"><span class="tickbox">${icon('tick')}</span><span><b>${T.tricks[k][0]}</b><small>${T.tricks[k][1]}</small></span></button>`; return `<p>${T.whatHead}</p><h4>${T.gSame}</h4><div class="pair">${SAME.map(row).join('')}</div><h4>${T.gLess}</h4><div class="pair">${LESS.map(row).join('')}</div>`; }
  };
  function openMenu(b) {
    if (opener === b) return closeMenu(); closeMenu(); opener = b; b.setAttribute('aria-expanded', 'true');
    menu.innerHTML = MENUS[b.id](); menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', b.getAttribute('aria-label') || b.textContent); menu.className = 'menu' + ({ pickBtn: ' wide', whatBtn: ' wide what' }[b.id] || ''); menu.style.maxHeight = ''; menu.hidden = false; menu.scrollTop = 0;
    const r = b.getBoundingClientRect(), up = r.top - 70, down = innerHeight - r.bottom - 18, h = menu.scrollHeight + 4, above = down < Math.min(h, 420) && up > down;
    menu.style.maxHeight = Math.min(h, above ? up : down) + 'px'; menu.style.left = clamp(r.left - 6, 10, innerWidth - menu.offsetWidth - 10) + 'px'; menu.style.top = above ? 'auto' : r.bottom + 8 + 'px'; menu.style.bottom = above ? innerHeight - r.top + 8 + 'px' : 'auto';
    (menu.querySelector('[role=menuitemradio][aria-checked=true]') || menu.querySelector('button')).focus({ preventScroll: false });
  }
  function closeMenu(back) { if (!opener) return; const b = opener; opener = null; b.setAttribute('aria-expanded', 'false'); menu.hidden = true; if (back) b.focus(); }
  for (const id of Object.keys(MENUS)) { $(id).onclick = () => openMenu($(id)); $(id).addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (opener !== $(id)) openMenu($(id)); } }); }
  menu.onkeydown = e => {
    const all = [...menu.querySelectorAll('button')], i = all.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to != null) { e.preventDefault(); all[(to + all.length) % all.length].focus(); } else if (e.key === 'Escape') { e.stopPropagation(); closeMenu(true); } else if (e.key === 'Tab') closeMenu(true);
  };
  menu.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.w) { const k = b.dataset.w; S.what.has(k) ? S.what.delete(k) : S.what.add(k); composer(); closeMenu(true); go(); return; }
    closeMenu(true); if (b.dataset.add) return ADD[b.dataset.add](); if (!b.dataset.keep) choose(b);
  };
  document.addEventListener('pointerdown', e => { if (opener && !menu.contains(e.target) && !opener.contains(e.target)) closeMenu(); });
  addEventListener('resize', () => closeMenu());

  // ---------------------------------------------------------------- your own data
  const current = () => S.pick.type === 'one' ? caseOf(S.pick) : S.run && S.run.type === 'one' ? S.run.c : caseOf({ id: PEOPLE[0][0] });
  const exampleCases = () => [PEOPLE[0], PEOPLE[1], PEOPLE[5]].map(([id], i) => ({ ...unpack(window.PF_SETS.own.find(r => r[0] === id)), case_id: 'EXAMPLE-' + (i + 1) }));
  const ADD = {
    upload: () => $('file').click(), table: openTable, example: () => data('own').then(() => download('example.jsonl', exampleCases().map(c => JSON.stringify(c)).join('\n') + '\n', 'application/x-ndjson')),
    fill: () => data('own').then(() => { $('box').value = JSON.stringify(current()); grow(); $('box').focus(); $('box').setSelectionRange(0, 0); $('box').scrollTop = 0; }), format: () => { $('format').scrollIntoView({ block: 'center' }); }
  };
  const say = e => typeof T.err[e.code] === 'function' ? T.err[e.code](e) : T.err[e.code];
  /** Checks pasted or uploaded text and makes it the thing to run. Returns true if at least one person can be run. */
  function take(text, name) {
    if (!name && !/^\s*[[{]/.test(text)) { S.report = { plain: true }; report(); return false; }
    const { cases, errors } = PF.parse(text), good = [], list = [], ids = new Set();
    cases.forEach((c, i) => {
      const id = c && typeof c.case_id === 'string' && c.case_id ? c.case_id : '#' + (i + 1), bad = PF.check(c);
      if (ids.has(id)) bad.push({ code: 'dup', stop: false }); ids.add(id); list.push({ id, bad });
      if (!bad.some(b => b.stop)) good.push({ ...c, case_id: id });
    });
    S.report = { errors, list, n: good.length, id: good[0] && good[0].case_id, name };
    if (good.length) { S.files = good; S.fileName = name || ''; fileNo++; delete reads.mine; S.pick = good.length > 1 ? { type: 'set', name: 'mine' } : { type: 'one', kind: 'mine', id: good[0].case_id, c: good[0] }; composer(); }
    report(); return good.length > 0;
  }
  function report() {
    const R = S.report, box = $('report'); if (!R) { box.innerHTML = ''; return; }
    const link = `<a class="link" href="#format">${T.seeFormat}</a>`;
    if (R.plain) { box.innerHTML = `<div class="bad">${T.notData} ${link}</div>`; return; }
    const stops = R.errors.map(e => T.err.json(e.line, esc(e.why))), soft = [];
    for (const { id, bad } of R.list) { const hard = bad.filter(b => b.stop), line = t => `<b>${esc(id)}</b>: ${esc(t)}`; for (const b of hard.slice(0, 3)) stops.push(line(say(b))); if (hard.length > 3) stops.push(line(T.err.moreErr(hard.length - 3))); for (const b of bad) if (!b.stop) soft.push(line(say(b))); }
    const cut = a => `<ul>${a.slice(0, 5).map(x => `<li>${x}</li>`).join('')}${a.length > 5 ? `<li>${T.err.moreErr(a.length - 5)}</li>` : ''}</ul>`;
    box.innerHTML = (R.n ? `<b>${R.n === 1 ? T.loadedOne(esc(R.id)) : T.loadedMany(R.n, esc(R.name || ''))}</b>` : !stops.length ? `<div class="bad">${T.err.nothing}</div>` : '') + (stops.length ? `<div class="bad"><b>${R.n ? T.skipped : T.stops}</b>${cut(stops)}${link}</div>` : '') + (soft.length ? `<details><summary>${T.warns(soft.length)}</summary>${cut(soft)}</details>` : '');
  }
  async function readFile(f) { if (f) { closeMenu(); take(await f.text(), f.name); if (S.run) $('report').scrollIntoView({ block: 'nearest' }); $('go').focus({ preventScroll: true }); } }
  $('file').onchange = e => { readFile(e.target.files[0]); e.target.value = ''; };
  const hasFile = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files'), zone = $('dropzone');
  addEventListener('dragenter', e => { if (hasFile(e)) { e.preventDefault(); zone.hidden = false; } });
  addEventListener('dragover', e => { if (hasFile(e)) e.preventDefault(); });
  zone.addEventListener('dragleave', () => { zone.hidden = true; });
  addEventListener('drop', e => { if (hasFile(e)) { e.preventDefault(); zone.hidden = true; readFile(e.dataTransfer.files[0]); } });

  // ---------------------------------------------------------------- run
  async function go(opts) {
    if (busy) { again = true; return; } const text = $('box').value.trim();
    if (text) { if (!take(text, '')) { $('box').focus(); return; } $('box').value = ''; grow(); } else if (S.report && !S.report.n) S.report = null;
    busy = true; $('go').disabled = true; closeMenu(); hideTip();
    try {
      if (!model) { $('report').textContent = T.loading; await ready(); } report();
      const p = S.pick, first = !S.run; if (S.run) keepPast();
      S.run = { type: p.type, pick: { ...p }, what: new Set(S.what), set: { ...S.set } }; S.month = S.tryEmi = null; S.filter = 'all'; S.removed = new Set();
      run$.dataset.state = 'busy'; $('result').hidden = false; $('one').hidden = $('many').hidden = true; asked(); $('stBig').textContent = ''; accuracy(); $('stScore').hidden = true; $('stSub').textContent = ''; $('stLabel').textContent = p.type === 'one' ? T.income : T.score;
      if (!(opts && opts.stay)) scrollTo({ top: 0, behavior: first || calm.matches ? 'instant' : 'smooth' });
      dots.size(); dots.storm(spot()); await wait(calm.matches ? 0 : 420);
      if (p.type === 'one') { S.run.c = caseOf(p); compute(); } else { S.run.rows = await readSet(p.name, S.run.what, (a, b) => { $('stSub').textContent = T.reading(a, b); }); }
      run$.dataset.state = 'done'; draw(true); S.report = null; report(); if (!(opts && opts.stay)) $('stage').focus({ preventScroll: true });
    } catch (e) { console.error(e); S.run = null; run$.dataset.state = 'home'; $('result').hidden = true; dots.wave(); $('report').innerHTML = `<div class="bad">${T.failed}</div>`; }
    finally { busy = false; $('go').disabled = false; if (again) { again = false; go(); } }
  }
  function keepPast() { const r = S.run; if (!r.head) return; S.past = S.past.filter(q => q.key !== r.head.key); S.past.unshift(r.head); S.past.length = Math.min(5, S.past.length); }
  function clear() {
    S.run = null; now = null; S.past = []; S.what.clear(); S.removed.clear(); S.report = null; $('box').value = ''; grow(); report(); composer(); hideTip();
    run$.dataset.state = 'home'; $('result').hidden = true; scrollTo({ top: 0 }); dots.size(); dots.wave(); $('pickBtn').focus({ preventScroll: true });
  }
  $('clear').onclick = clear;
  const describe = r => [pickLabel(r.pick), ...[...r.what].map(k => T.tricks[k][0]), ...(isDefault(r.set) ? [] : [T.setChanged])].join(' + ');
  const asked = () => { $('asked').textContent = describe(S.run) + (S.removed.size ? ' + ' + T.leftOut(S.removed.size) : ''); };

  /** One person: reads the statement with the changes and the left-out payments of this run. */
  function compute() {
    const R = S.run, all = R.c.transactions, kept = all.filter(t => !S.removed.has(t)), base = wrap(R.c.case_id, kept), truth = truthOf(R.c);
    const log = {}, r0 = PF.read(base, model), d0 = PF.decide(r0, model, R.set), c = R.what.size ? wrap(R.c.case_id, change(kept, R.what, truth || d0.income, log)) : base, r = R.what.size ? PF.read(c, model) : r0, d = PF.decide(r, model, R.set);
    const moved = R.what.size || S.removed.size || !isDefault(R.set), was = moved ? PF.decide(S.removed.size ? PF.read(R.c, model) : r0, model) : null;
    now = { c, r, d, was, truth, log };
  }
  function draw(fresh) {
    if (!S.run || run$.dataset.state !== 'done') return; const person = S.run.type === 'one';
    $('one').hidden = !person; $('many').hidden = person; asked(); person ? drawOne() : drawMany(fresh); drawPast();
  }
  const head = (key, text, b) => { S.run.head = { key, text, b, pick: S.run.pick, what: S.run.what, set: S.run.set }; };
  function drawPast() {
    $('past').hidden = !S.past.length;
    $('pastList').innerHTML = S.past.map((p, i) => `<div class="row"><span>${esc(describe(p))}</span><b>${p.b(T)}</b><button type="button" class="link" data-p="${i}">${T.run}</button></div>`).join('');
  }
  $('pastList').onclick = e => { const p = S.past[e.target.dataset.p]; if (!p) return; S.pick = { ...p.pick }; S.what = new Set(p.what); S.set = { ...p.set }; composer(); go(); };
  $('print').onclick = () => print();

  // ---------------------------------------------------------------- the answer for one person
  /** The badge under the big number. Without a known true income there is nothing to compare with, so no badge. */
  function accuracy(name, v) { $('stAcc').hidden = v == null; $('stAcc').innerHTML = v == null ? '' : `${name}<b>${v}%</b>`; }
  /** Beside one person's answer: the official score of the model, with the settings of this run, on our 100 cases. */
  async function modelScore() {
    const R = S.run, b = $('stScore'), q = await readSet('own', new Set(), () => {}); if (S.run !== R || run$.dataset.state !== 'done') return;
    b.innerHTML = `${T.modelScore}<b>${plain(PF.score(q.map(x => answer(x, R.set))).score)}/100</b>`; b.title = T.modelScoreHelp; b.hidden = false;
  }
  $('stScore').onclick = () => { S.pick = { type: 'set', name: 'own' }; S.what.clear(); composer(); go(); };
  let liveTimer = 0;
  function drawOne() {
    const { c, r, d, truth } = now, n = PF.byMonth(c).length;
    $('stLabel').textContent = T.income; showBig(rs(d.income)); accuracy(T.accIncome, truth && Math.max(0, 100 - Math.abs(Math.round(100 * (d.income / truth - 1))))); $('stSub').textContent = (now.was ? T.subWas(rs(now.was.income)) + ' ' : '') + (truth ? T.subTruth(rs(truth), Math.round(100 * (d.income / truth - 1))) : T.subMonths(n));
    $('fMax').textContent = rs(d.max); $('sMax').textContent = T.maxs(Math.round(100 * d.share)); $('fLower').textContent = rs(d.lower); $('fEmi').textContent = rs(d.emi); $('sEmi').textContent = T.emis(r.loans.length);
    clearTimeout(liveTimer); liveTimer = setTimeout(() => { $('live').textContent = `${T.income} ${rs(d.income)}. ${T.max} ${rs(d.max)}.`; }, 700);
    const [inc, emi] = [d.income, d.max]; head(S.run.pick.id + [...S.run.what] + JSON.stringify(S.run.set), '', t => `${rs(inc)}, ${t.segNew} ${rs(emi)}`);
    modelScore(); diff(); reasons(); bars(); credits(); timeline(); range(); budget();
  }
  /** What each "What if" did to this statement, and what the model made of it. */
  function did() {
    const { log, r } = now; return [...S.run.what].map(k => {
      const v = log[k]; let text = T.didNone;
      if (v && ['loan', 'bounce', 'refund'].includes(k)) { const set = new Set(v), aside = r.used.filter(u => set.has(u.t) && !u.ok).length; text = T.did[k](v.length, rs(PF.fsum(v.map(t => t.amount)))) + ' ' + (aside === v.length ? T.asideAll : aside ? T.asideSome(aside, v.length) : T.asideNo); }
      else if (v && !(k === 'stop' && !v[1])) text = { blind: () => T.did.blind(v[0]), peak: () => T.did.peak(mon(v[0], 1), rs(v[1]), rs(v[2])), last: () => T.did.last(mon(v[0], 1), v[1], v[2]), stop: () => T.did.stop(mon(v[0], 1), v[1]), cash: () => T.did.cash(v[0], rs(v[1])) }[k]();
      return `<li><b>${T.tricks[k][0]}.</b> ${text}</li>`;
    }).join('');
  }
  function diff() {
    const { d, was, truth } = now; $('diff').hidden = !was; $('did').innerHTML = did(); $('did').hidden = !S.run.what.size; if (!was) return;
    const p = Math.abs(d.income / was.income - 1), mostly = ['cash', 'last', 'stop', 'peak', 'blind', 'refund', 'loan', 'bounce'].find(k => S.run.what.has(k));
    $('diffSay').textContent = p < .08 ? T.vHold : T.vMove(Math.round(100 * p)) + (mostly && !S.removed.size && isDefault(S.run.set) ? ' ' + T.vWhy[mostly] : '');
    const line = (title, a, b, lo, hi) => {
      const far = Math.max(a, b, hi || 0) * 1.12, x = v => 100 * v / far, z = hi ? `<i class="zone" style="left:${x(lo)}%;width:${x(hi) - x(lo)}%"></i>` : '', word = v => hi ? v > hi ? T.highs : v < lo ? T.lows : T.fits : '';
      const row = (name, v, old) => `<span>${name}</span><div class="ln">${z}<i class="at${old ? ' was' : ''}" style="left:${x(v)}%"></i></div><div class="v"><b>${rs(v)}</b>${hi ? `<small>${word(v)}</small>` : ''}</div>`;
      return `<h4>${title}</h4>${row(T.before, a, 1)}${row(T.after, b)}`;
    };
    $('diffRows').innerHTML = `<div class="cmp">${line(T.income, was.income, d.income)}${line(T.max, was.max, d.max, truth && .2 * truth, truth && .4 * truth)}</div>`;
    $('diffNote').textContent = truth ? T.zone(rs(.2 * truth), rs(.4 * truth)) : '';
  }
  function reasons() {
    const { c, d } = now, tx = c.transactions, names = monthsOf(tx), from = tx.reduce((m, t) => t.date < m ? t.date : m, '9'), to = tx.reduce((m, t) => t.date > m ? t.date : m, '0'), last = names[names.length - 1], tot = d.emi + d.max;
    const gap = (+last.slice(0, 4) - +names[0].slice(0, 4)) * 12 + +last.slice(5) - +names[0].slice(5) + 1 - names.length;
    $('why').innerHTML = `<p>${T.rule([Math.round(100 * d.share), Math.round(100 * S.run.set.cap)], rs(d.max))}</p><p>${d.emi ? T.tot(rs(d.emi), rs(tot), Math.round(100 * tot / d.income)) : T.noemi}</p>` + (tot > .5 * d.income + 1 ? `<p class="warn">${T.half(rs(Math.max(0, .5 * d.income - d.emi)))}</p>` : '');
    const sure = [T.cov(names.length, day(from), day(to))];
    if (names.length === 1) sure.push(T.oneM); if (+to.slice(8) < 25) sure.push(T.stopM(day(to))); if (gap) sure.push(T.gap(gap)); if (names.length > 1) sure.push(names.length < 5 ? T.few : T.good); if (d.through) sure.push(T.throughNote);
    sure.push(T.cash, T.profit); $('sure').innerHTML = sure.map(x => `<li>${x}</li>`).join('');
    $('loans').innerHTML = now.r.loans.length ? now.r.loans.map(l => `<p><b>${rs(l.a)}</b> ${T.paid} ${l.d.map(dayM).join(', ')}</p>`).join('') : `<p>${T.noLoan}</p>`;
  }

  // ---- money each month
  function bars() {
    const { c, r, d } = now, names = monthsOf(c.transactions), sums = names.map(k => [true, false].map(ok => PF.fsum(r.used.filter(u => u.ok === ok && u.t.date.startsWith(k)).map(u => u.t.amount)))), top = Math.max(1, d.income * 1.15, ...sums.map(s => s[0] + s[1])), H = 172;
    if (S.month && !names.includes(S.month)) S.month = null; const box = $('bars'); box.classList.toggle('pick', !!S.month);
    box.innerHTML = names.map((k, i) => `<button type="button" data-m="${k}" aria-pressed="${S.month === k}" aria-label="${mon(k, 1)}: ${rs(sums[i][0])} ${T.kw}, ${rs(sums[i][1])} ${T.ko}"><em>${short(sums[i][0] + sums[i][1])}</em>${sums[i][1] ? `<i class="o" style="height:${H * sums[i][1] / top}px"></i>` : ''}<i class="w" style="height:${H * sums[i][0] / top}px"></i><small>${mon(k, names.length < 5)}</small></button>`).join('') + `<hr style="bottom:${28 + H * d.income / top}px">`;
  }
  $('bars').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; S.month = S.month === b.dataset.m ? null : b.dataset.m; for (const q of $('bars').querySelectorAll('[data-m]')) q.setAttribute('aria-pressed', q.dataset.m === S.month); $('bars').classList.toggle('pick', !!S.month); credits(); timeline(); };
  $('bars').onpointermove = e => { const b = e.target.closest('[data-m]'); if (!b) return hideTip(); const s = now.r.used.filter(u => u.t.date.startsWith(b.dataset.m)), f = ok => PF.fsum(s.filter(u => u.ok === ok).map(u => u.t.amount)); showTip(`<b>${mon(b.dataset.m, 1)}</b><span>${rs(f(true))} ${T.kw}</span><span>${rs(f(false))} ${T.ko}</span>`, e.clientX, e.clientY); };
  $('bars').onpointerleave = hideTip;

  // ---- which money counted
  function credits() {
    const { r, d } = now, list = S.run.c.transactions, changed = S.run.what.size > 0, rows = r.used.map(u => ({ t: u.t, ok: u.ok, why: u.why, src: changed ? null : u.t })); for (const t of S.removed) rows.push({ t, gone: true, src: t });
    const seen = rows.filter(x => (!S.month || x.t.date.startsWith(S.month)) && (S.filter === 'all' || (S.filter === 'work' ? x.ok : !x.ok))).sort((a, b) => b.t.amount - a.t.amount || (a.t.date < b.t.date ? -1 : 1));
    for (const b of $('filter').children) b.setAttribute('aria-pressed', b.dataset.f === S.filter);
    $('credits').innerHTML = (S.month ? `<p class="small">${mon(S.month, 1)}, <button type="button" class="link" id="allM">${T.allMonths}</button></p>` : '') + (seen.length ? `<table><thead><tr><th>${T.when}</th><th>${T.what}</th><th class="r">${T.amt}</th><th class="r">${changed ? '' : T.leave}</th></tr></thead><tbody>` + seen.map(x => {
      const why = x.gone ? T.left : x.why ? T[x.why] : x.t.amount > 1.2 * d.income ? T.bigOne : '';
      return `<tr class="${x.gone ? 'gone' : ''}"><td class="nw">${dayM(x.t.date)}</td><td><i class="${x.ok ? 'solid' : 'hatch'}"></i>${esc(x.t.narration) || '–'}<small>${esc(x.t.mode)}${why ? ': ' + why : ''}</small></td><td class="r">${rs(x.t.amount)}</td><td class="r">${x.src ? `<label class="hit"><span class="sr">${T.leave} ${rs(x.t.amount)}</span><input type="checkbox" data-r="${list.indexOf(x.src)}"${x.gone ? ' checked' : ''}></label>` : ''}</td></tr>`;
    }).join('') + '</tbody></table>' : `<p>${T.none}</p>`);
    $('restore').hidden = !S.removed.size;
  }
  $('filter').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { S.filter = b.dataset.f; credits(); } };
  $('credits').onclick = e => { if (e.target.id === 'allM') { S.month = null; bars(); credits(); timeline(); } };
  $('credits').onchange = e => {
    const list = S.run.c.transactions, t = list[+e.target.dataset.r]; if (!t) return; e.target.checked ? S.removed.add(t) : S.removed.delete(t);
    if (!list.some(q => q.direction === 'credit' && !S.removed.has(q))) S.removed.delete(t);
    const y = $('credits').scrollTop, i = e.target.dataset.r; compute(); draw(); $('credits').scrollTop = y; const k = $('credits').querySelector(`[data-r="${i}"]`); if (k) k.focus({ preventScroll: true });
  };
  $('restore').onclick = () => { S.removed.clear(); compute(); draw(); };

  // ---- every payment, by date and size
  const svgText = (x, y, s, anchor, cls) => `<text x="${x}" y="${y}" text-anchor="${anchor || 'middle'}" class="${cls || ''}">${s}</text>`;
  const nice = (max, n) => { const raw = max / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(k => k * p >= raw) * p; return Array.from({ length: Math.floor(max / s) + 1 }, (_, i) => i * s); };
  function timeline() {
    const svg = $('lineSvg'), W = svg.clientWidth, H = 226; if (!W || !now) return; const { c, r } = now, tx = c.transactions, days = tx.map(t => num(t.date)), a = Math.min(...days), b = Math.max(a + 27, ...days), L = 46, R = W - 8, B = H - 44, top = PF.big(r.used.map(u => u.t.amount)) * 1.08;
    const x = v => L + (R - L) * (v - a) / (b - a), y = v => B - (B - 10) * Math.sqrt(v / top), ticks = [.05, .25, 1].map(k => { const v = k * top / 1.08, p = 10 ** Math.floor(Math.log10(v)); return Math.floor(v / p) * p; });
    let s = `<path d="M${L} ${B}H${R}" stroke="var(--ink)" stroke-width="1.5"/>` + [...new Set(ticks)].map(v => `<path d="M${L} ${y(v)}H${R}" stroke="var(--line)" stroke-width="1.5"/>` + svgText(L - 8, y(v) + 5, short(v), 'end')).join('');
    for (const k of monthsOf(tx)) { const p = Math.max(a, num(k + '-01')), q = Math.min(b, num(iso(new Date(+k.slice(0, 4), +k.slice(5), 0)))); if (p > a) s += `<path d="M${x(p)} ${B}v6" stroke="var(--ink)" stroke-width="1.5"/>`; if (x(q) - x(p) > 26) s += svgText((x(p) + x(q)) / 2, H - 6, mon(k), 'middle', S.month === k ? 'strong' : ''); }
    for (const l of r.loans) for (const q of l.d) s += `<path d="M${x(num(q))} ${B + 3}v14" stroke="var(--ink)" stroke-width="3"/>`;
    r.used.map((u, i) => [u, i]).sort((p, q) => q[0].t.amount - p[0].t.amount).forEach(([u, i]) => { const dim = S.month && !u.t.date.startsWith(S.month) ? ' opacity=".15"' : ''; s += `<circle class="pt" data-i="${i}" cx="${x(num(u.t.date)).toFixed(1)}" cy="${y(u.t.amount).toFixed(1)}" r="5" ${u.ok ? 'fill="var(--ink)" stroke="var(--bg)" stroke-width="1.5"' : 'fill="var(--bg)" stroke="var(--ink)" stroke-width="2.2"'}${dim}/>`; });
    svg.innerHTML = s + '<circle id="lineOn" r="9" fill="none" stroke="var(--ink)" stroke-width="2" visibility="hidden"/>'; svg.setAttribute('aria-label', T.lineHelp);
  }
  $('lineSvg').onpointermove = e => {
    const svg = e.currentTarget, b = svg.getBoundingClientRect(); let best = null, far = 30; for (const p of svg.querySelectorAll('.pt')) { const q = Math.hypot(+p.getAttribute('cx') - (e.clientX - b.left), +p.getAttribute('cy') - (e.clientY - b.top)); if (q < far) { far = q; best = p; } }
    const on = $('lineOn'); if (!best) { on.setAttribute('visibility', 'hidden'); return hideTip(); } const u = now.r.used[+best.dataset.i]; on.setAttribute('cx', best.getAttribute('cx')); on.setAttribute('cy', best.getAttribute('cy')); on.setAttribute('visibility', 'visible');
    showTip(`<b>${rs(u.t.amount)}, ${day(u.t.date)}</b><span>${esc(u.t.narration)}</span><span>${u.ok ? T.near : T[u.why]}</span>`, e.clientX, e.clientY);
  };
  $('lineSvg').onpointerleave = () => { hideTip(); const on = $('lineOn'); if (on) on.setAttribute('visibility', 'hidden'); };

  // ---- which incomes does an EMI fit?
  function range() {
    const d = now && now.d, svg = $('rangeSvg'), W = svg.clientWidth; if (!d || !W) return;
    const inp = $('emiTry'), lo = Math.max(50, Math.round(d.income * .05 / 50) * 50), hi = Math.round(d.income * .6 / 50) * 50;
    inp.min = lo; inp.max = Math.max(hi, lo + 50); inp.step = 10; const E = S.tryEmi == null ? d.max : clamp(S.tryEmi, lo, +inp.max); inp.value = E; inp.style.setProperty('--p', 100 * (inp.value - lo) / (inp.max - lo) + '%');
    $('emiOut').textContent = rs(E); $('emiBack').hidden = S.tryEmi == null || Math.abs(E - d.max) < 10; $('emiBack').textContent = T.backTo(rs(d.max));
    const H = 190, B = H - 26, truth = now.truth, a = E / .4, b = E / .2; let far = d.income; while (d.below(far) < .985 && far < 4 * d.income) far *= 1.04;
    far = Math.max(far * 1.02, truth ? truth * 1.1 : 0, d.income * 1.9); const x = v => W * clamp(v / far, 0, 1), M = 150, den = [];
    for (let i = 0; i <= M; i++) { const v = far * i / M, h = d.income * .09; den.push(Math.max(0, d.below(v + h) - d.below(v - h))); }
    const soft = den.map((_, i) => { let s = 0, w = 0; for (let j = -5; j <= 5; j++) if (den[i + j] != null) { const g = 6 - Math.abs(j); s += g * den[i + j]; w += g; } return s / w; }), top = PF.big(soft), y = v => B - (B - 32) * v / top;
    const area = (p, q) => { const i0 = M * p / far, i1 = M * Math.min(q, far) / far; if (i1 <= i0) return ''; const val = i => { const k = Math.floor(i), f = i - k; return soft[k] + ((soft[k + 1] ?? soft[k]) - soft[k]) * f; }; let s = `M${W * i0 / M} ${B}L${W * i0 / M} ${y(val(i0))}`; for (let i = Math.ceil(i0); i < i1; i++) s += `L${W * i / M} ${y(soft[i])}`; return s + `L${W * i1 / M} ${y(val(i1))}L${W * i1 / M} ${B}Z`; };
    svg.innerHTML = `<path d="${area(0, a)}" fill="url(#hatch)" stroke="var(--ink)" stroke-width="1.5"/><path d="${area(a, b)}" fill="var(--ink)"/><path d="${area(b, far)}" fill="var(--mid)"/><path d="M0 ${B}H${W}" stroke="var(--ink)" stroke-width="1.5"/>` + nice(far, W < 520 ? 4 : 6).filter(v => v > 0 && x(v) < W - 26).map(v => `<path d="M${x(v)} ${B}v6" stroke="var(--ink)" stroke-width="1.5"/>` + svgText(x(v), H - 3, short(v))).join('') +
      (truth && !S.removed.size ? `<path d="M${x(truth)} 20V${B}" stroke="var(--bg)" stroke-width="5"/><path d="M${x(truth)} 20V${B}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="4 4"/>` + svgText(clamp(x(truth), 84, W - 84), 13, T.truthMark(rs(truth)), 'middle', 'strong') : '');
    svg.setAttribute('aria-label', `${T.axisIncome}. ${T.rangeHelp}`);
    const over = d.below(a), small = 1 - d.below(b), p1 = Math.round(100 * over), p3 = Math.round(100 * small), edge = (p, v) => v < .005 ? '<1%' : v > .995 ? '>99%' : p + '%';
    $('oHigh').textContent = edge(p1, over); $('oLow').textContent = edge(p3, small); $('oFit').textContent = edge(100 - p1 - p3, 1 - over - small);
  }
  $('emiTry').oninput = e => { S.tryEmi = +e.target.value; range(); };
  $('emiBack').onclick = () => { S.tryEmi = null; range(); $('emiTry').focus(); };

  // ---- where a month's income would go
  function budget() {
    const { d } = now, e = d.emi, n = d.max, all = Math.max(d.income, e + n), left = Math.max(0, d.income - e - n), w = v => 100 * v / all, row = (c, name, v) => `<div><i class="${c}"></i><dt>${name}</dt><dd>${rs(v)}<small>${pct(v / d.income)}</small></dd></div>`, half = w(d.income / 2);
    $('budget').innerHTML = `<div class="bar" role="img" aria-label="${T.segEmi} ${rs(e)}, ${T.segNew} ${rs(n)}, ${T.segLeft} ${rs(left)}">${e ? `<i class="e" style="width:${w(e)}%"></i>` : ''}<i class="n" style="width:${w(n)}%"></i><u style="left:${half}%"><span>${T.halfMark}</span></u></div><dl>${row('hatch', T.segEmi, e)}${row('solid', T.segNew, n)}${row('left', T.segLeft, left)}</dl>`;
  }

  // ---------------------------------------------------------------- many people
  const reads = {};
  async function readSet(name, what, each) {
    if (name !== 'mine') await data(name); const list = name === 'mine' ? S.files.map(c => ({ c, kind: 'other' })) : window.PF_SETS[name].map(r => ({ c: unpack(r), kind: name === 'hard' ? r[0].slice(0, 2) : r[1] || 'kit' }));
    const raw = reads[name] || (reads[name] = new Map()), out = []; let t = 0;
    for (let i = 0; i < list.length;) {
      const t0 = performance.now();
      while (i < list.length && performance.now() - t0 < 14) {
        const { c, kind } = list[i++], truth = truthOf(c); let r0 = raw.get(i), r = r0, k = c;
        if (!r0) { r0 = r = PF.read(c, model); raw.set(i, r0); }
        if (what.size) { k = wrap(c.case_id, change(c.transactions, what, truth || PF.decide(r0, model).income)); r = PF.read(k, model); }
        out.push({ id: c.case_id, kind, months: monthsOf(k.transactions).length, truth, c, r, r0, m0: monthsOf(c.transactions).length });
      }
      t += performance.now() - t0; each(out.length, list.length); await wait();
    }
    out.ms = t; return out;
  }
  const answer = (q, set, orig) => { const d = PF.decide(orig ? q.r0 : q.r, model, set), two = v => +v.toFixed(2); return { q, id: q.id, kind: q.kind, months: orig ? q.m0 : q.months, truth: q.truth, income: two(d.income), lower: two(d.lower), emi: two(d.emi), max: two(d.max) }; };
  const grade = r => r.max > .4 * r.truth ? 'hi' : r.max < .2 * r.truth ? 'lo' : 'ok', word = r => ({ ok: T.fits, hi: T.highs, lo: T.lows })[grade(r)];
  const fact = (key, a, b, c) => `<div${key ? ' class="key"' : ''}><h3>${a}</h3><b>${b}</b><span>${c}</span></div>`;
  function drawMany(fresh) {
    const R = S.run, name = R.pick.name, all = R.rows.map(q => answer(q, R.set)), known = all.length > 0 && all.every(r => r.truth); rows = all; const n = all.length, time = T.time(n, (R.rows.ms / 1000).toFixed(1));
    $('charts').hidden = !known; $('manyFacts').hidden = !known; $('stLabel').textContent = known ? T.score : T.readN;
    const notes = [!isDefault(R.set) || R.what.size ? '' : T[name + 'Note'], time]; list();
    if (!known) { showBig(String(n)); $('stSub').textContent = T.noTruth; $('manyNote').textContent = time; head(name + fileNo + [...R.what] + JSON.stringify(R.set), '', t => t.pastRead(n)); return; }
    const s = PF.score(all), v = plain(s.score), ok = all.filter(r => grade(r) === 'ok').length, err = all.map(r => Math.abs(r.income / r.truth - 1)).sort((a, b) => a - b), held = all.filter(r => r.truth >= r.lower).length;
    showBig(v); accuracy(T.fFit, plain(100 * ok / n)); const moved = !isDefault(R.set) || R.what.size, was = moved ? plain(PF.score(R.rows.map(q => answer(q, PF.DEFAULTS, true))).score) : '';
    $('stSub').textContent = moved ? T.scoreWas(was) : time; if (!moved) notes.pop(); $('manyNote').textContent = notes.filter(Boolean).join(' ');
    $('manyFacts').innerHTML = fact(1, T.fFit, plain(100 * ok / n) + '%', T.fFitS(ok, n)) + fact(0, T.fErr, pct(err[Math.floor((n - 1) / 2)]), T.fErrS(err.filter(e => e <= .2).length, n)) + fact(0, T.fLow, T.of(held, n), T.fLowS);
    clearTimeout(liveTimer); liveTimer = setTimeout(() => { $('live').textContent = `${T.score}: ${v}.`; }, 700);
    head(name + fileNo + [...R.what] + JSON.stringify(R.set), '', t => t.pastScore(v));
    plot(fresh); hist(); lost(s); kinds();
  }
  function plot(fresh) {
    const svg = $('plot'), W = svg.clientWidth, H = 360; if (!W || !rows.length || !rows[0].truth) return; const L = 52, R = W - 10, t = 12, B = H - 46, v = rows.flatMap(r => [r.truth, r.income]), a = Math.log(Math.min(...v) * .88), b = Math.log(PF.big(v) * 1.12), x = k => L + (R - L) * (Math.log(k) - a) / (b - a), y = k => B - (B - t) * (Math.log(k) - a) / (b - a);
    const ticks = [1e3, 2e3, 5e3, 1e4, 2e4, 4e4, 8e4, 1.6e5, 3.2e5].filter(k => Math.log(k) > a && Math.log(k) < b), lo = Math.exp(a), hi = Math.exp(b), id = 'plotClip';
    const mark = { ok: '<circle r="5.5" fill="var(--ink)" stroke="var(--bg)" stroke-width="1.5"/>', lo: '<circle r="5" fill="var(--bg)" stroke="var(--ink)" stroke-width="2.2"/>', hi: '<path d="M0-8 7.5 5.500h-15z" fill="var(--ink)" stroke="var(--bg)" stroke-width="1.5"/>' };
    svg.innerHTML = `<clipPath id="${id}"><rect x="${L}" y="${t}" width="${R - L}" height="${B - t}"/></clipPath><g clip-path="url(#${id})"><path d="M${x(lo)} ${y(lo * 1.2)}L${x(hi)} ${y(hi * 1.2)}V${y(hi * .8)}L${x(lo)} ${y(lo * .8)}Z" fill="var(--soft)"/><path d="M${x(lo)} ${y(lo)}L${x(hi)} ${y(hi)}" stroke="var(--ink)" stroke-width="1.5"/></g><path d="M${L} ${t}V${B}H${R}" stroke="var(--ink)" stroke-width="1.5"/>` + ticks.map(k => svgText(x(k), B + 19, short(k)) + svgText(L - 7, y(k) + 5, short(k), 'end')).join('') + svgText((L + R) / 2, H - 5, T.plotX) + svgText(L + 10, t + 12, '↑ ' + T.plotY, 'start') +
      rows.map((r, i) => `<g class="pt" data-i="${i}" transform="translate(${x(r.truth).toFixed(1)} ${y(r.income).toFixed(1)})"><circle r="13" fill="transparent"/>${mark[grade(r)]}</g>`).join('');
    svg.setAttribute('aria-label', T.plotHelp); if (fresh === true && !calm.matches) svg.querySelectorAll('[data-i]').forEach((n, i) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 200 + i * 6, fill: 'backwards' }));
  }
  function hist() {
    const svg = $('hist'), W = svg.clientWidth, H = 360; if (!W || !rows.length || !rows[0].truth) return; const L = 6, R = W - 6, B = H - 46, step = .05, n = 13, bin = Array(n).fill(0); for (const r of rows) bin[Math.min(n - 1, Math.floor(r.max / r.truth / step + 1e-9))]++;
    // the limits themselves fit: exactly 20% and exactly 40%
    const top = Math.max(1, ...bin), w = (R - L) / n, y = v => B - (B - 46) * v / top, x = k => L + w * k;
    svg.innerHTML = `<rect x="${x(4)}" y="20" width="${4 * w}" height="${B - 20}" fill="var(--soft)"/>` + svgText(x(6), 14, T.fits, 'middle', 'strong') + svgText(x(2), 14, T.lows) + svgText(x(10.5), 14, T.highs) + bin.map((v, k) => v ? `<g class="bin" data-k="${k}"><rect x="${x(k)}" y="20" width="${w}" height="${B - 20}" fill="transparent"/><path d="M${x(k) + 2} ${B}V${y(v) + 5}q0-5 5-5H${x(k + 1) - 7}q5 0 5 5V${B}Z" fill="${k >= 4 && k < 8 ? 'var(--ink)' : 'url(#hatch)'}" stroke="var(--ink)" stroke-width="1.5"/>${svgText(x(k + .5), y(v) - 6, v, 'middle', 'strong')}</g>` : '').join('') +
      `<path d="M${L} ${B}H${R}" stroke="var(--ink)" stroke-width="1.5"/>` + [0, .2, .4, .6].map(v => svgText(x(v / step), B + 19, pct(v), v ? 'middle' : 'start')).join('') + svgText((L + R) / 2, H - 5, T.histX); svg.setAttribute('aria-label', T.histHelp);
  }
  $('hist').onpointermove = e => { const g = e.target.closest('[data-k]'); if (!g) return hideTip(); const k = +g.dataset.k, v = rows.filter(r => Math.min(12, Math.floor(r.max / r.truth / .05 + 1e-9)) === k).length; showTip(`<b>${T.people(v)}</b><span>${k === 12 ? '60%+' : `${5 * k}–${5 * k + 5}%`}</span>`, e.clientX, e.clientY); };
  $('hist').onpointerleave = hideTip;
  function lost(s) {
    const cost = { over: 300 * s.over, under: 100 * s.under, cover: 100 * Math.max(0, .9 - s.cover), drop: 100 * s.drop }, keys = Object.keys(cost), all = PF.fsum(Object.values(cost));
    $('parts').innerHTML = `<div class="scorebar" role="img" aria-label="${T.kept} ${plain(s.score)}"><i class="s" style="width:${s.score}%"></i>${keys.filter(k => cost[k] > .04).map(k => `<i class="x" style="width:${cost[k] * (100 - s.score) / Math.max(all, 1e-9)}%"></i>`).join('')}</div>` + (all < .05 ? `<p>${T.lostNone}</p>` : '') + keys.map(k => `<div class="part"><b>${T.sc[k]}</b><strong>${cost[k] < .05 ? '0' : T.pts(plain(cost[k]))}</strong><small>${T.scHow[k](plain(100 * s[k]))}</small></div>`).join('');
  }
  function kinds() {
    const by = new Map(); for (const r of rows) { const k = by.get(r.kind) || [0, 0]; k[1]++; if (grade(r) === 'ok') k[0]++; by.set(r.kind, k); }
    $('kinds').innerHTML = [...by].sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]).map(([k, [a, n]]) => `<div class="kind"><span>${T.kinds[k] || k}</span><div class="t"><i style="width:${100 * a / n}%"></i></div><span class="r">${T.of(a, n)}</span></div>`).join('');
  }
  function list() {
    const known = rows.length && rows.every(r => r.truth), sorted = rows.map((r, i) => [r, i]); if (known) sorted.sort((a, b) => (grade(a[0]) === 'ok') - (grade(b[0]) === 'ok'));
    $('tList').innerHTML = `<table><thead><tr><th>${T.person}</th>${known ? `<th class="r">${T.trueI}</th>` : ''}<th class="r">${T.est}</th><th class="r">${T.segNew}</th></tr></thead><tbody>` + sorted.slice(0, 300).map(([r, i]) => `<tr><td><button type="button" class="link" data-i="${i}">${esc(r.id)}</button>${known ? `<small>${word(r)}</small>` : ''}</td>${known ? `<td class="r">${rs(r.truth)}</td>` : ''}<td class="r">${rs(r.income)}</td><td class="r">${rs(r.max)}</td></tr>`).join('') + '</tbody></table>';
  }
  const openRow = e => { const g = e.target.closest('[data-i]'), r = g && rows[+g.dataset.i]; if (!r) return; hideTip(); S.pick = { type: 'one', kind: 'mine', id: r.id, c: r.q.c }; composer(); go(); };
  $('plot').onclick = openRow; $('tList').onclick = openRow;
  $('plot').onpointermove = e => { const g = e.target.closest('[data-i]'); if (!g) return hideTip(); const r = rows[+g.dataset.i]; showTip(`<b>${esc(r.id)}, ${T.kinds[r.kind] || ''}</b><span>${T.truthMark(rs(r.truth))}</span><span>${T.est} ${rs(r.income)}</span><span>${T.segNew} ${rs(r.max)}: ${word(r)}</span>`, e.clientX, e.clientY); };
  $('plot').onpointerleave = hideTip;
  $('dl').onclick = () => { const q = s => /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; download('predictions.csv', 'case_id,stable_monthly_income,income_lower_bound,existing_emi,max_emi\r\n' + rows.map(r => [q(r.id), r.income, r.lower, r.emi, r.max].map(v => typeof v === 'number' ? v.toFixed(2) : v).join(',')).join('\r\n') + '\r\n', 'text/csv'); };

  // ---------------------------------------------------------------- settings window
  const RANGE = { over: [1, 6, .5, v => v + '×'], stretch: [1, 2, .05, v => v.toFixed(2)], cap: [.2, .6, .01, pct], margin: [.5, 1, .05, pct], through: [.4, 1, .05, pct] };
  let previewOf = null, riskAt = null;
  function sliders() {
    $('sliders').innerHTML = Object.entries(RANGE).map(([k, [a, b, s, f]]) => { const p = 100 * (PF.DEFAULTS[k] - a) / (b - a); return `<div class="tune"><div class="ctl"><label for="t-${k}">${T.tune[k][0]}</label><output for="t-${k}" id="o-${k}"></output></div><div class="track"><input type="range" id="t-${k}" data-k="${k}" min="${a}" max="${b}" step="${s}" aria-describedby="h-${k}"><span class="def${p < 8 ? ' a' : p > 92 ? ' z' : ''}" style="left:calc(13px + (100% - 26px) * ${p / 100})">${T.def} ${f(PF.DEFAULTS[k])}</span></div><p id="h-${k}">${T.tune[k][1]}</p></div>`; }).join('');
  }
  async function openSettings() {
    closeMenu(); S.draft = { ...S.set }; previewOf = null; riskAt = null; $('setDlg').showModal(); tune();
    try { await ready(); if (S.pick.type === 'one') previewOf = { name: pickLabel(S.pick), r: PF.read(caseOf(S.pick), model) }; else if (S.run && S.run.type === 'one') previewOf = { name: pickLabel(S.run.pick), r: PF.read(S.run.c, model) }; else { const p = { type: 'one', id: PEOPLE[0][0], kind: PEOPLE[0][1] }; previewOf = { name: pickLabel(p), r: PF.read(caseOf(p), model) }; } tune(); } catch (e) { /* the sliders still work */ }
  }
  function tune() {
    const s = S.draft; if (!s) return;
    for (const [k, [a, b, , f]] of Object.entries(RANGE)) { const n = $('t-' + k); if (+n.value !== s[k]) n.value = s[k]; n.style.setProperty('--p', 100 * (s[k] - a) / (b - a) + '%'); $('o-' + k).textContent = f(s[k]); n.setAttribute('aria-valuetext', f(s[k])); }
    $('limitAll').checked = s.limitAll; $('pvWho').textContent = previewOf ? T.pvFor(previewOf.name) : T.pvNone; if (!previewOf) return;
    const d = PF.decide(previewOf.r, model, s), z = PF.decide(previewOf.r, model), row = (name, k) => `<span>${name}</span><b>${rs(d[k])}</b>${Math.round(d[k]) !== Math.round(z[k]) ? `<small>${T.pvDef(rs(z[k]))}</small>` : ''}`;
    $('pv').innerHTML = row(T.income, 'income') + row(T.lower, 'lower') + row(T.max, 'max'); risk(d, s);
  }
  function risk(d, s) {
    const svg = $('riskSvg'), W = svg.clientWidth, H = 210; if (!W) return; previewOf.d = d;
    const { grid, smooth, best } = d.risk, L = 12, R = W - 12, B = H - 46, x = v => L + (R - L) * (v - PF.LOW_SHARE) / Math.max(.01, s.cap - PF.LOW_SHARE), lo = Math.min(...smooth), hi = PF.big(smooth), y = v => B - 14 - (B - 50) * (v - lo) / Math.max(1e-9, hi - lo), pts = grid.map((g, i) => [x(g), y(smooth[i])]), i = riskAt ?? grid.indexOf(best), step = s.cap > .45 || W < 290 ? .1 : .05, ticks = [];
    for (let v = .1; v <= s.cap + 1e-9; v += step) ticks.push(v);
    svg.innerHTML = `<path d="M${pts.map(p => p.join(' ')).join('L')}" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/><path d="M${L} ${B}H${R}" stroke="var(--ink)" stroke-width="1.5"/>` + ticks.map(v => svgText(x(v), B + 19, pct(v), v === .1 ? 'start' : x(v) > R - 16 ? 'end' : 'middle')).join('') + svgText(W / 2, H - 5, T.riskX) + svgText(L, 13, '↑ ' + T.riskY, 'start') +
      `<path d="M${pts[i][0]} ${pts[i][1]}V${B}" stroke="var(--ink)" stroke-dasharray="3 4" stroke-width="2"/><circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="8" fill="var(--bg)" stroke="var(--ink)" stroke-width="3.500"/>` + svgText(clamp(pts[i][0], 50, W - 50), pts[i][1] - 16, d.through ? T.riskCap : one(100 * grid[i]) + '%', 'middle', 'strong');
    svg.setAttribute('aria-label', `${T.riskHelp} ${one(100 * best)}%`);
  }
  $('riskSvg').onpointermove = e => { if (!previewOf || !previewOf.d) return; const r = e.currentTarget.getBoundingClientRect(), g = previewOf.d.risk.grid; riskAt = clamp(Math.round((e.clientX - r.left - 12) / (r.width - 24) * (g.length - 1)), 0, g.length - 1); risk(previewOf.d, S.draft); };
  $('riskSvg').onpointerleave = () => { riskAt = null; if (previewOf && previewOf.d) risk(previewOf.d, S.draft); };
  $('setBtn').onclick = openSettings;
  $('sliders').oninput = e => { S.draft[e.target.dataset.k] = +e.target.value; riskAt = null; tune(); };
  $('limitAll').onchange = e => { S.draft.limitAll = e.target.checked; tune(); };
  $('tuReset').onclick = () => { S.draft = { ...PF.DEFAULTS }; riskAt = null; tune(); };
  $('setForm').onsubmit = e => { e.preventDefault(); S.set = { ...S.draft }; $('setDlg').close(); composer(); go(); };
  for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('pointerdown', e => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); });

  // ---------------------------------------------------------------- table window
  async function openTable() {
    try { await ready(); } catch (e) { $('report').innerHTML = `<div class="bad">${T.failed}</div>`; return; }
    const c = current(); S.edit = { id: c.case_id, truth: c.truth, touched: false, tx: c.transactions.map(t => ({ ...t })) }; S.editMonth = null; $('tMsg').hidden = true; $('tabDlg').showModal(); table();
  }
  function table() {
    if (!S.edit || !$('tabDlg').open) return; const tx = S.edit.tx, months = monthsOf(tx); if (!months.includes(S.editMonth)) S.editMonth = months[months.length - 1];
    $('tMonths').innerHTML = months.map(m => `<button type="button" data-m="${esc(m)}" aria-pressed="${m === S.editMonth}">${/^\d{4}-\d\d$/.test(m) ? mon(m, 1) : '?'}</button>`).join('');
    const rows = tx.map((t, i) => [t, i]).filter(([t]) => String(t.date).startsWith(S.editMonth)).sort((a, b) => a[0].date < b[0].date ? -1 : 1), opt = (list, v, name) => list.map(k => `<option value="${k}"${k === v ? ' selected' : ''}>${name ? name(k) : k}</option>`).join('');
    $('tx').innerHTML = `<thead><tr><th>${T.when}</th><th>${T.amt} (₹)</th><th>${T.dir}</th><th>${T.mode}</th><th>${T.what}</th><th></th></tr></thead><tbody>` + rows.map(([t, i]) => `<tr data-i="${i}"><td><input type="date" data-f="date" aria-label="${T.when}" value="${esc(t.date)}"></td><td><input type="number" data-f="amount" aria-label="${T.amt}" min="0.01" step="0.01" value="${esc(t.amount ?? '')}"></td><td><select data-f="direction" aria-label="${T.dir}">${opt(['credit', 'debit'], t.direction, k => T[k])}</select></td><td><select data-f="mode" aria-label="${T.mode}">${opt(PF.KIT_MODES, t.mode)}</select></td><td><input data-f="narration" aria-label="${T.what}" value="${esc(t.narration)}"></td><td><button type="button" class="del">${T.del}</button></td></tr>`).join('') + '</tbody>';
    const on = $('tMonths').querySelector('[aria-pressed=true]'); if (on) $('tMonths').scrollLeft = on.offsetLeft - $('tMonths').offsetLeft - 60;
    $('tCount').textContent = T.rows(rows.length) + (rows.length < 15 ? '. ' + T.thinNow : '.');
  }
  const editCase = () => { const E = S.edit, c = wrap(E.touched ? 'MY-001' : E.id, E.tx); if (!E.touched && E.truth) c.truth = E.truth; return c; };
  function checkEdit() {
    const stop = PF.check(editCase()).filter(b => b.stop), msg = $('tMsg'); msg.hidden = !stop.length; for (const n of $('tx').querySelectorAll('[aria-invalid]')) n.removeAttribute('aria-invalid');
    if (stop.length) { msg.textContent = stop[0].code === 'row' ? T.badRow : say(stop[0]); for (const b of stop) if (b.row) { const n = $('tx').querySelector(`[data-i="${b.row - 1}"] [data-f="${b.field}"]`); if (n) n.setAttribute('aria-invalid', 'true'); } } return !stop.length;
  }
  $('tMonths').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { S.editMonth = b.dataset.m; table(); checkEdit(); } };
  $('tx').onchange = e => {
    const i = e.target.closest('[data-i]'), f = e.target.dataset.f; if (!i || !f) return; const t = S.edit.tx[+i.dataset.i]; S.edit.touched = true; t[f] = f === 'amount' ? (e.target.value === '' ? null : +e.target.value) : e.target.value;
    if (f === 'date' && /^\d{4}-\d\d/.test(t.date) && !t.date.startsWith(S.editMonth)) { S.editMonth = t.date.slice(0, 7); table(); } checkEdit();
  };
  $('tx').onclick = e => { const b = e.target.closest('.del'); if (b) { S.edit.touched = true; S.edit.tx.splice(+b.closest('tr').dataset.i, 1); table(); checkEdit(); } };
  $('addRow').onclick = () => { const k = S.editMonth && /^\d{4}-\d\d$/.test(S.editMonth) ? S.editMonth : iso(new Date()).slice(0, 7), same = S.edit.tx.filter(t => String(t.date).startsWith(k)).map(t => t.date).sort(); S.edit.touched = true; S.edit.tx.push({ date: same.pop() || k + '-01', amount: 500, direction: 'credit', mode: 'UPI', narration: 'UPI/CUSTOMER/1' }); S.editMonth = k; table(); checkEdit(); const r = $('tx').rows; r[r.length - 1].scrollIntoView({ block: 'nearest' }); r[r.length - 1].querySelector('[data-f=amount]').select(); };
  $('blank').onclick = () => { const k = iso(new Date()).slice(0, 7); S.edit = { id: 'MY-001', touched: true, tx: [{ date: k + '-01', amount: 1000, direction: 'credit', mode: 'UPI', narration: 'UPI/CUSTOMER/1' }] }; S.editMonth = k; table(); checkEdit(); };
  $('copyLine').onclick = e => copyText(JSON.stringify(editCase()), e.currentTarget);
  $('every').onsubmit = e => { e.preventDefault(); const d = String(clamp(Math.round(+$('evDay').value), 1, 28)).padStart(2, '0'), a = +(+$('evAmt').value).toFixed(2), text = $('evTxt').value; S.edit.touched = true; for (const m of monthsOf(S.edit.tx).filter(k => /^\d{4}-\d\d$/.test(k))) S.edit.tx.push({ date: m + '-' + d, amount: a, direction: $('evDir').value, mode: /ACH|ECS/i.test(text) ? 'OTHER' : 'UPI', narration: text }); table(); checkEdit(); };
  $('tabRun').onclick = () => { if (!checkEdit()) return; const c = editCase(); S.pick = S.edit.touched ? { type: 'one', kind: 'mine', id: c.case_id, c } : S.pick; $('tabDlg').close(); composer(); go(); };

  // ---------------------------------------------------------------- help, about
  const SAMPLE = { case_id: 'MY-001', months_available: 1, transactions: [{ date: '2026-08-03', amount: 1250, direction: 'credit', mode: 'UPI', narration: 'UPI/CUSTOMER/1' }, { date: '2026-08-05', amount: 2000, direction: 'debit', mode: 'OTHER', narration: 'NACH DR MICROFIN EMI' }], truth: { true_monthly_income: 16000, existing_emi: 2000 } };
  function pages() {
    const steps = a => a.map(([h, p]) => `<li><b>${h}</b>${p}</li>`).join(''); $('heSteps').innerHTML = steps(T.heSteps); $('steps').innerHTML = steps(T.steps); $('limits').innerHTML = T.limits.map(x => `<li>${x}</li>`).join('');
    $('fmt').innerHTML = '<tbody>' + T.fmt.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('') + '</tbody>'; $('faq').innerHTML = T.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('');
    $('exCode').textContent = `{\n  "case_id": "MY-001",\n  "months_available": 1,\n  "transactions": [\n${SAMPLE.transactions.map(t => `    {"date": "${t.date}", "amount": ${t.amount},\n     "direction": "${t.direction}", "mode": "${t.mode}",\n     "narration": "${t.narration}"}`).join(',\n')}\n  ],\n  "truth": {"true_monthly_income": 16000,\n            "existing_emi": 2000}\n}`;
  }
  $('exFile').onclick = ADD.example; $('exCopy').onclick = e => copyText(JSON.stringify(SAMPLE), e.currentTarget);
  addEventListener('scroll', () => { hideTip(); if (opener && !menu.matches(':hover')) closeMenu(); }, { passive: true });

  // ---------------------------------------------------------------- the tour
  let step = -1, tourFrom = null;
  async function startTour() { closeMenu(); tourFrom = document.activeElement; if (S.run) clear(); scrollTo({ top: 0, behavior: 'instant' }); $('tour').hidden = false; document.body.style.overflow = 'hidden'; await showStep(0); }
  function endTour() { step = -1; $('tour').hidden = true; document.body.style.overflow = ''; if (tourFrom) tourFrom.focus({ preventScroll: true }); }
  async function showStep(i) {
    if (i >= T.tour.length) return endTour(); const back = i < step; step = i;
    if (i === 5 && !S.run) { S.pick = { type: 'one', id: PEOPLE[0][0], kind: PEOPLE[0][1] }; composer(); $('toNext').disabled = true; await go({ stay: true }); $('toNext').disabled = false; if (step !== 5) return; }
    if (i === 4 && back && S.run) clear();
    const [sel, h, p] = T.tour[i], el = document.querySelector(sel); $('toH').textContent = h; $('toP').textContent = p; $('toN').textContent = T.tourN(i + 1, T.tour.length); $('toBack').hidden = !i; $('toNext').textContent = i === T.tour.length - 1 ? T.done : T.next;
    if (sel !== 'nav') { const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 20) scrollTo({ top: scrollY + r.top - 120, behavior: 'instant' }); } else scrollTo({ top: 0, behavior: 'instant' });
    await new Promise(requestAnimationFrame); placeTour(el); $('toNext').focus({ preventScroll: true });
  }
  function placeTour(el) {
    const r = el.getBoundingClientRect(), g = 8, top = Math.max(6, r.top - g), bottom = Math.min(innerHeight - 6, r.bottom + g), hole = $('hole').style, card = $('tourCard'), w = card.offsetWidth, h = card.offsetHeight, below = innerHeight - bottom - 20, y = below > h ? bottom + 14 : top - 20 > h ? top - h - 14 : innerHeight - h - 12;
    hole.left = Math.max(6, r.left - g) + 'px'; hole.top = top + 'px'; hole.width = Math.min(innerWidth - 12, r.width + 2 * g) + 'px'; hole.height = Math.max(20, bottom - top) + 'px';
    card.style.transform = `translate(${clamp(r.left + r.width / 2 - w / 2, 12, innerWidth - w - 12)}px,${Math.max(8, y)}px)`;
  }
  $('tourGo').onclick = $('tourGo2').onclick = startTour; $('toSkip').onclick = endTour; $('toNext').onclick = () => showStep(step + 1); $('toBack').onclick = () => showStep(step - 1);
  $('tour').onkeydown = e => {
    if (e.key === 'Escape') endTour(); else if (e.key === 'ArrowRight' && !$('toNext').disabled) showStep(step + 1); else if (e.key === 'ArrowLeft' && step) showStep(step - 1);
    else if (e.key === 'Tab') { const f = [$('toSkip'), $('toBack'), $('toNext')].filter(b => !b.hidden), k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
  };

  // ---------------------------------------------------------------- language, colours, size
  function words() {
    lang = root.lang === 'hi' ? 'hi' : 'en'; T = TEXT[lang]; closeMenu();
    for (const n of document.querySelectorAll('[data-t]')) n.textContent = T[n.dataset.t]; for (const n of document.querySelectorAll('[data-a]')) n.setAttribute('aria-label', T[n.dataset.a]); for (const n of document.querySelectorAll('[data-lang]')) n.setAttribute('aria-pressed', n.dataset.lang === lang);
    for (const n of document.querySelectorAll('[data-close]')) n.setAttribute('aria-label', T.close); document.title = T.name + (lang === 'hi' ? ': ' + T.title : ''); theme(); composer(); quick(); sliders(); pages(); report(); draw();
  }
  const theme = () => { const dark = root.dataset.theme === 'dark'; $('theme').title = dark ? T.toLight : T.toDark; $('theme').setAttribute('aria-label', $('theme').title); document.querySelector('meta[name=theme-color]').content = dark ? '#050505' : '#ffffff'; dots.colour(); };
  for (const n of document.querySelectorAll('[data-lang]')) n.onclick = () => { root.lang = n.dataset.lang; store({ lang: n.dataset.lang }); words(); };
  $('theme').onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; store({ theme: root.dataset.theme }); theme(); };
  let sized = 0; new ResizeObserver(() => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => { dots.size(); composer(); if (step >= 0) placeTour(document.querySelector(T.tour[step][0])); if (!S.run || run$.dataset.state !== 'done') return; dots.form(big, spot()); if (S.run.type === 'one') { timeline(); range(); } else { plot(); hist(); } }); }).observe(document.body);

  // ---------------------------------------------------------------- start
  words();
  const wanted = new URLSearchParams(location.search).get('case');
  ready().then(() => { if (wanted && window.PF_SETS.own.some(r => r[0] === wanted)) { const p = PEOPLE.find(q => q[0] === wanted); S.pick = p ? { type: 'one', id: p[0], kind: p[1] } : { type: 'one', kind: 'mine', id: wanted }; composer(); go(); } }).catch(() => { $('report').innerHTML = `<div class="bad">${T.failed}</div>`; });
  window.PF_STATE = S;
})();
