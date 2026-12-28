// 악보 링크로 곡 추가: Ultimate Guitar 페이지(html)를 읽어(read) 다른 곡과 같은 모양의 악보 그림으로 그림(draw).
// 링크를 넣을 때만 불러옴. 화면과 저장은 index.html, 페이지를 받아 오는 일은 사용자의 중계 서버가 함
window.TabPage = (() => {
const SH = 'C C# D D# E F F# G G# A A# B'.split(' '), FL = 'C Db D Eb E F Gb G Ab A Bb B'.split(' '), ODD = {Cb: 11, Fb: 4, 'E#': 5, 'B#': 0};
const num = x => SH.includes(x) ? SH.indexOf(x) : FL.includes(x) ? FL.indexOf(x) : ODD[x];
const CH = /\[ch\](.*?)\[\/ch\]/g, HEAD = /^\s*\[(?!ch\])([^\]]+)\]\s*(.*)$/;

// html → {title, artist, sections: [{name, lines: [[[코드, 글자]...]...]}], videos: [유튜브 id...], notes: [알릴 말...]}
function read(page){
  const raw = new DOMParser().parseFromString(page, 'text/html').querySelector('.js-store')?.getAttribute('data-content');
  if (!raw) throw Error('악보가 없는 페이지예요. 사이트가 접근을 막았거나 주소가 바뀌었을 수 있어요.');
  const {tab: t, tab_view: v} = JSON.parse(raw).store.page.data, text = v?.wiki_tab?.content;
  if (!['Chords', 'Ukulele Chords'].includes(t.type) || !text) throw Error('코드 악보가 아니에요. 제목 옆에 Chords라고 적힌 악보의 링크를 넣어 주세요.');
  const notes = [], tune = (v.meta?.tuning?.value ?? 'E A D G B E').split(' '), by = 'E A D G B E'.split(' ').map((b, i) => (((num(tune[i]) ?? 99) - num(b) + 6) % 12 + 12) % 12 - 6);
  let move = +(v.meta?.capo ?? 0) || 0;                                 // 카포나 전체를 내린 조율은 피아노의 실제 음으로 옮김
  if (tune.length === 6 && new Set(by).size === 1) move += by[0]; else notes.push('기타 조율이 특별한 악보라 코드의 음이 다를 수 있어요.');
  let names = FL;
  const up = c => {
    c = c.trim().replace(/\*/g, '').replace(/^([A-G][#b]?)\(([b#]9)\)$/, '$17$2');
    return move ? c.replace(/(^|\/)([A-G][#b]?)/g, (_, a, n) => a + names[((num(n) + move) % 12 + 12) % 12]) : c;
  };
  if (move && ![...text.matchAll(CH)].some(m => /^(Bb|Eb|Ab|Db|F(?!#))/.test(up(m[1])))) names = SH;
  const bare = l => l.replace(CH, '$1'), hasChord = l => l.includes('[ch]');
  const chords = l => { const out = []; let p = 0, s = ''; for (const m of l.matchAll(CH)) { s += l.slice(p, m.index); out.push([s.length, up(m[1])]); s += m[1]; p = m.index + m[0].length; } return [out, s + l.slice(p)]; };
  const L = text.replace(/\r/g, '').replace(/\t/g, '    ').split('\n').map(l => l.replace(/\[\/?tab\]/g, '').trimEnd());
  const secs = [], open = name => secs.push({name, lines: []}), add = seg => { if (!secs.length) open(''); secs.at(-1).lines.push(seg); };
  const headed = L.some(l => HEAD.test(l)); let begun = false, gap = false, lost = 0;
  for (let i = 0; i < L.length;) {
    let l = L[i++]; if (!l.trim()) { gap = true; continue; }
    const h = l.match(HEAD); if (h) { begun = true; gap = false; }
    if (!begun) { if (headed || !hasChord(l)) continue; begun = true; }      // 악보 앞의 설명글과 운지표
    if (/https?:\/\//.test(l)) continue;
    if (gap && secs.at(-1)?.lines.length) open('');
    gap = false;
    if (h) { open(h[1].trim()); l = h[2]; if (!l.trim()) continue; }
    if (/^\s*[A-Ga-g][#b]?\s*\|[-\d|]/.test(l)) { lost++; continue; }       // 타브 줄
    const [cs, s] = chords(l); if (!cs.length) { add([['', l.trim()]]); continue; }
    if (cs.length === 1 && /(^|\s)[xX\d]{6}(\s|$)/.test(s)) continue;       // 운지표
    const rest = l.replace(CH, ''), next = L[i] ?? '';
    if (next.trim() && !hasChord(next) && !/^\s*\[/.test(next) && !next.includes('|-')) {
      i++; const lead = Math.min(next.length - next.trimStart().length, cs[0][0]), w = next.slice(lead), at = cs.map(([c, x]) => [c - lead, x]);
      const seg = [['', w.slice(0, at[0][0]) + ' '.repeat(Math.min(3, Math.max(0, at[0][0] - w.length)))]];
      at.forEach(([c, x], k) => { const e = at[k + 1]?.[0]; seg.push([x, w.slice(c, e) + (e > w.length ? ' '.repeat(Math.min(3, e - Math.max(c, w.length))) : '')]); });
      add(seg.filter(z => z[0] || z[1]));
    } else {
      const again = (rest.match(/\(?x ?\d+\)?/gi) ?? []).join(' ');
      if (again) cs.push([0, '']);
      for (let k = 0; k < cs.length; k += 8) add(cs.slice(k, k + 8).map(([, x]) => [x, x ? '' : '  ' + again]));       // 코드만 있는 긴 줄은 8개씩
    }
  }
  if (lost) notes.push('기타 타브 줄은 뺐어요.');
  // 같은 노래의 악보들에 적힌 영상: 이 악보의 것을 먼저, 나머지는 많이 적힌 순서로. 공연 영상은 뺌
  const seen = new Map(), vote = (r, n) => { if (!/live/i.test(r?.performance ?? '')) for (const u of r?.video_urls ?? []) { const id = window.Sync.videoId(u); if (id) seen.set(id, (seen.get(id) ?? 0) + n); } };
  vote(t.recording, 100); for (const o of v.versions ?? []) vote(o.recording, 1);
  return {title: t.song_name, artist: t.artist_name, sections: secs.filter(s => s.lines.length), videos: [...seen].sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 3), notes};
}

// 화면 밖에서 줄을 배치한 뒤 같은 자리에 그림으로 옮김. → {image, width, height, spots, words}
const CSS = `:host{position:absolute;left:-9999px;top:0;width:590px;-webkit-text-size-adjust:none;text-size-adjust:none}
#b{width:590px;box-sizing:border-box;color:#14063a;font:500 24px/1 Figtree;padding:4px 24px 40px 37px;text-align:left}
h2{display:table;font:500 18px/27px Figtree;color:#645c78;padding:0 15px;margin:0 0 14px}h2:not(:first-child){margin-top:26px}
p{margin:0;line-height:77px;white-space:pre-wrap;overflow-wrap:break-word}.tight p{line-height:64px}p.x,.tight p.x{line-height:40px;margin:10px 0 12px}
s{position:relative;text-decoration:none}b{position:absolute;left:6px;bottom:31px;font:700 24px/28px Figtree;white-space:pre}
p.o,.tight p.o{line-height:54px;white-space:normal}p.o s{margin-right:20px;margin-left:6px}p.o b{position:static}.gap{height:26px}`;
const TALL = 14200;                                                    // 아이폰이 한 번에 그릴 수 있는 크기(약 1,670만 점)
async function draw({sections}){
  await Promise.all(['500 24px Figtree', '700 24px Figtree'].map(f => document.fonts.load(f)));
  const host = document.body.appendChild(document.createElement('div')), root = host.attachShadow({mode: 'open'});
  root.innerHTML = `<style>${CSS}</style><div id="b"></div>`; const body = root.getElementById('b'), el = (n, c, t) => { const e = document.createElement(n); if (c) e.className = c; if (t) e.textContent = t; return e; };
  try {
    sections.forEach((s, n) => {
      if (s.name) body.append(el('h2', '', s.name)); else if (n) body.append(el('div', 'gap'));
      for (const l of s.lines) {
        const sung = l.some(x => /\p{L}{2}/u.test(x[1])) || l.some((x, i) => x[1].trim() && i < l.length - 1), p = el('p', !l.some(x => x[0]) ? 'x' : sung ? '' : 'o');
        for (const [c, t] of l) { if (c) p.appendChild(el('s')).append(el('b', '', c)); p.append(t || (c ? ' ' : '')); }
        body.append(p);
      }
    });
    if (body.offsetHeight * 2 > TALL) body.className = 'tight';
    const R = e => e.getBoundingClientRect(), left = R(body).left, top = R(body).top;
    const spread = p => {
      const B = [...p.querySelectorAll('b')]; for (const e of B) { e.parentNode.style.marginLeft = ''; e.style.left = ''; }
      B.forEach((e, i) => { if (!i) return; const q = R(B[i - 1]), r = R(e); if (Math.abs(q.top - r.top) < 5 && r.left < q.right + 12) e.parentNode.style.marginLeft = q.right + 12 - r.left + 'px'; });
    };
    for (const p of body.querySelectorAll('p:not(.o)')) {
      const one = parseFloat(getComputedStyle(p).lineHeight) + 5, high = () => R(p).height > one; spread(p);
      if (high()) { for (const f of [23, 22, 21]) { p.style.fontSize = f + 'px'; spread(p); if (!high()) break; } if (high()) { p.style.fontSize = ''; spread(p); } }     // 조금만 긴 줄은 글자를 살짝 줄여 한 줄로
      for (let k = 0; k < 8; k++) {
        const B = [...p.querySelectorAll('b')], i = B.findIndex(e => R(e).right - left > 584); if (i < 0) break;
        const e = B[i], r = R(e), over = r.right - left - 584, q = i ? R(B[i - 1]) : null;
        if (!q || Math.abs(q.top - r.top) > 5 || r.left - over > q.right + 10) e.style.left = 6 - over + 'px';               // 화면 밖 코드는 왼쪽으로 당기고
        else { e.parentNode.before(document.createElement('br')); spread(p); }                                              // 자리가 없으면 줄을 바꿈
      }
    }
    const width = 1180, height = Math.ceil(body.offsetHeight) * 2; if (height > TALL) throw Error('악보가 너무 길어서 앱에 넣을 수 없어요.');
    const c = document.createElement('canvas'), g = c.getContext('2d', {alpha: false}), spots = [], words = []; c.width = width; c.height = height;
    g.fillStyle = '#f3f0df'; g.fillRect(0, 0, width, height); g.scale(2, 2); g.textBaseline = 'alphabetic';
    for (const h of body.querySelectorAll('h2')) { const r = R(h), x = r.left - left, y = r.top - top, w = r.width, d = 13.5; g.fillStyle = '#d9d5cb'; g.beginPath(); g.arc(x + d, y + d, d, Math.PI / 2, -Math.PI / 2); g.arc(x + w - d, y + d, d, -Math.PI / 2, Math.PI / 2); g.fill(); }
    const walk = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let n; n = walk.nextNode();) {
      const box = n.parentNode, st = getComputedStyle(box), px = parseFloat(st.fontSize), chord = box.tagName === 'B'; g.font = `${st.fontWeight} ${px}px Figtree`; g.fillStyle = st.color;
      const m = g.measureText('x'), up = m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
      for (const w of n.data.matchAll(/\S+/g)) {
        range.setStart(n, w.index); range.setEnd(n, w.index + w[0].length);
        const r = range.getClientRects()[0]; if (!r) continue; const x = r.left - left, base = r.top - top + r.height * up;
        g.fillText(w[0], x, base);
        if (box.tagName !== 'H2' && !chord) words.push([w[0], Math.round(x * 2), Math.round((x + r.width) * 2), Math.round((base - px * .33) * 2)]);
      }
      if (chord) { const r = R(box); spots.push([n.data, Math.round((r.left - left) * 2), Math.round((r.right - left) * 2), Math.round(r.top + r.bottom - 2 * top)]); }
    }
    const image = c.toDataURL('image/webp', .9); c.width = 0;
    return {image, width, height, spots, words};
  } finally { host.remove(); }
}
return {read, draw};
})();
