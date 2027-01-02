/* The Paycheque Finder estimator, ported line by line from run.py and explain.py.
   tests/parity.js checks that it gives the same numbers as the Python version. No dependencies. */
(function (root) {
  'use strict';

  // Python's \b knows every alphabet, JavaScript's only knows English. W(...) gives the Python behaviour.
  const W = s => '(?<![\\p{L}\\p{N}_])(?:' + s + ')(?![\\p{L}\\p{N}_])';
  const rx = s => { const r = new RegExp(s, 'iu'); return { test: v => r.test(v.replace(/[\u0130\u0131]/g, 'i')) }; };   // as Python does
  const NOT_INCOME = rx('REFUND|RETURN|CREDIT NOTE|CRN|REVERS|' + W('REV') + '|FAILED|LOAN|DISB|FINANCE|NBFC|LENDING|UDHAAR|' + W('SELF') + '|' + W('OWN') +
    '|SAVINGS|FAMILY|GHAR|BROTHER|SISTER|FATHER|MOTHER|WIFE|HUSBAND|GIFT|CASHBACK|REWARD|INTEREST');
  const WORK = rx('PAYOUT|SETTLEMENT|SALARY|WAGE|MAJDOORI|MAZDOORI|LABOUR|CONTRACTOR|THEKEDAR|SALE|MERCHANT|CUSTOMER|STITCH|SILAI|REPAIR|KAAM|' +
    'RIDE|DELIVERY|PARTNER|STAFFING|BILL|SERVICE|BUILDER|PAYMENT|FITTING|ALTERATION|HARVEST|' + W('PAY') + '|' + W('JOB'));
  const EMI = rx(W('EMI') + '|' + W('E?NACH') + '|' + W('ACH') + '|' + W('ECS') + '|LOAN|FINANCE|MICROFIN|NBFC|INSTAL|KIST|FINCORP|FINSERV|FINCARE|' + W('FIN') + '|LENDER|LENDING|KREDIT');
  const NOT_EMI = rx('RENT|INSUR|PREMIUM|' + W('SIP') + '|CHIT|DEPOSIT|' + W('RD') + '|SCHOOL|FEES|RECHARGE|ELECTRIC|SUBSCRI|OTT|SALARY|SUPPL|STOCK|MANDI');
  const BACK = rx('REVERS|' + W('REV') + '|RETURN|FAILED|REFUND|BOUNCE'), LENT = rx('LOAN|DISB|LENDING|NBFC|UDHAAR');
  const PAY = rx('SALARY|WAGE'), FOUR = rx('[A-Z]{4}');
  const THROUGH = rx('RECHARGE|BILL ?PAY|BBPS|DTH|TOP ?UP|WALLET|OPERATOR|LIGHT BILL|AGENT|COMMISSION');
  const OTHER_IN = rx('REFUND|RFND|RETURN|CREDIT NOTE|' + W('CRN') + '|REVERS|' + W('REV') + '|FAILED|CANCEL|LOAN|DISB|FINANCE|NBFC|LENDING|LENDER|KREDIT|CREDIT LINE|' + W('RIN') +
    '|KARZ|UDHAAR LIYA|' + W('SELF') + '|' + W('OWN') + '|SAVINGS|(?<![\\p{L}\\p{N}_])MY AC|OTHER AC|WALLET|SWEEP|' + W('FD') +
    '|FAMILY|GHAR|BROTHER|BHAI|SISTER|FATHER|PITAJI|MOTHER|WIFE|HUSBAND|FRIEND|DOST|SPLIT|GIFT|CASHBACK|REWARD|INTEREST|' +
    'CHIT|COMMITTEE|KITTY|PRIZE|' + W('DBT') + '|SUBSID|PENSION|SCHOLARSHIP|KISAN|CLAIM|MATURITY|INSUR|' + W('BIMA') + '|DEPOSIT RETURN|SECURITY|MATERIAL|SAMAAN|FOR PARTS');
  const MODES = ['UPI', 'NEFT', 'IMPS', 'CASH', 'OTHER'];
  const KIT_MODES = ['UPI', 'CASH', 'NEFT', 'IMPS', 'ATM', 'CARD', 'OTHER'];

  /** What the person can change on the page. These values are the ones in the submitted model. */
  const DEFAULTS = Object.freeze({ stretch: 1.3, margin: 0.8, over: 3, cap: 0.40, through: 0.7, limitAll: false });
  const LOW_SHARE = 0.10, STEP = 0.005;

  /** Exact sum (Shewchuk), the same as Python's math.fsum. */
  function fsum(values) {
    const p = [];
    for (let x of values) {
      let i = 0;
      for (let y of p) {
        if (Math.abs(x) < Math.abs(y)) { const t = x; x = y; y = t; }
        const hi = x + y, lo = y - (hi - x);
        if (lo) p[i++] = lo;
        x = hi;
      }
      p.length = i;
      p.push(x);
    }
    let n = p.length, hi = 0, lo = 0;
    if (!n) return 0;
    hi = p[--n];
    while (n > 0) {
      const x = hi, y = p[--n];
      hi = x + y;
      lo = y - (hi - x);
      if (lo) break;
    }
    if (n > 0 && ((lo < 0 && p[n - 1] < 0) || (lo > 0 && p[n - 1] > 0))) {
      const y = lo * 2, x = hi + y;
      if (y === x - hi) hi = x;
    }
    return hi;
  }
  const up = (a, b) => a - b;
  const median = a => { const s = [...a].sort(up), n = s.length, h = n >> 1; return n % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  const sumOf = (a, f) => fsum(a.map(f));
  const big = a => a.reduce((m, v) => v > m ? v : m, -Infinity);
  const dom = t => +t.date.slice(8), mon = t => t.date.slice(0, 7);
  const serial = t => +t.date.slice(0, 4) * 372 + +t.date.slice(5, 7) * 31 + dom(t);
  const push = (m, k, v) => { const a = m.get(k); a ? a.push(v) : m.set(k, [v]); };

  function byMonth(c) {
    const d = new Map();
    for (const t of c.transactions) push(d, mon(t), t);
    return [...d.keys()].sort().map(k => d.get(k));
  }

  /** Every credit, whether it was counted as work money, and why not: 'back' (a reversal) or 'word' (refund, loan, transfer). */
  function creditsUsed(c) {
    const out = [];
    for (const month of byMonth(c)) {
      const debits = new Map();
      for (const t of month) if (t.direction === 'debit') push(debits, t.amount, dom(t));
      for (const t of month) {
        if (t.direction !== 'credit') continue;
        const back = (debits.get(t.amount) || []).some(d => dom(t) - d >= 0 && dom(t) - d <= 5);
        const word = !back && NOT_INCOME.test(t.narration) && !PAY.test(t.narration);
        out.push({ t, ok: !back && !word, why: back ? 'back' : word ? 'word' : '' });
      }
    }
    return out;
  }

  /** The statement without money that only came and went: payments that bounced back (both sides) and credits marked as loans.
      Applied when they are more than a quarter of all credits; smaller amounts are normal and the trees already allow for them.
      A round amount (500, 1,000) can come back by chance, so it counts as bounced only when the text says so or is the same. */
  function settled(c, used) {
    const tx = c.transactions, gone = new Set();
    for (const { t, why } of used) {
      if (why === 'back') {
        const left = tx.filter(d => d.direction === 'debit' && d.amount === t.amount && mon(d) === mon(t) && dom(t) - dom(d) >= 0 && dom(t) - dom(d) <= 5 && !gone.has(d) && (d.narration === t.narration || BACK.test(t.narration) || t.amount % 50 !== 0));
        if (left.length) gone.add(left[left.length - 1]).add(t);
      } else if (why === 'word' && LENT.test(t.narration)) gone.add(t);
    }
    const credit = rows => fsum(rows.filter(t => t.direction === 'credit').map(t => t.amount));
    if (credit(tx.filter(t => gone.has(t))) <= 0.25 * credit(tx)) return c;
    const keep = tx.filter(t => !gone.has(t));
    return credit(keep) && new Set(keep.map(mon)).size === new Set(tx.map(mon)).size ? { transactions: keep } : c;
  }

  /** Instalments still running: [{a: monthly amount, d: dates it was paid}] */
  function loansFound(c) {
    const months = byMonth(c), n = months.length, spend = [], bills = new Set(), named = new Map(), plain = new Map();
    for (const mo of months) for (const t of mo) if (t.direction === 'debit') {
      spend.push(t.amount);
      if (NOT_EMI.test(t.narration)) bills.add(t.amount);
    }
    const large = spend.length ? Math.max(300, 2 * median(spend)) : 300;
    months.forEach((mo, i) => mo.forEach(t => {
      if (t.direction === 'debit' && !NOT_EMI.test(t.narration)) push(EMI.test(t.narration) ? named : plain, t.amount, [i, dom(t), t.mode]);
    }));
    const reach = big(months[n - 1].map(dom)), out = [];
    for (const a of [...new Set([...named.keys(), ...plain.keys()])].sort(up)) {
      let rows = (named.get(a) || []).concat(a >= large && !bills.has(a) ? plain.get(a) || [] : []);
      if (!named.has(a)) {
        const every = rows.length, day = every ? median(rows.map(x => x[1])) : 0;
        rows = rows.filter(x => Math.abs(x[1] - day) <= 5);
        const seen = new Set(rows.map(x => x[0])), auto = rows.some(x => x[2] === 'OTHER');
        if (seen.size < (auto ? 2 : 3) || seen.size < 0.7 * (n - Math.min(...seen)) || every > seen.size + 1 || (a % 100 === 0 && !auto)) continue;
      }
      const count = new Map();
      for (const x of rows) count.set(x[0], (count.get(x[0]) || 0) + 1);
      const last = Math.max(...count.keys()), day = median(rows.map(x => x[1]));
      if (last === n - 1 || (last === n - 2 && reach < day + 6)) {
        const twice = [...count.values()].filter(v => v >= 2).length;
        rows.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
        out.push({ a: a * (twice >= 2 && twice >= 0.7 * count.size ? 2 : 1), d: rows.map(x => mon(months[x[0]][0]) + '-' + String(x[1]).padStart(2, '0')) });
      }
    }
    return out;
  }

  /** The 69 numbers the trees read, and the average monthly credits. */
  function features(c, used, loans) {
    const months = byMonth(c), n = months.length, tx = c.transactions, names = [...new Set(tx.map(mon))].sort();
    const zero = () => new Map(names.map(k => [k, 0])), add = (m, t) => m.set(mon(t), m.get(mon(t)) + t.amount);
    const all = zero(), good = zero(), work = zero(), uniq = zero();
    const amounts = used.length ? used.map(u => u.t.amount).sort((a, b) => b - a) : [1], mid = median(amounts);
    for (const { t, ok } of used) {
      add(all, t);
      if (ok) { add(good, t); if (WORK.test(t.narration) || t.mode === 'CASH') add(work, t); }
      if (t.amount <= 4 * mid) add(uniq, t);
    }
    const T = Math.max(1, fsum(all.values()) / n), x = [n, Math.log(T)], k = amounts.length;
    for (const d of [all, good, work, uniq]) {
      const v = [...d.values()].sort(up);
      x.push(median(v) / T, v[0] / T, v[n - 1] / T, fsum(v) / n / T, v[Math.max(0, (n >> 1) - 1)] / T);
    }
    x.push(k / n, amounts[0] / T, amounts[Math.min(1, k - 1)] / T, amounts[Math.min(2, k - 1)] / T, mid / T, amounts.filter(a => a > 4 * mid).length / n);
    for (const m of MODES) {
      const a = used.filter(u => u.t.mode === m).map(u => u.t.amount);
      x.push(fsum(a) / n / T, a.length / n, a.length ? big(a) / T : 0);
    }
    const part = f => fsum(used.filter(f).map(u => u.t.amount)) / n / T;
    x.push(part(u => u.t.amount % 100 === 0), part(u => u.why === 'back'), part(u => NOT_INCOME.test(u.t.narration)),
      used.filter(u => FOUR.test([...u.t.narration].slice(4).join(''))).length / Math.max(1, used.length));
    const debit = tx.filter(t => t.direction === 'debit').map(t => t.amount), vals = names.map(m => all.get(m));
    x.push(fsum(debit) / n / T, (debit.length ? big(debit) : 0) / T, debit.length / n);
    x.push(big(months[n - 1].map(dom)), vals[n - 1] / T, vals[0] / T, n > 1 ? fsum(vals.slice(0, -1)) / (n - 1) / T : 1);

    // ---- the fifteen numbers added in version 3
    const keep = used.filter(u => (u.ok && !OTHER_IN.test(u.t.narration)) || u.t.mode === 'CASH').map(u => u.t), total = zero();
    for (const t of keep) add(total, t);
    const l = names[n - 1], end = big(tx.filter(t => mon(t) === l).map(dom));
    const seen = Math.min(1, (end + 1) / new Date(Date.UTC(+l.slice(0, 4), +l.slice(5), 0)).getUTCDate());
    const v = [...total.values()].sort(up), adj = names.map(m => total.get(m) / (m === l ? seen : 1)).sort(up), m0 = fsum(v) / n;
    const sd = Math.sqrt(sumOf(v, q => (q - m0) ** 2) / n);
    x.push(median(v) / T, median(adj) / T, adj[0] / T, adj[n - 1] / T, sd / Math.max(1, m0), fsum(adj) / n / T, seen,
      n > 2 ? fsum(adj.slice(1, -1)) / (n - 2) / T : fsum(adj) / n / T);
    const days = tx.map(serial), first = Math.min(...days), weeks = Array(Math.max(1, Math.floor((big(days) - first) / 7) + 1)).fill(0);
    for (const t of keep) weeks[Math.floor((serial(t) - first) / 7)] += t.amount;
    const w = (weeks.length > 2 ? weeks.slice(0, -1) : weeks).slice().sort(up), wm = fsum(w) / w.length;
    x.push(median(w) * 4.35 / T, w[w.length >> 2] * 4.35 / T, w.filter(q => q < .05 * Math.max(1, wm)).length / w.length,
      Math.sqrt(sumOf(w, q => (q - wm) ** 2) / w.length) / Math.max(1, wm));
    const a = keep.length ? keep.map(t => t.amount) : [0];
    x.push(n > 1 ? fsum(v.slice(0, -1)) / (n - 1) / T : v[0] / T, (Math.max(1, fsum(a)) - big(a)) / n / T, emiTotal(loans) / T);
    return { x, T };
  }
  const emiTotal = loans => +fsum(loans.map(l => l.a)).toFixed(2);

  function tree(nodes, x) {
    let i = 0;
    for (;;) {
      const q = nodes[i];
      if (q[0] < 0) return q[4];
      i = x[q[0]] <= q[1] ? q[2] : q[3];
    }
  }
  const predict = (m, x) => m.base + fsum(m.trees.map(t => tree(t, x)));
  const group = (sets, x) => { const p = sets.map(s => s.map(q => predict(q, x)).sort(up)); return p[0].map((_, i) => fsum(p.map(v => v[i])) / 2); };

  /** Everything that depends only on the statement. Slow part; done once per person. */
  function read(c, model) {
    const used = creditsUsed(c), loans = loansFound(c), s = settled(c, used), same = s === c, tx = s.transactions;
    const { x, T } = same ? features(c, used, loans) : features(s, creditsUsed(s), loansFound(s));
    const inn = Math.max(1, fsum(tx.filter(t => t.direction === 'credit').map(t => t.amount))), out = tx.filter(t => t.direction === 'debit');
    return { used, loans, x, T, q: group(model.trees, x),
      away: fsum(out.filter(t => THROUGH.test(t.narration)).map(t => t.amount)) / inn, spent: fsum(out.map(t => t.amount)) / inn, emi: emiTotal(loans) };
  }

  /** The chance that income / middle estimate is below e^v. */
  function curve(q, at, stretch) {
    let z = q.map(v => (v - q[3]) * stretch);
    const e = z.length - 1;
    z = [z[0] - Math.max(0.05, z[1] - z[0]) * 1.8 - 0.03, ...z, z[e] + Math.max(0.05, z[e] - z[e - 1]) * 1.8 + 0.03];
    const p = [0, ...at, 1];
    for (let i = 0; i < z.length; i++) z[i] = i ? Math.max(z[i - 1], z[i] + i * 1e-6) : z[i];
    return v => {
      const j = Math.min(Math.max(z.filter(k => k <= v).length, 1), z.length - 1);
      return Math.min(1, Math.max(0, p[j - 1] + (p[j] - p[j - 1]) * (v - z[j - 1]) / (z[j] - z[j - 1])));
    };
  }

  /** The share of the middle estimate with the least expected harm. */
  function shares(below, s) {
    const grid = Array.from({ length: Math.round((s.cap - LOW_SHARE) / STEP) + 1 }, (_, i) => LOW_SHARE + STEP * i);
    let risk = grid.map(k => s.over * below(Math.log(k / 0.40)) + 1 - below(Math.log(k / 0.20)));
    risk = [risk[0], ...risk, risk[risk.length - 1]];
    const smooth = grid.map((_, i) => +((risk[i] + risk[i + 1] + risk[i + 2]) / 3).toFixed(12));
    return { grid, smooth, best: grid[smooth.indexOf(Math.min(...smooth))] };
  }

  /** The four answers, from what was read and the settings. Fast; runs again on every change of a setting. */
  function decide(r, model, settings) {
    const s = Object.assign({}, DEFAULTS, settings), q = r.q, below = curve(q, model.points, s.stretch), sh = shares(below, s);
    let income = r.T * Math.exp(q[3]), lower = Math.min(income, r.T * Math.exp(q[1]) * s.margin), max = income * sh.best;
    const middle = income, through = r.away >= s.through && r.spent >= s.through;
    if (through) {
      income = r.T * Math.max(1 - r.away, 0.10);
      lower = Math.min(lower, 0.55 * income);
      max = Math.min(max, 0.24 * income);
    }
    if (s.limitAll) max = Math.min(max, Math.max(0, 0.5 * income - r.emi));
    return { income, lower, emi: r.emi, max, through, share: max / income, risk: sh, q,
      points: q.map(v => r.T * Math.exp(q[3] + (v - q[3]) * s.stretch) * income / middle),
      /** chance that true income is below a number of rupees */
      below: v => v <= 0 ? 0 : below(Math.log(v / income)) };
  }

  /** The kit's score for one set of people with a truth block. rows: [{truth, months, income, lower, max}] */
  function score(rows) {
    const n = rows.length, err = { s: [], l: [] };
    let over = 0, under = 0, cover = 0;
    for (const r of rows) {
      if (r.max > 0.40 * r.truth) over++;
      if (r.max < 0.20 * r.truth) under++;
      if (r.truth >= r.lower) cover++;
      const e = Math.abs(r.income - r.truth) / r.truth;
      if (r.months <= 2) err.s.push(e); else if (r.months >= 5) err.l.push(e);
    }
    const avg = a => a.reduce((p, v) => p + v, 0) / a.length;
    const drop = err.s.length && err.l.length ? Math.max(0, avg(err.s) - avg(err.l) - 0.10) : 0;
    over /= n; under /= n; cover /= n;
    return { score: Math.max(0, 100 - 300 * over - 100 * under - 100 * Math.max(0, 0.90 - cover) - 100 * drop), over, under, cover, drop };
  }

  // ---------------------------------------------------------------- reading what the person typed
  const realDate = s => { if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d = new Date(s + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s; };
  const isNum = v => typeof v === 'number' && isFinite(v);

  /** Problems with one person, in the order of the kit's rules. stop: the model cannot run. */
  function check(c) {
    const out = [], say = (code, stop, data) => out.push(Object.assign({ code, stop }, data));
    if (!c || typeof c !== 'object' || Array.isArray(c)) return [{ code: 'object', stop: true }];
    if (typeof c.case_id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(c.case_id)) say('id', false);
    if (!Array.isArray(c.transactions) || !c.transactions.length) { say('empty', true); return out; }
    const months = {};
    let credits = 0;
    c.transactions.forEach((t, i) => {
      const row = i + 1;
      if (!t || typeof t !== 'object') return say('row', true, { row, field: 'object' });
      if (!realDate(t.date)) say('row', true, { row, field: 'date' });
      else months[mon(t)] = (months[mon(t)] || 0) + 1;
      if (!isNum(t.amount) || t.amount <= 0 || +t.amount.toFixed(2) !== t.amount) say('row', true, { row, field: 'amount' });
      if (t.direction !== 'credit' && t.direction !== 'debit') say('row', true, { row, field: 'direction' });
      else if (t.direction === 'credit') credits += t.amount;
      if (!KIT_MODES.includes(t.mode)) say('row', true, { row, field: 'mode' });
      if (typeof t.narration !== 'string') say('row', true, { row, field: 'narration' });
    });
    if (out.some(e => e.stop)) return out;
    const n = Object.keys(months).length, thin = Object.keys(months).sort().filter(k => months[k] < 15);
    if (!credits) say('nocredit', true);
    if (n > 6) say('long', false, { n });
    if (c.months_available !== n) say('months', false, { m: c.months_available, n });
    if (thin.length) say('thin', false, { list: thin });
    if (c.truth && isNum(c.truth.true_monthly_income) && isNum(c.truth.existing_emi)) {
      if (c.truth.true_monthly_income * n > 1.5 * credits) say('truth', false);
      if (c.truth.existing_emi > 0.8 * c.truth.true_monthly_income) say('truthemi', false);
    }
    return out;
  }

  /** Accepts JSON Lines (the kit's format), one JSON object, or a JSON list. Returns {cases, errors:[{line, why}]} */
  function parse(text) {
    text = text.replace(/^\uFEFF/, '').trim();
    if (!text) return { cases: [], errors: [] };
    try {
      const v = JSON.parse(text);
      if (Array.isArray(v)) return v.length && v[0] && v[0].date && !v[0].transactions ? { cases: [wrap(v)], errors: [] } : { cases: v, errors: [] };
      return { cases: [v], errors: [] };
    } catch (e) { /* more than one line: read them one by one */ }
    const cases = [], errors = [];
    text.split(/\r?\n/).forEach((l, i) => {
      if (!l.trim()) return;
      try { cases.push(JSON.parse(l)); } catch (e) { errors.push({ line: i + 1, why: e.message }); }
    });
    return { cases, errors };
  }
  const wrap = tx => ({ case_id: 'MY-001', months_available: new Set(tx.map(t => String(t && t.date).slice(0, 7))).size, transactions: tx });

  const api = { DEFAULTS, KIT_MODES, LOW_SHARE, fsum, byMonth, creditsUsed, settled, loansFound, read, decide, score, check, parse, big };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PF = api;
})(typeof window !== 'undefined' ? window : globalThis);
