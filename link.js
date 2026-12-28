// 악보 글로 곡 추가: Ultimate Guitar 화면에서 복사한 글을 읽어(read) 다른 곡과 같은 모양의 악보 그림으로 그림(draw).
// 곡을 추가할 때만 불러옴. 화면과 저장은 index.html이 함
window.TabPage = (() => {
const SH = 'C C# D D# E F F# G G# A A# B'.split(' '), FL = 'C Db D Eb E F Gb G Ab A Bb B'.split(' '), ODD = {Cb: 11, Fb: 4, 'E#': 5, 'B#': 0};
const num = x => SH.includes(x) ? SH.indexOf(x) : FL.includes(x) ? FL.indexOf(x) : ODD[x];
const CH = /\[ch\](.*?)\[\/ch\]/g, HEAD = /^\s*\[(?!ch\])([^\]]+)\]\s*(.*)$/;

// 사이트 화면에서 복사한 글 → 코드 표시([ch])를 다시 붙여 build로. 제목 줄이 없으면 링크에서 제목과 가수를 읽음. capo: 사용자가 고른 카포
// 카포를 알 수 없으면 {ask: true}를 돌려줌(아이패드 화면에서는 카포 숫자가 단추라 복사되지 않고, 아이폰 화면에서는 카포가 없으면 Capo 줄도 없음)
const NAME = /^[|(]*([A-G][#b]?(?:maj|min|dim|aug|sus|add|alt|M|m|\d|[#b+°-]|\((?:maj|add|no|sus|[#b]|\d|,)+\))*(?:\/[A-G][#b]?)?)[*)|,]*$/, FILL = /^(?:\(?\d*[xX]\d*\)?|[|:%\/\-–—.,~*()]+|N\.?C\.?|\(?x ?\d+\)?|\d\)|&)$/i;
function mark(l){
  const w = l.match(/\S+/g) ?? [], n = w.filter(x => NAME.test(x)).length;
  if (!n || w.some(x => !NAME.test(x) && !FILL.test(x)) && (n < 2 || n * 2 < w.length || /^A\s+[a-z]/.test(l.trim()))) return l;
  return l.replace(/\S+/g, x => { const m = x.match(NAME); return m ? x.replace(m[1], `[ch]${m[1]}[/ch]`) : x; });
}
const cap = s => decodeURIComponent(s).split('-').map(w => w[0] ? w[0].toUpperCase() + w.slice(1) : w).join(' ');
function read(copied, url, capo){
  url ??= copied.match(/^Link: (\S+)$/m)?.[1];
  let L = copied.replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u200b\ufeff]/g, '').split('\n');
  const head = L.map(l => l.trim().match(/^(.+?)(?: \(?ver(?:sion)? ?\d+\)?)? (?:Ukulele )?Chords(?: \(?ver(?:sion)? ?\d+\)?)? by (.+)$/i)).find(Boolean), link = url?.match(/\/tab\/([^\/]+)\/(.+?)-(?:ukulele-)?chords-\d+/);
  if (url && !link && /-(?!chords)[a-z]+-\d+$/.test(url)) throw Error('코드 악보의 링크가 아니에요. 제목 옆에 Chords라고 적힌 악보의 링크를 넣어 주세요.');
  if (!head && !link) throw Error('곡 제목을 찾지 못했어요. 제목부터 다시 복사하거나 아래에 악보 링크도 넣어 주세요.');
  const slim = t => t.normalize('NFKD').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
  if (head && link && slim(head[1]) !== slim(link[2]) && slim(head[2]) !== slim(link[1])) throw Error(`붙여 넣은 악보는 ${head[1]}인데 링크는 다른 곡이에요. 악보를 다시 복사하거나 링크를 비워 주세요.`);
  const all = L.join('\n'), tune = all.match(/Tuning: ?((?:[A-G][#b]? ?){6})/)?.[1].trim();
  // 악보 부분만 남김: 위쪽 단추와 정보, 아래쪽 평가와 댓글을 뺌
  const first = L.findIndex(l => HEAD.test(l) || (mark(l).match(CH) ?? []).length > 1);
  if (first < 0) throw Error('붙여 넣은 글에 코드가 없어요. 악보 화면에서 전체 선택을 하고 복사해 주세요.');
  const top = L.findLastIndex((l, i) => i < first && /^(?:pdf|transpose|listen|simplify|guitar tuner|.*Tuning:.*Key:.*|Videos:.*)$/i.test(l.trim())) + 1;
  let end = L.findIndex((l, i) => i > first && /^(?:(?:please,? )?rate this tab|last update:.*|related tabs|more versions|[\d,]+ comments?)$/i.test(l.trim())); if (end < 0) end = L.length;
  while (end > top && /^x?$/i.test(L[end - 1].trim())) end--;
  const said = all.match(/^.*?Capo: ?(no capo|\d+)/im)?.[1] ?? L.slice(top, end).join('\n').match(/\b(no capo|capo\D{0,12}?(?:\d+))/i)?.[1];
  if (capo == null) { if (!said && !(head && tune && !/Capo:/i.test(all))) return {ask: true}; capo = !said || /^no/i.test(said) ? 0 : +said.match(/\d+/)[0]; }
  L = L.slice(top, end).map(l => /^[\s\d|()\-hpbrxX\/\\~.]*(?:--|\|)[\s\d|()\-hpbrxX\/\\~.]*$/.test(l) ? 'e|--' : mark(l));     // 좁은 화면에서 잘린 타브 줄도 한꺼번에 뺌
  // 악보 앞 설명글에 [Coda] 같은 말이 있어도, 바로 뒤에 코드 줄이 오는 제목부터 시작
  const start = L.findIndex((l, i) => HEAD.test(l) && [l, ...L.slice(i + 1).filter(x => x.trim()).slice(0, 2)].some(x => x.includes('[ch]')));
  if (start > 0) L = L.slice(start);
  const t = {title: head?.[1] ?? cap(link[2]), artist: head?.[2] ?? cap(link[1])}, r = build(t, L.join('\n'), tune, capo);
  if (!r.sections.some(s => s.lines.some(l => l.some(x => x[0])))) throw Error('붙여 넣은 글에 코드가 없어요. 악보 화면에서 전체 선택을 하고 복사해 주세요.');
  // 책갈피가 함께 복사한 영상: 이 악보의 것을 먼저, 나머지는 많이 적힌 순서로
  const seen = new Map(); for (const u of (copied.match(/^Videos: (.*)$/m)?.[1] ?? '').split(' ')) { const id = window.Sync.videoId(u); if (id) seen.set(id, (seen.get(id) ?? (seen.size ? 0 : 100)) + 1); }
  r.videos = [...seen].sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 3);
  return r;
}

// 코드가 [ch]…[/ch]로 표시된 글 → {title, artist, sections: [{name, lines: [[[코드, 글자]...]...]}], notes: [알릴 말...]}
function build(t, text, tuning, capo){
  const notes = [], tune = (tuning ?? 'E A D G B E').split(' '), by = 'E A D G B E'.split(' ').map((b, i) => (((num(tune[i]) ?? 99) - num(b) + 6) % 12 + 12) % 12 - 6);
  let move = capo;                                 // 카포나 전체를 내린 조율은 피아노의 실제 음으로 옮김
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
  return {...t, sections: secs.filter(s => s.lines.length), notes};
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
// 사파리 책갈피: 사용자가 열어 둔 악보 화면에서 누르면 제목, 카포, 악보, 적혀 있는 유튜브 주소를 복사함. 문자열로 바꿔 쓰므로 바깥 변수를 쓰지 않음
const BOOK = function(){
  const D = document, one = s => (s || '').replace(/\s+/g, ' ').trim(), old = D.getElementById('pianocopy'); old && old.remove();
  const pre = D.querySelector('pre'), H = D.querySelector('h1'), h = H ? one(/ by \S/.test(one(H.innerText)) ? H.innerText : H.parentElement.innerText) : '', box = D.createElement('div'), b = D.createElement('button'), page = D.body.innerText;
  box.id = 'pianocopy'; box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(20,6,58,.75);display:flex;align-items:center;justify-content:center';
  b.style.cssText = 'font:700 22px/1.5 sans-serif;padding:24px 32px;border:0;border-radius:24px;background:#7f14ff;color:#fff;max-width:80%;white-space:pre-line'; box.append(b); D.body.append(box);
  const say = t => { b.textContent = t; b.onclick = () => box.remove(); };
  if (!pre || !/chords/i.test(h)) return say('여기에는 코드 악보가 없어요.\n제목에 Chords라고 적힌 악보에서 눌러 주세요.');
  const cut = page.indexOf('[') < 0 ? page : page.slice(0, page.indexOf(one(pre.innerText.split('\n').find(l => l.trim())))), cap = (cut.match(/Capo:\s*(no capo|\d+)/i) || [])[1], tune = (page.match(/Tuning:\s*((?:[A-G][#b]? ?){6})/) || [])[1];
  let v = []; try { const j = D.querySelector('.js-store'), d = (j ? JSON.parse(j.dataset.content) : window.UGAPP).store.page.data; if (location.pathname.endsWith('-' + d.tab.id)) v = [d.tab, ...(d.tab_view.versions || [])].map(t => t.recording).filter(x => x && !/live/i.test(x.performance || '')).flatMap(x => x.video_urls || []); } catch (e) {}
  const text = [h, 'Tuning: ' + one(tune || 'E A D G B E'), 'Capo: ' + (cap || (/Capo:/i.test(cut) ? '' : 'no capo')), 'Link: ' + location.href.split(/[?#]/)[0], 'Videos: ' + v.join(' '), '', pre.innerText, 'Related tabs'].join('\n');
  const done = () => { say('악보를 복사했어요.\n피아노 코드 앱으로 돌아가세요.'); setTimeout(() => box.remove(), 2500); };
  const hand = () => { const a = D.createElement('textarea'); a.value = text; box.append(a); a.select(); const ok = D.execCommand('copy'); a.remove(); ok ? done() : say('복사하지 못했어요. 책갈피를 다시 눌러 주세요.'); };
  const go = f => { try { navigator.clipboard.writeText(text).then(done, f); } catch (e) { f(); } };
  go(() => { b.textContent = '여기를 눌러 악보 복사'; b.onclick = () => go(hand); });
};
const book = 'javascript:' + encodeURIComponent(`(${BOOK})()`);
return {read, draw, book};
})();
