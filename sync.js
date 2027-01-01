// 노래 재생에 맞춰 악보의 줄과 코드를 하이라이트하기 위한 계산. 화면과 유튜브 재생은 index.html에 있음.
// 줄: {y0, y1, lyric: [y0, y1, x0, x1] | null, spots: [코드 번호...], words: [[글자, x0, x1]...]}  (모두 악보 그림의 픽셀 기준)
// 시간표: {l: [줄마다 시작 초], s: [코드마다 시작 초]}
window.Sync = (() => {
const plain = s => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// 악보 그림에서 가사 줄을 찾아 코드 줄과 짝지음
function readLines(img, S){
  const W = S.width, H = S.height, c = document.createElement('canvas');
  c.width = W / 2; c.height = Math.ceil(H / 2);                       // 반으로 줄여도 줄을 찾기에 충분하고 메모리를 아낌
  const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, W / 2, H / 2);
  const w = c.width, h = c.height, px = g.getImageData(0, 0, w, h).data, bands = [];
  let b = null;
  for (let y = 0; y < h; y++) {
    let n = 0, pill = 0, lo = w, hi = 0;
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      const r = px[i], gr = px[i + 1], bl = px[i + 2];
      if (gr < 130) { n++; if (x < lo) lo = x; hi = x; }
      else if (Math.abs(r - 217) < 9 && Math.abs(gr - 213) < 9 && Math.abs(bl - 203) < 12) pill++;
    }
    if (n) {
      if (!b || y - b.y1 > 3) bands.push(b = {y0: y, y1: y, x0: w, x1: 0, n: 0, pill: 0});
      b.y1 = y; b.n += n; b.x0 = Math.min(b.x0, lo); b.x1 = Math.max(b.x1, hi); if (pill > 20) b.pill++;
    }
  }
  const lines = [], rows = [...new Set(S.spots.map(s => s[3]))].sort((p, q) => p - q);
  for (const y of rows) lines.push({y0: y - 34, y1: y + 30, lyric: null, spots: S.spots.map((s, i) => s[3] === y ? i : -1).filter(i => i >= 0), words: []});
  for (const t of bands) {
    const y0 = t.y0 * 2, y1 = t.y1 * 2 + 2, mid = (y0 + y1) / 2;
    if (y1 - y0 < 16 || t.pill > (t.y1 - t.y0) / 3) continue;                          // 얼룩, 구역 이름(Verse 등)
    if (rows.some(y => mid > y - 26 && mid < y + 26)) continue;                          // 코드 줄
    const lyric = [y0 - 6, y1 + 6, t.x0 * 2 - 8, t.x1 * 2 + 10], up = lines.find(l => l.spots.length && !l.lyric && y0 > l.y0 && y0 - l.y1 < 40);
    if (up) { up.lyric = lyric; up.y1 = lyric[1]; } else lines.push({y0: lyric[0], y1: lyric[1], lyric, spots: [], words: []});
  }
  lines.sort((p, q) => p.y0 - q.y0);
  if (!bands.length) lines.forEach((l, i) => { l.y1 = Math.min(H, (lines[i + 1]?.y0 ?? H) - 8); l.lyric = [l.y0, l.y1, 0, W]; });   // 그림을 못 읽었으면 줄 전체를 칠함
  return lines;
}
// 저장된 싱크를 지금의 줄에 맞춤. 줄 수가 달라졌으면 줄의 첫 코드 시간으로 줄 시간을 다시 만듦
function adopt(y, lines, spots){
  if (!y || y.s?.length !== spots.length || !lines.length) return null;
  if (y.l?.length === lines.length) return y;
  const l = lines.map(r => r.spots.length ? Math.min(...r.spots.map(i => y.s[i])) : null), known = l.map((v, i) => v == null ? -1 : i).filter(i => i >= 0);
  if (!known.length) return null;
  for (let i = 0; i < l.length; i++) if (l[i] == null) {
    const a = known.findLast(k => k < i), b = known.find(k => k > i);
    l[i] = a == null ? Math.max(0, l[b] - (b - i) * 2) : b == null ? l[a] + (i - a) * 4 : l[a] + (l[b] - l[a]) * (i - a) / (b - a);
  }
  for (let i = 1; i < l.length; i++) l[i] = Math.max(l[i], l[i - 1]);
  return {...y, l};
}
const addWords = (lines, words) => { for (const [t, x0, x1, y] of words) lines.find(l => l.lyric && y >= l.lyric[0] && y <= l.lyric[1])?.words.push([t, x0, x1]); return lines; };

// 가사 줄만 모아 글자를 읽음(기기 안에서, 영어만). 결과: [[글자, x0, x1, y]...]
async function readWords(img, S, lines, onPart = () => {}){
  if (!self.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = () => no(Error('ocr')); document.head.append(s); });
  const at = f => new URL('ocr/' + f, location.href).href, out = [];
  const w = await Tesseract.createWorker('eng', 1, {workerPath: at('worker.min.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none'});
  try {
    await w.setParameters({tessedit_pageseg_mode: '6', preserve_interword_spaces: '0'});
    const all = lines.filter(l => l.lyric), PART = 12, GAP = 34;
    for (let k = 0; k < all.length; k += PART) {
      const part = all.slice(k, k + PART), c = document.createElement('canvas'), g = c.getContext('2d'), at = [];
      c.width = S.width; c.height = part.reduce((n, l) => n + l.lyric[1] - l.lyric[0] + GAP, GAP);
      g.fillStyle = '#f3f0df'; g.fillRect(0, 0, c.width, c.height);
      let y = GAP;
      for (const {lyric: [y0, y1]} of part) { g.drawImage(img, 0, y0, S.width, y1 - y0, 0, y, S.width, y1 - y0); at.push([y, y0, y1]); y += y1 - y0 + GAP; }
      const {data} = await w.recognize(c, {}, {blocks: true, text: false});
      for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const o of l.words) {
        const mid = (o.bbox.y0 + o.bbox.y1) / 2, row = at.findLast(a => mid >= a[0] - GAP / 2), text = o.text.replace(/[‘’`´]/g, "'").replace(/\|/g, 'I').trim();
        if (row && plain(text)) out.push([text, o.bbox.x0, o.bbox.x1, Math.round((row[1] + row[2]) / 2)]);
      }
      onPart(Math.min(1, (k + PART) / all.length));
    }
  } finally { w.terminate(); }
  return out;
}

// "[01:23.45] 가사" → 단어마다 시간. 한 줄 안에서는 글자 수에 비례해 나눔
function lrcWords(lrc){
  const rows = [];
  for (const l of lrc.split('\n')) {
    const tags = [...l.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)], text = l.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of tags) rows.push([+m[1] * 60 + +m[2], text]);
  }
  rows.sort((a, b) => a[0] - b[0]);
  return rows.flatMap(([t, text], i) => {
    const ws = plain(text).split(' ').filter(Boolean), len = ws.join('').length, end = rows[i + 1]?.[0] ?? t + 5;
    const dur = Math.min(end - t, Math.max(1.6, ws.length * .42)) * .94; let n = 0;
    return ws.map(w => { const at = t + dur * n / len; n += w.length; return [w, at]; });
  });
}
function near(a, b){
  if (a === b) return 6;                                            // 점수는 모두 정수(반올림 오차로 동점이 갈리지 않게)
  const n = Math.max(a.length, b.length); if (n < 4 || Math.abs(a.length - b.length) > n / 3) return -4;
  let p = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
  return p[b.length] <= n / 3 ? 3 : -4;
}
// 악보의 단어와 시간이 붙은 가사의 단어를 순서대로 짝지음. 결과: {at: [줄마다 [[x, 초]...]], rate: 짝지은 비율}
// 후렴처럼 되풀이되는 말이 여러 곳에 맞을 때: 끊기는 곳이 적은 쪽(끊길 때마다 OPEN), 그래도 같으면 앞쪽에 붙임(뒤에서부터 계산)
function align(lines, lrc){
  const A = lines.flatMap((l, i) => l.words.flatMap(([t, x0]) => plain(t).split(' ').filter(Boolean).map(w => [w, i, x0]))).reverse(), B = lrcWords(lrc).reverse();
  const n = A.length, m = B.length, w = m + 1, size = (n + 1) * w, GAP = -1, OPEN = -3, seen = new Map();
  // 0: 짝(또는 바꿔 읽음), 1: 악보에만 있음, 2: 노래에만 있음. from: 바로 앞의 상태
  const D = [0, 1, 2].map(() => new Float32Array(size).fill(-1e9)), from = [0, 1, 2].map(() => new Uint8Array(size)), good = new Uint8Array(size);
  D[0][0] = 0;
  const best = (k, cost) => { let b = 0; for (const q of [1, 2]) if (D[q][k] + cost[q] > D[b][k] + cost[b]) b = q; return b; };
  const C0 = [0, 0, 0], C1 = [OPEN + GAP, GAP, OPEN + GAP], C2 = [OPEN + GAP, OPEN + GAP, GAP];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const k = i * w + j; let b;
    if (i && j) {
      const key = A[i - 1][0] + ' ' + B[j - 1][0]; let s = seen.get(key); if (s === undefined) seen.set(key, s = near(A[i - 1][0], B[j - 1][0]));
      b = best(k - w - 1, C0); D[0][k] = D[b][k - w - 1] + s; from[0][k] = b; good[k] = s > 0 ? 1 : 0;
    }
    if (i) { b = best(k - w, C1); D[1][k] = D[b][k - w] + C1[b]; from[1][k] = b; }
    if (j) { b = best(k - 1, C2); D[2][k] = D[b][k - 1] + C2[b]; from[2][k] = b; }
  }
  const at = lines.map(() => []); let i = n, j = m, hit = 0, st = best(size - 1, C0);
  while (i > 0 || j > 0) {
    const k = i * w + j, next = from[st][k];
    if (st === 0) { if (good[k]) { at[A[i - 1][1]].push([A[i - 1][2], B[j - 1][1]]); hit++; } i--; j--; } else if (st === 1) i--; else j--;
    st = next;
  }
  // 줄에서 단어 하나만 우연히 맞은 것은 믿지 않음
  at.forEach((p, k) => { if (lines[k].words.length > 3 && p.length < 2) at[k] = []; });
  return {at, rate: n ? hit / n : 0};
}

// 비어 있는 시간을 앞뒤 값 사이에서 고르게 채우고, 거꾸로 가지 않게 함
function fill(t, end){
  const v = t.slice(), known = v.map((x, i) => x == null ? -1 : i).filter(i => i >= 0);
  if (!known.length) return null;
  const step = known.length > 1 ? (v[known.at(-1)] - v[known[0]]) / (known.at(-1) - known[0]) : 3;
  for (let i = 0; i < v.length; i++) {
    if (v[i] != null) continue;
    const a = known.findLast(k => k < i), b = known.find(k => k > i);
    v[i] = a == null ? Math.max(0, v[b] - Math.min(step, v[b] / (b + 1)) * (b - i)) : b == null ? Math.min(v[a] + step * (i - a), Math.max(v[a], end ?? 1e9)) : v[a] + (v[b] - v[a]) * (i - a) / (b - a);
  }
  for (let i = 1; i < v.length; i++) v[i] = Math.max(v[i], v[i - 1]);
  return v.map(x => Math.round(Math.min(x, end || 1e9) * 100) / 100);
}
// 줄의 x 위치 → 초. 짝지은 단어들 사이를 잇고, 바깥은 그 줄의 빠르기로 늘림
function timeAt(p, x){
  if (p.length === 1) return p[0][1] + (x - p[0][0]) / 300;
  let k = p.findIndex(q => q[0] >= x); k = k < 0 ? p.length - 1 : Math.max(1, k);
  const [a, b] = [p[k - 1], p[k]], inside = x >= a[0] && x <= b[0], slope = inside ? (b[1] - a[1]) / Math.max(1, b[0] - a[0]) : (p.at(-1)[1] - p[0][1]) / Math.max(60, p.at(-1)[0] - p[0][0]);
  return inside ? a[1] + (x - a[0]) * slope : x < a[0] ? a[1] + (x - a[0]) * slope : b[1] + (x - b[0]) * slope;
}
// 박자에 맞추기: 코드가 바뀌는 간격은 대개 마디 길이(P)의 배수(반, 1, 2, 4마디...)이므로, 가사로 어림한 시간에 가깝으면서 간격이 고른 시간표를 찾음
const STEP = .1, LEN = [[1, 1.3], [2, 0], [3, 3], [4, .8], [6, 2.4], [8, 1.8], [12, 4], [16, 5], [20, 6], [24, 7], [32, 8], [40, 9], [48, 10], [56, 11], [64, 12], [80, 13], [96, 14], [112, 15]];      // [반 마디 수, 벌점]
// hint: 코드마다 [어림한 초, 믿는 정도(초, 작을수록 믿음), 이보다 앞일 수 없는 초] 또는 null. guide: 처음 시간표(찾는 범위를 좁히는 데 씀)
function pace(hint, guide, end, P, want, opt){
  const n = hint.length, R = opt.range, W = Math.round(2 * R / STEP) + 1, base = guide.map(g => Math.round((g - R) / STEP));
  const cost = (i, b) => { const t = (base[i] + b) * STEP; if (t < 0 || t > end) return 1e6; const h = hint[i]; if (!h) return .02 * Math.abs(t - guide[i]);
    const d = (t - h[0]) / h[1]; return Math.min(opt.cap, d * d) + (h[2] != null && t < h[2] ? Math.min(6, (h[2] - t) * 4) : 0); };
  let D = [0, 1].map(par => Float64Array.from({length: W}, (_, b) => cost(0, b) + par * .5));
  const back = [], slack = Math.max(1, Math.round(P * .09 / STEP)), J = []; for (let j = -slack; j <= slack; j++) J.push([j, (j * STEP / (P * opt.jit)) ** 2]);
  for (let i = 1; i < n; i++) {
    const E = [new Float64Array(W).fill(1e9), new Float64Array(W).fill(1e9)], B = [new Int32Array(W), new Int32Array(W)], shift = base[i] - base[i - 1];
    for (let par = 0; par < 2; par++) for (const [m, c0] of LEN) {
      const np = (par + m) & 1, c = c0 + (par && !(m & 1) ? 1.2 : 0) + (want?.[i - 1] && want[i - 1] !== m ? opt.want : 0), g = m * P / 2 / STEP, Q = D[par], out = E[np], bk = B[np];
      for (const [j, cj] of J) { const s = Math.round(g + j) - shift, cc = c + cj; for (let b = Math.max(0, s), z = Math.min(W, W + s); b < z; b++) { const v = Q[b - s] + cc; if (v < out[b]) { out[b] = v; bk[b] = ((b - s) << 8) | (par << 7) | m; } } }
    }
    for (let p = 0; p < 2; p++) for (let b = 0; b < W; b++) E[p][b] += cost(i, b);
    back.push(B); D = E;
  }
  let p = 0, b = 0, v = 1e18; for (const q of [0, 1]) for (let k = 0; k < W; k++) if (D[q][k] < v) { v = D[q][k]; p = q; b = k; }
  const t = Array(n), m = Array(n - 1).fill(0); t[n - 1] = (base[n - 1] + b) * STEP;
  for (let i = n - 1; i > 0; i--) { const w = back[i - 1][p][b]; m[i - 1] = w & 127; p = w >> 7 & 1; b = w >> 8; t[i - 1] = (base[i - 1] + b) * STEP; }
  return {t, m, v};
}
function beat(lines, spots, at, end, guide, opt = {}){
  opt = {range: 9, cap: 8, jit: .05, want: 2, s0: 1, s1: 1.6, s2: 2.2, mid: 40, prior: 6, ...opt};
  const ks = [], hint = [], line = [];
  lines.forEach((l, i) => { const p = at[i]; l.spots.forEach((k, n) => {
    ks.push(k); line.push([i, n]); if (opt.extra?.[k]) return hint.push(opt.extra[k]); if (!p.length) return hint.push(null);
    const x = spots[k][1] + opt.mid, lo = p[0], hi = p.at(-1), e = timeAt(p, x);
    hint.push(x <= lo[0] + 60 ? [Math.min(e, lo[1] + .3), opt.s0] : x <= hi[0] + 40 ? [e, opt.s1] : [Math.max(e, hi[1]), opt.s2, hi[1]]);
  }); });
  const g = ks.map(k => opt.extra?.[k]?.[0] ?? guide[k]); for (let i = 1; i < g.length; i++) g[i] = Math.max(g[i], g[i - 1]);
  let best = null; const all = [];
  for (const P of opt.P ? [.94, .96, .98, 1, 1.02, 1.04, 1.06].map(f => f * opt.P) : Array.from({length: 45}, (_, i) => 1.5 * 1.022 ** i)) { const r = pace(hint, g, end, P, null, opt); r.v += opt.prior * Math.log(P / 2.2) ** 2; r.P = P; if (!best || r.v < best.v) best = r; }
  // 같은 코드가 같은 순서로 나오는 줄은 박자도 같다고 보고 한 번 더
  const sig = line.map(([i, n], q) => lines[i].spots.map(k => spots[k][0]).join(' ') + '|' + n + '|' + (lines[i].spots.length - 1 === n ? spots[ks[q + 1]]?.[0] : '')), vote = {};
  best.m.forEach((m, q) => { ((vote[sig[q]] ??= {})[m] ??= 0); vote[sig[q]][m]++; });
  const want = best.m.map((m, q) => { const v = Object.entries(vote[sig[q]]).sort((a, b) => b[1] - a[1]); return v[0][1] > 1 ? +v[0][0] : 0; });
  const P = best.P; for (const f of [.98, .99, 1, 1.01, 1.02]) { const r = pace(hint, g, end, P * f, want, opt); r.P = P * f; if (f === .98 || r.v < best.v) best = r; }
  if (best.v > 1e5) return {s: guide};                                  // 악보가 노래보다 길어 박자대로는 다 들어가지 않을 때
  const s = guide.slice(); ks.forEach((k, q) => s[k] = Math.round(best.t[q] * 100) / 100);
  return {s, P: best.P, m: best.m};
}
// at: align의 결과, end: 노래의 길이. opt: beat의 설정(마디 길이 P나 이미 아는 코드 시간 extra를 알 때)
function timeline(lines, spots, at, end, opt){
  const order = [];                                                   // 곡 순서대로: 줄의 첫머리, 이어서 그 줄의 코드들
  lines.forEach((l, i) => { if (!l.spots.length) order.push({i}); l.spots.forEach(k => order.push({i, k})); });
  let t = order.map(({i, k}) => {
    const p = at[i]; if (!p.length) return null;
    return k == null ? timeAt(p, lines[i].words[0]?.[1] ?? 0) : Math.max(0, timeAt(p, spots[k][1]));
  });
  for (let n = 0, top = -1; n < t.length; n++) if (t[n] != null) { if (t[n] < top - 1.5) t[n] = null; else top = Math.max(top, t[n]); }
  t = fill(t, end); if (!t) return null;
  const s = spots.map(() => 0), l = lines.map(() => null);
  order.forEach(({i, k}, n) => { if (k != null) s[k] = t[n]; l[i] ??= t[n]; });
  const b = spots.length > 3 ? beat(lines, spots, at, end || Math.max(...s) + 20, s, opt) : {s};
  // 가사가 있는 줄은 노래가 시작되는 때에, 코드만 있는 줄은 첫 코드에 맞춤
  lines.forEach((x, i) => { const p = at[i], c = x.spots.length ? b.s[x.spots[0]] : null; l[i] = p.length ? timeAt(p, x.words[0]?.[1] ?? 0) : c ?? l[i]; });
  for (let i = 0; i < l.length; i++) l[i] = Math.round(Math.max(l[i], i ? l[i - 1] + .1 : 0) * 100) / 100;
  return {l, s: b.s};
}
// 줄의 시작을 새로 정했을 때(직접 맞추기) 코드의 시간도 함께 옮김. marks: {줄 번호: 초}
function retime(lines, spots, old, marks, end){
  const known = Object.keys(marks).map(Number).sort((a, b) => a - b); if (!known.length) return old;
  let l;
  if (old) {
    const d = known.map(i => marks[i] - old.l[i]);
    l = old.l.map((t, i) => { if (i in marks) return marks[i]; const b = known.findIndex(k => k > i); return t + (b < 0 ? d.at(-1) : b === 0 ? d[0] : d[b - 1] + (d[b] - d[b - 1]) * (i - known[b - 1]) / (known[b] - known[b - 1])); });
    l = fill(l.map(t => Math.max(0, t)), end);
  } else l = fill(lines.map((_, i) => marks[i] ?? null), end);
  const s = spots.map(() => 0);
  lines.forEach((x, i) => {
    const a = l[i], b = Math.max(a + .5, l[i + 1] ?? a + 4), oa = old?.l[i], ob = old && Math.max(oa + .5, old.l[i + 1] ?? oa + 4);
    x.spots.forEach((k, n) => {
      const f = old ? (old.s[k] - oa) / (ob - oa) : x.lyric ? (spots[k][1] - Math.min(x.lyric[2], spots[x.spots[0]][1])) / Math.max(400, x.lyric[3] - x.lyric[2]) * .85 : n / x.spots.length;
      s[k] = Math.round((a + (b - a) * Math.min(.97, Math.max(0, f))) * 100) / 100;
    });
  });
  return {l, s};
}

// ---- 인터넷에서 찾기 (곡 제목과 가수 이름만 보냄) ----
const get = async u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(u, {signal: c.signal}); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); } };
const short = t => t.replace(/\s*[([].*?[)\]]/g, '').trim() || t;
// LRCLIB(시간이 붙은 가사 모음)에서 이 악보와 가장 잘 맞고 영상과 길이가 비슷한 것을 고름.
// 여러 사람이 올린 것이라 틀린 것도 있어, 비슷하게 좋은 것이 셋 이상이면 나머지와 시간이 가장 비슷한 것을 씀
async function findLyrics(S, lines, dur){
  const q = o => 'https://lrclib.net/api/search?' + new URLSearchParams(o), seen = new Set(), all = [];
  for (const o of [{track_name: short(S.title), artist_name: S.artist}, {q: short(S.title) + ' ' + S.artist}, {q: short(S.title)}]) {
    const list = (await get(q(o))).filter(r => r.syncedLyrics && !seen.has(r.syncedLyrics));
    for (const r of list.sort((a, b) => Math.abs(a.duration - dur) - Math.abs(b.duration - dur)).slice(0, 8)) {
      if (seen.has(r.syncedLyrics)) continue; seen.add(r.syncedLyrics);
      const end = Math.max(0, ...lrcWords(r.syncedLyrics).map(w => w[1])); if (dur && (end > dur + 2 || end < dur * .4)) continue;      // 이 영상보다 길거나 시간이 엉터리인 것
      const a = align(lines, r.syncedLyrics), off = Math.abs(r.duration - dur);
      const stage = /\b(live|tour|concert|unplugged)\b/i.test(`${r.trackName} ${r.albumName}`) ? .2 : 0;                        // 공연 실황은 빠르기와 조가 악보와 다름
      if (a.rate > .5) all.push({...a, score: a.rate - Math.min(.5, off / 40) - stage, off, id: r.id, duration: r.duration});
    }
    if (all.some(a => a.score > .75)) break;
  }
  if (!all.length) return null;
  const top = Math.max(...all.map(a => a.score)), good = all.filter(a => a.score > top - .08);
  for (const a of good) {
    a.far = good.filter(b => b !== a).map(b => {
      const d = a.at.flatMap((p, i) => p.length && b.at[i].length ? [Math.abs(p[0][1] - b.at[i][0][1])] : []).sort((x, y) => x - y); return d[d.length >> 1] ?? 99;
    }).sort((x, y) => x - y);
    a.far = a.far[a.far.length - 1 >> 1] ?? 0;
  }
  return good.length > 2 ? good.sort((a, b) => a.far - b.far)[0] : good.sort((a, b) => b.score - a.score)[0];
}
// 위키데이터에 등록된 이 곡의 유튜브 영상. 없으면 []
async function findVideo(S){
  const api = o => get('https://www.wikidata.org/w/api.php?' + new URLSearchParams({format: 'json', origin: '*', ...o}));
  const who = plain(S.artist).replace(/^the /, ''), what = plain(short(S.title));
  const r = await api({action: 'query', list: 'search', srlimit: 10, srsearch: `${short(S.title)} ${S.artist.replace(/^the /i, '')} haswbstatement:P1651`});
  const ids = r.query.search.map(x => x.title).filter(x => /^Q\d+$/.test(x)); if (!ids.length) return [];
  const {entities} = await api({action: 'wbgetentities', ids: ids.join('|'), props: 'claims|labels|descriptions', languages: 'en'});
  const hit = ids.map(i => entities[i]).filter(e => plain(short(e.labels?.en?.value ?? '')) === what && plain(e.descriptions?.en?.value ?? '').includes(who));
  return hit.flatMap(e => e.claims.P1651.map(c => c.mainsnak.datavalue?.value)).filter(v => /^[\w-]{11}$/.test(v));
}
function videoId(text){
  const t = text.trim(); if (/^[\w-]{11}$/.test(t)) return t;
  try {
    const u = new URL(/^https?:/.test(t) ? t : 'https://' + t), h = u.hostname.replace(/^(www|m|music)\./, '');
    const id = h === 'youtu.be' ? u.pathname.slice(1) : /^youtube(-nocookie)?\.com$/.test(h) ? u.searchParams.get('v') ?? u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/]+)/)?.[1] : null;
    return id?.match(/^[\w-]{11}/)?.[0] ?? null;
  } catch { return null; }
}
return {adopt, timeAt, beat, plain, short, readLines, addWords, readWords, align, timeline, retime, findLyrics, findVideo, videoId};
})();
