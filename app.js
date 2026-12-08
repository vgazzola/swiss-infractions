(() => {
const CASES = window.CASES, BASE = window.BASE, I18N = window.I18N, VAL = window.I18N_VALUES;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LANGS = ['en','fr','de','it'];

// ---------- state ----------
function initialLang(){
  const u = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(u)) return u;
  const s = localStorage.getItem('cvp-lang'); if (LANGS.includes(s)) return s;
  const n = (navigator.language||'en').slice(0,2).toLowerCase();
  return LANGS.includes(n) ? n : 'en';
}
const state = { lang: initialLang(), unit:'persons', incExcl:false, f:{}, q:'', sort:{k:'year',dir:-1} };

// ---------- i18n helpers ----------
const t = (key, vars={}) => {
  let s = (I18N[state.lang] && I18N[state.lang][key]) ?? I18N.en[key] ?? key;
  for (const [k,v] of Object.entries(vars)) s = s.replace('{'+k+'}', v);
  return s;
};
const lab = (dim, v) => {
  if (v == null || v === '') return t('na');
  const m = VAL[dim] && VAL[dim][v];
  return m ? (m[state.lang] || m.en) : String(v);
};
const unitWord = () => t('unitWord'+state.unit);
function applyStatic(){
  document.documentElement.lang = state.lang;
  document.title = t('htmlTitle');
  document.querySelectorAll('[data-i18n]').forEach(el => el.innerHTML = t(el.dataset.i18n));
  document.querySelectorAll('[data-i18n-ph]').forEach(el => el.placeholder = t(el.dataset.i18nPh));
  document.querySelectorAll('[data-i18n-title]').forEach(el => el.title = t(el.dataset.i18nTitle));
  document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  document.querySelectorAll('#langSeg button').forEach(b => { b.classList.toggle('on', b.dataset.lang===state.lang); b.setAttribute('aria-pressed', b.dataset.lang===state.lang); });
}

const SEV = ['Prison (served)','Suspended prison','Community service','Fine / day-fines','No penalty','Not reported / other'];
const SEVCOL = ['var(--ink)','var(--red)','var(--red-2)','var(--red-3)','var(--red-4)','var(--line)'];

// ---------- filtering ----------
function base(){ return CASES.filter(c => state.incExcl || !c.excluded); }
// state.f[dim] is a Set of selected values: OR within a dimension, AND across dimensions
function match(c, skip){
  for (const [d,set] of Object.entries(state.f)){
    if (d === skip || !set.size) continue;
    if (!set.has(String(c[d]))) return false;
  }
  return true;
}
const isOn = (d,v) => !!state.f[d] && state.f[d].has(String(v));
const hasSel = d => !!state.f[d] && state.f[d].size > 0;
function filtered(skip){ return base().filter(c => match(c, skip)); }
// count in current unit; persons = distinct names
function count(list, key){
  const m = new Map();
  if (state.unit === 'convictions'){
    for (const c of list){ const k = key(c); m.set(k,(m.get(k)||0)+1); }
  } else {
    const seen = new Map();
    for (const c of list){ const k = key(c); if(!seen.has(k)) seen.set(k,new Set()); seen.get(k).add(c.name); }
    for (const [k,s] of seen) m.set(k,s.size);
  }
  return m;
}
const total = list => state.unit === 'convictions' ? list.length : new Set(list.map(c=>c.name)).size;
const otherFilters = dim => Object.keys(state.f).some(d => d !== dim);
const fmtPct = (x, d=1) => x.toLocaleString(state.lang==='en'?'en-GB':state.lang+'-CH', {minimumFractionDigits:d, maximumFractionDigits:d});

function toggle(d,v){
  v = String(v);
  const set = state.f[d] || (state.f[d] = new Set());
  set.has(v) ? set.delete(v) : set.add(v);
  if (!set.size) delete state.f[d];
  render();
}

// ---------- tooltip ----------
const tip = $('#tip');
document.addEventListener('mousemove', e => {
  const el = e.target.closest('[data-tip]');
  if (!el){ tip.style.opacity = 0; return; }
  tip.innerHTML = el.dataset.tip; tip.style.opacity = 1;
  const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
  tip.style.left = x + 'px'; tip.style.top = (e.clientY + 16) + 'px';
});

// ---------- generic bar list ----------
function bars(el, dim, entries, opts={}){
  const tot = opts.total;
  const max = Math.max(1, ...entries.map(e => Math.max(e[1]/tot*100, opts.base?.[e[0]] ?? 0)));
  el.innerHTML = entries.map(([k,v]) => {
    const pct = tot ? v/tot*100 : 0;
    const b = opts.base?.[k];
    const isSel = isOn(dim,k);
    const dim_ = hasSel(dim) && !isSel;
    const tipTxt = `<b>${esc(lab(dim,k))}</b><br>${v} ${unitWord()} · ${fmtPct(pct)}%` + (b!=null?`<br>${t('baseline')} ${fmtPct(b)}%`:'');
    return `<div class="row ${isSel?'sel':''} ${dim_?'dim':''}" data-d="${dim}" data-v="${esc(k)}" data-tip="${esc(tipTxt)}" tabindex="0" role="button" aria-pressed="${isSel}">
      <div class="lab">${esc(lab(dim,k))}</div>
      <div class="track"><div class="fill" style="width:${pct/max*100}%"></div>${b!=null?`<div class="base" style="left:${b/max*100}%"></div>`:''}</div>
      <div class="val"><b>${v}</b> ${pct.toFixed(0)}%</div></div>`;
  }).join('') + (opts.note ? `<div class="note">${opts.note}</div>` : '');
}
document.addEventListener('click', e => {
  const r = e.target.closest('[data-d]');
  if (r) toggle(r.dataset.d, r.dataset.v);
});
document.addEventListener('keydown', e => {
  if ((e.key==='Enter'||e.key===' ') && e.target.matches('[data-d]')){ e.preventDefault(); toggle(e.target.dataset.d, e.target.dataset.v); }
  if (e.key==='Escape') closeDrawer();
});

// ---------- KPIs ----------
function kpis(){
  const L = filtered();
  const persons = new Set(L.map(c=>c.name));
  const P = [...persons].map(n => L.find(c=>c.name===n));
  const w = P.filter(c=>c.gender==='F').length;
  const prison = L.filter(c=>c.severity==='Prison (served)').length;
  $('#kpis').innerHTML = `
    <div class="kpi"><b>${persons.size}</b><span>${t('kPoliticians')}</span></div>
    <div class="kpi"><b>${L.length}</b><span>${t('kConvictions')}</span></div>
    <div class="kpi"><b>${P.length?(w/P.length*100).toFixed(0):0}%</b><span>${t('kWomen')} <span class="vs">${t('kWomenVs')}</span></span></div>
    <div class="kpi"><b>${prison}</b><span>${t('kPrison')}</span></div>`;
}

// ---------- canton tile map ----------
const TILES = {BS:[2,0],SH:[5,0],JU:[1,1],BL:[2,1],SO:[3,1],AG:[4,1],ZH:[5,1],TG:[6,1],AR:[7,1],
  NE:[1,2],BE:[2,2],LU:[3,2],ZG:[4,2],SZ:[5,2],SG:[6,2],AI:[7,2],
  VD:[1,3],FR:[2,3],OW:[3,3],NW:[4,3],UR:[5,3],GL:[6,3],GR:[7,3],
  GE:[0,4],VS:[2,4],TI:[5,4],'CH (national party)':[7,4]};
const cantonLabel = k => k==='CH (national party)' ? t('natParty') : k;
function shade(v,max){
  if (!v) return null;
  const r = v/max;
  return r>0.75?'var(--red)':r>0.5?'var(--red-2)':r>0.25?'var(--red-3)':'var(--red-4)';
}
function map(){
  const L = filtered('canton'); const m = count(L, c=>c.canton); const max = Math.max(1,...m.values());
  $('#map').innerHTML = Object.entries(TILES).map(([k,[x,y]])=>{
    const v = m.get(k)||0; const bg = shade(v,max);
    const name = k.startsWith('CH')?'CH':k;
    const fg = v/max>0.5 ? 'color:#fff' : '';
    return `<button class="tile ${v?'':'zero'} ${isOn('canton',k)?'sel':''}" style="grid-column:${x+1};grid-row:${y+1};${bg?`background:${bg};`:''}${fg}"
      data-d="canton" data-v="${esc(k)}" data-tip="<b>${esc(cantonLabel(k))}</b><br>${v} ${unitWord()}">${name}<em>${v}</em></button>`;
  }).join('');
  const R = filtered('region'); const rm = count(R, c=>c.region); const rt = total(R);
  bars($('#regions'),'region',[...rm].filter(([k])=>k!=='National party').sort((a,b)=>b[1]-a[1]),
    {total:rt, base:BASE.region, note:t('regionNote')});
}

// ---------- party ----------
const PARTY_ORDER = ['SVP/UDC','FDP/PLR','Mitte/CVP/PDC','SP/PS','Greens','GLP','Lega / MCG','Far-right / small right','Far-left','Independent / local list','Unknown'];
function party(){
  const L = filtered('party'); const m = count(L,c=>c.party); const tt = total(L);
  bars($('#party'),'party',PARTY_ORDER.filter(p=>m.has(p)).map(p=>[p,m.get(p)]),
   {total:tt, base:BASE.party, note: otherFilters('party') ? t('partyNoteFiltered') : t('partyNote')});
}

// ---------- gender ----------
function gender(){
  const L = filtered('gender'); const m = count(L,c=>c.gender); const tt = total(L)||1;
  const f = (m.get('F')||0), mm = (m.get('M')||0); const fp = f/tt*100;
  const sel = hasSel('gender') ? [...state.f.gender].map(v=>lab('gender',v)).join(', ') : '';
  const st = (label, pct, clk) => `<div><div class="gl"><span>${label}</span><span class="num">${fmtPct(pct)} ${t('gPctWomen')}</span></div>
     <div class="stack ${clk?'clk':''}"><div class="f" style="width:${Math.max(pct,0)}%" ${clk?`data-d="gender" data-v="F" data-tip="<b>${esc(lab('gender','F'))}</b><br>${f} ${unitWord()}"`:''}>${pct>=8?pct.toFixed(0)+'%':''}</div><div class="m" ${clk?`data-d="gender" data-v="M" data-tip="<b>${esc(lab('gender','M'))}</b><br>${mm} ${unitWord()}"`:''}></div></div></div>`;
  $('#gender').innerHTML = `<div class="gbars">
    ${st(`<b>${t('gConvicted')}</b> (${f} ${t('gW')} · ${mm} ${t('gM')})${sel?` — ${t('gFiltered')}: ${esc(sel)}`:''}`, fp, true)}
    ${st(t('gNR'), BASE.gender.F)}
    ${st(t('gAll'), BASE.gender.F_convicted_all)}
  </div><div class="note">${otherFilters('gender') ? t('gNoteFiltered') : t('gNote')}${t('gClick')}</div>`;
}


// ---------- political position (Sotomo/UZH/Tages-Anzeiger 2014, 2010–14 positions) ----------
// x: left (−) / right (+); y: progressive-liberal (+) / conservative (−); values in % read off the source chart.
const POS = {
  PS:{x:-51,y:25,q:'LP'}, Verts:{x:-52,y:22,q:'LP'}, PST:{x:-50,y:11,q:'LP'},
  PVL:{x:11,y:41,q:'RP'}, PDC:{x:21,y:42,q:'RP'}, PLR:{x:38,y:40,q:'RP'},
  UDC:{x:40,y:-33,q:'RC'}, Lega:{x:9,y:-38,q:'RC'}, UDF:{x:24,y:-46,q:'RC'},
  DS:{x:-31,y:-40,q:'LC'}
};
const QUADS = ['LP','RP','RC','LC'];
function posOf(c){
  const r = c.party_raw || '';
  switch (c.party){
    case 'SVP/UDC': return 'UDC';
    case 'FDP/PLR': return 'PLR';
    case 'Mitte/CVP/PDC': return 'PDC';
    case 'SP/PS': return 'PS';
    case 'Greens': return 'Verts';
    case 'GLP': return 'PVL';
    case 'Far-left': return 'PST';
    case 'Lega / MCG': return /MCG/.test(r) ? 'MCG' : /Ticinesi/.test(r) ? 'Lega' : 'INDEP';
    case 'Far-right / small right': return /UDF|EDU/.test(r) ? 'UDF' : /Schweizer Demokraten/.test(r) ? 'DS' : 'XRIGHT';
    case 'Independent / local list': return 'INDEP';
    default: return 'UNK';
  }
}
CASES.forEach(c => c.pos = posOf(c));
const FAM = {
  'Defamation / slander / insult':'speech','Racial discrimination / hate speech (261bis)':'speech',
  'Abuse of office / breach of official secrecy':'office','Corruption / acceptance of advantage':'office','Electoral fraud':'office',
  'Financial/property (fraud, embezzlement, forgery, theft)':'financial',
  'Violence (incl. domestic)':'violence','Sexual offences':'violence','Coercion / threats / stalking':'violence',
  'Road traffic (DUI, speeding, unfit driving)':'traffic','Drugs':'traffic',
  'Protest / activism (civil disobedience)':'activism',
  'Environment / hunting / animal / regulatory':'other','Other':'other'
};
const FAMS = ['speech','office','financial','violence','traffic','activism','other'];
const FAMCOL = {speech:'#d52b1e',office:'#1f4e79',financial:'#c98b14',violence:'#6b2d5c',traffic:'#2e7d6b',activism:'#7aa33a',other:'#9b978d'};

function arc(cx,cy,r0,r1,a0,a1){
  const p = (r,a)=>[cx+r*Math.sin(a), cy-r*Math.cos(a)];
  if (a1-a0 >= Math.PI*2-1e-6) a1 = a0 + Math.PI*2 - 1e-4;
  const large = (a1-a0) > Math.PI ? 1 : 0;
  const [x0,y0]=p(r1,a0),[x1,y1]=p(r1,a1),[x2,y2]=p(r0,a1),[x3,y3]=p(r0,a0);
  return `M${x0},${y0}A${r1},${r1} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 ${large} 0 ${x3},${y3}Z`;
}
function positions(){
  const L = filtered('pos');
  const W=680,H=540,m={l:34,r:20,t:30,b:30};
  const X = v => m.l + (v+60)/115*(W-m.l-m.r), Y = v => m.t + (55-v)/110*(H-m.t-m.b);
  const qlabel = {LP:[X(-58),Y(52),'start'], RP:[X(53),Y(52),'end'], RC:[X(53),Y(-52),'end'], LC:[X(-58),Y(-52),'start']};
  const groups = {};
  for (const c of L){ (groups[c.pos] ||= []).push(c); }
  const placed = Object.keys(POS).filter(k=>groups[k]);
  const maxN = Math.max(1,...placed.map(k=>total(groups[k])));
  // bubbles with simple collision relaxation; a thin leader line joins each bubble to its true position
  const B = placed.map(k=>{ const n=total(groups[k]); return {k,n,x0:X(POS[k].x),y0:Y(POS[k].y),x:X(POS[k].x),y:Y(POS[k].y),r:9+25*Math.sqrt(n/maxN)}; });
  for (let it=0; it<120; it++){
    for (let i=0;i<B.length;i++) for (let j=i+1;j<B.length;j++){
      const a=B[i],b=B[j]; let dx=b.x-a.x, dy=b.y-a.y; let d=Math.hypot(dx,dy)||0.01; const need=a.r+b.r+3;
      if (d<need){ const push=(need-d)/2; dx/=d; dy/=d; a.x-=dx*push; a.y-=dy*push; b.x+=dx*push; b.y+=dy*push; }
    }
    for (const b of B){ b.x += (b.x0-b.x)*0.02; b.y += (b.y0-b.y)*0.02; b.x=Math.max(m.l+b.r,Math.min(W-m.r-b.r,b.x)); b.y=Math.max(m.t+b.r,Math.min(H-m.b-b.r,b.y)); }
  }
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('hPos'))}">
    <rect x="${X(-60)}" y="${Y(55)}" width="${X(0)-X(-60)}" height="${Y(0)-Y(55)}" class="qbg"/>
    <rect x="${X(0)}" y="${Y(0)}" width="${X(55)-X(0)}" height="${Y(-55)-Y(0)}" class="qbg"/>
    ${[-50,-25,25,50].map(v=>`<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H-m.b}" class="grid"/>`).join('')}
    ${[-50,-25,25,50].map(v=>`<line y1="${Y(v)}" y2="${Y(v)}" x1="${m.l}" x2="${W-m.r}" class="grid"/>`).join('')}
    <line x1="${m.l}" x2="${W-m.r}" y1="${Y(0)}" y2="${Y(0)}" class="axis"/><line y1="${m.t}" y2="${H-m.b}" x1="${X(0)}" x2="${X(0)}" class="axis"/>
    <text x="${m.l-6}" y="${Y(0)-6}" class="axl" text-anchor="start">← ${esc(t('axLeft'))}</text>
    <text x="${W-m.r}" y="${Y(0)-6}" class="axl" text-anchor="end">${esc(t('axRight'))} →</text>
    <text x="${X(0)+6}" y="${m.t-10}" class="axl">↑ ${esc(t('axProg'))}</text>
    <text x="${X(0)+6}" y="${H-m.b+20}" class="axl">↓ ${esc(t('axCons'))}</text>
    ${QUADS.map(q=>`<text x="${qlabel[q][0]}" y="${qlabel[q][1]}" text-anchor="${qlabel[q][2]}" class="ql">${esc(t('q'+q))}</text>`).join('')}`;
  // greedy label placement: try right, left, below, above; avoid bubbles and already-placed labels
  const rects = QUADS.map(q=>{ const [x,y,a]=qlabel[q]; const w=t('q'+q).length*6+4; return {x:a==='end'?x-w:x, y:y-11, w, h:15}; });
  const hitsCircle = (r,c) => { const cx=Math.max(r.x,Math.min(c.x,r.x+r.w)), cy=Math.max(r.y,Math.min(c.y,r.y+r.h)); return Math.hypot(cx-c.x,cy-c.y) < c.r+2; };
  const hitsRect = (a,b) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
  for (const b of [...B].sort((a,c)=>c.r-a.r)){
    const txt = lab('pos',b.k); const tw = txt.length*6.6+4, th = 15;
    const cands = [
      {x:b.x+b.r+5, y:b.y-th/2, a:'start'}, {x:b.x-b.r-5-tw, y:b.y-th/2, a:'end'},
      {x:b.x-tw/2, y:b.y+b.r+3, a:'middle'}, {x:b.x-tw/2, y:b.y-b.r-3-th, a:'middle'},
      {x:b.x+b.r*0.7, y:b.y+b.r*0.7, a:'start'}, {x:b.x-b.r*0.7-tw, y:b.y-b.r*0.7-th, a:'end'}
    ].map(c=>({...c,w:tw,h:th}));
    const ok = c => c.x>=2 && c.x+c.w<=W-2 && c.y>=2 && c.y+c.h<=H-2 && !B.some(o=>hitsCircle(c,o)) && !rects.some(r=>hitsRect(c,r));
    const c = cands.find(ok) || cands[0];
    rects.push(c);
    b.lx = c.a==='start' ? c.x : c.a==='end' ? c.x+c.w : c.x+c.w/2; b.ly = c.y+th-4; b.la = c.a;
  }
  for (const b of B){
    const conv = groups[b.k];
    const fc = {}; conv.forEach(c=>{ const f=FAM[c.category]||'other'; fc[f]=(fc[f]||0)+1; });
    const tot = conv.length; let a = 0; const r0 = b.r*0.52;
    const segs = FAMS.filter(f=>fc[f]).map(f=>{ const a1 = a + fc[f]/tot*Math.PI*2; const d = arc(b.x,b.y,r0,b.r,a,a1); a=a1; return `<path d="${d}" fill="${FAMCOL[f]}"/>`; }).join('');
    const tipTxt = `<b>${esc(lab('pos',b.k))}</b> · ${b.n} ${unitWord()}<br>`+FAMS.filter(f=>fc[f]).map(f=>`<i class="sw" style="background:${FAMCOL[f]}"></i>${esc(t('fam_'+f))}: ${fc[f]}`).join('<br>');
    const sel = isOn('pos',b.k), dimmed = hasSel('pos') && !sel;
    const moved = Math.hypot(b.x-b.x0,b.y-b.y0) > 2;
    svg += `${moved?`<line x1="${b.x0}" y1="${b.y0}" x2="${b.x}" y2="${b.y}" class="leader"/><circle cx="${b.x0}" cy="${b.y0}" r="2.5" class="truept"/>`:''}
      <g class="bub ${sel?'sel':''} ${dimmed?'dim':''}" data-d="pos" data-v="${b.k}" data-tip="${esc(tipTxt)}" tabindex="0" role="button" aria-pressed="${sel}">
        ${segs}<circle cx="${b.x}" cy="${b.y}" r="${b.r}" class="ring"/>
        <text x="${b.x}" y="${b.y+4}" text-anchor="middle" class="bn">${b.n}</text>
        <text x="${b.lx}" y="${b.ly}" text-anchor="${b.la}" class="bl">${esc(lab('pos',b.k))}</text>
      </g>`;
  }
  svg += `</svg>`;
  const unpl = ['MCG','XRIGHT','INDEP','UNK'].filter(k=>groups[k]);
  $('#posplot').innerHTML = svg + (unpl.length ? `<div class="unpl"><span>${t('notPositioned')}</span>${unpl.map(k=>
    `<button class="upill ${isOn('pos',k)?'sel':''}" data-d="pos" data-v="${k}">${esc(lab('pos',k))} <b>${total(groups[k])}</b></button>`).join('')}</div>` : '');

  // quadrant offence mix (share of convictions)
  const qrows = QUADS.map(q=>{
    const conv = placed.filter(k=>POS[k].q===q).flatMap(k=>groups[k]);
    const fc = {}; conv.forEach(c=>{ const f=FAM[c.category]||'other'; fc[f]=(fc[f]||0)+1; });
    const parties = placed.filter(k=>POS[k].q===q).map(k=>lab('pos',k)).join(', ');
    const n = total(conv);
    return `<div class="qrow"><div class="qh"><b>${esc(t('q'+q))}</b><span class="num">${n} ${unitWord()}</span></div>
      <div class="qp">${esc(parties||'—')}</div>
      <div class="qbar">${conv.length?FAMS.filter(f=>fc[f]).map(f=>{const pct=fc[f]/conv.length*100;
        return `<div style="width:${pct}%;background:${FAMCOL[f]}" data-tip="${esc(`<b>${t('q'+q)}</b><br>${t('fam_'+f)}: ${fc[f]} (${pct.toFixed(0)}%)`)}">${pct>=12?pct.toFixed(0)+'%':''}</div>`;}).join(''):''}</div></div>`;
  }).join('');
  const famSel = f => Object.keys(FAM).filter(c=>FAM[c]===f);
  const famOn = f => famSel(f).every(c=>isOn('category',c));
  $('#posside').innerHTML = `<h3 class="sub3">${t('qTitle')}</h3>${qrows}
    <h3 class="sub3">${t('famLegend')}</h3>
    <div class="famleg">${FAMS.map(f=>`<button class="fam ${famOn(f)?'on':''}" data-fam="${f}" aria-pressed="${famOn(f)}"><i style="background:${FAMCOL[f]}"></i>${esc(t('fam_'+f))}</button>`).join('')}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fam]'); if (!b) return;
  const cats = Object.keys(FAM).filter(c=>FAM[c]===b.dataset.fam);
  const allOn = cats.every(c=>isOn('category',c));
  const set = state.f.category || (state.f.category = new Set());
  cats.forEach(c => allOn ? set.delete(c) : set.add(c));
  if (!set.size) delete state.f.category;
  render();
});

// ---------- timeline ----------
function timeline(){
  const L = filtered('year');
  const years = []; for (let y=2000;y<=2026;y++) years.push(y);
  const by = {}; years.forEach(y=>by[y]={});
  const seenP = {};
  for (const c of L){
    if (!c.year) continue;
    if (state.unit==='persons'){ const k=c.year+'|'+c.name; if(seenP[k]) continue; seenP[k]=1; }
    by[c.year][c.severity]=(by[c.year][c.severity]||0)+1;
  }
  const tots = years.map(y=>Object.values(by[y]).reduce((a,b)=>a+b,0)); const max = Math.max(1,...tots);
  const nodate = L.filter(c=>!c.year).length;
  $('#timeline').innerHTML = `<div class="tl">${years.map((y,i)=>{
      const segs = SEV.map((s,j)=>by[y][s]?`<span style="height:${by[y][s]/max*100}%;background:${SEVCOL[j]}"></span>`:'').join('');
      const tp = `<b>${y}</b> · ${tots[i]} ${unitWord()}<br>`+SEV.filter(s=>by[y][s]).map(s=>`${esc(lab('severity',s))}: ${by[y][s]}`).join('<br>');
      return `<div class="yr ${isOn('year',y)?'sel':''} ${hasSel('year')&&!isOn('year',y)?'dim':''}" data-d="year" data-v="${y}" data-tip="${esc(tp)}">${segs}</div>`;
    }).join('')}</div>
    <div class="tlx">${years.map(y=>`<div>${y%5===0||y===2026?"'"+String(y).slice(2):''}</div>`).join('')}</div>
    <div class="note">${nodate?t('tlNoYear',{n:nodate}):''}${t('tlNote')}</div>`;
  $('#sevlegend').innerHTML = SEV.map((s,j)=>`<span><i style="background:${SEVCOL[j]}"></i>${esc(lab('severity',s))}</span>`).join('');
}

// ---------- offence, severity, level, status ----------
function simple(id, dim, order){
  const L = filtered(dim); const m = count(L,c=>c[dim]); const tt = total(L);
  let entries = [...m];
  if (order) entries = order.filter(k=>m.has(k)).map(k=>[k,m.get(k)]);
  else entries.sort((a,b)=>b[1]-a[1]);
  bars($(id),dim,entries,{total:tt});
}

// ---------- matrix ----------
function matrix(){
  // ignores its own two dims (party, category) but respects all other filters
  const L2 = base().filter(c=>{ for (const [d,v] of Object.entries(state.f)){ if(d==='party'||d==='category') continue; if(String(c[d])!==String(v)) return false; } return true; });
  const cats = [...count(L2,c=>c.category)].sort((a,b)=>b[1]-a[1]).map(e=>e[0]);
  const parties = PARTY_ORDER.filter(p=>L2.some(c=>c.party===p));
  const cell = {}; let max=1;
  for (const p of parties) for (const k of cats){
    const v = total(L2.filter(c=>c.party===p && c.category===k)); cell[p+'|'+k]=v; if(v>max) max=v;
  }
  $('#matrix').innerHTML = `<table><thead><tr><th></th>${cats.map(k=>`<th title="${esc(lab('category',k))}">${esc(lab('categoryShort',k))}</th>`).join('')}<th>${t('total')}</th></tr></thead><tbody>
    ${parties.map(p=>`<tr><th>${esc(lab('party',p))}</th>${cats.map(k=>{const v=cell[p+'|'+k];
       const a = v? (0.12+0.88*v/max):0;
       const isSel = isOn('party',p) && isOn('category',k);
       return `<td class="${v?'':'z'} ${isSel?'sel':''}" style="${v?`background:color-mix(in srgb,var(--red) ${Math.round(a*100)}%,var(--paper));${a>0.55?'color:#fff':''}`:''}"
         ${v?`data-cell="${esc(p)}|${esc(k)}" data-tip="<b>${esc(lab('party',p))}</b> × ${esc(lab('category',k))}<br>${v} ${unitWord()}"`:''}>${v||''}</td>`;}).join('')}
       <td class="tot">${total(L2.filter(c=>c.party===p))}</td></tr>`).join('')}
  </tbody></table>`;
}
document.addEventListener('click', e => {
  const td = e.target.closest('[data-cell]'); if (!td) return;
  const [p,k] = td.dataset.cell.split('|');
  // cell click toggles both values, so several cells can be combined
  const on = isOn('party',p) && isOn('category',k);
  for (const [d,v] of [['party',p],['category',k]]){
    const set = state.f[d] || (state.f[d] = new Set());
    on ? set.delete(v) : set.add(v);
    if (!set.size) delete state.f[d];
  }
  render();
});

// ---------- table ----------
const COLS = [['name','colName'],['year','colYear'],['canton','colCanton'],['party','colParty'],['level','colLevel'],['category','colOffence'],['sentence','colSanction'],['status','colStatus']];
const sortVal = (c,k) => (k==='party'||k==='category'||k==='level'||k==='status') ? lab(k,c[k]) : (c[k] ?? '');
function table(){
  const q = state.q.toLowerCase();
  let L = filtered();
  if (q) L = L.filter(c => [c.name,c.office,c.detail,c.category,lab('category',c.category),lab('party',c.party),c.party_raw,c.canton,c.sentence].join(' ').toLowerCase().includes(q));
  const {k,dir} = state.sort;
  L = [...L].sort((a,b)=>{ const x=sortVal(a,k), y=sortVal(b,k); return (typeof x==='string'&&typeof y==='string' ? x.localeCompare(y,state.lang) : (x>y?1:x<y?-1:0))*dir; });
  $('#casecount').textContent = t('casecount',{c:L.length, p:new Set(L.map(c=>c.name)).size});
  $('#table').innerHTML = `<thead><tr>${COLS.map(([key,l])=>`<th data-sort="${key}" class="${k===key?'sorted'+(dir>0?' asc':''):''}">${t(l)}</th>`).join('')}</tr></thead>
   <tbody>${L.map(c=>`<tr class="r ${c.excluded?'x':''}" data-id="${c.id}">
     <td><b>${esc(c.name)}</b><br><span style="color:var(--muted)">${esc((c.office||'').slice(0,70))}</span></td>
     <td class="num">${c.year||''}</td><td>${esc(c.canton.startsWith('CH')?'CH':c.canton)}</td><td>${esc(lab('party',c.party))}</td>
     <td>${esc(lab('level',c.level))}</td><td>${esc(lab('category',c.category))}</td><td>${esc(c.sentence||lab('severity',c.severity))}</td>
     <td><span class="pill ${c.status==='final'?'final':c.status==='appealed/pending'?'appealed':''}">${esc(c.excluded?t('excluded'):lab('status',c.status))}</span></td></tr>`).join('')}</tbody>`;
}
$('#table').addEventListener('click', e => {
  const th = e.target.closest('th[data-sort]');
  if (th){ const k=th.dataset.sort; state.sort = {k, dir: state.sort.k===k ? -state.sort.dir : (k==='year'?-1:1)}; table(); return; }
  const tr = e.target.closest('tr.r'); if (tr) openDrawer(+tr.dataset.id);
});
$('#q').addEventListener('input', e => { state.q = e.target.value; table(); });

// ---------- drawer ----------
let openId = null;
function openDrawer(id){
  openId = id;
  const c = CASES.find(x=>x.id===id);
  const others = CASES.filter(x=>x.name===c.name && x.id!==id);
  $('#dcontent').innerHTML = `
    <div class="eyebrow">${esc(cantonLabel(c.canton))} · ${esc(lab('party',c.party))}</div>
    <h3>${esc(c.name)}</h3>
    <div class="sub">${esc(c.office||'')}</div>
    ${c.excluded?`<div class="warn">${t('dExcluded',{r:esc(lab('excluded',c.excluded))})}</div>`:''}
    ${c.status==='appealed/pending'?`<div class="warn">${t('dNotFinal')}</div>`:''}
    <dl>
      <dt>${t('dOffence')}</dt><dd><b>${esc(lab('category',c.category))}</b><br>${esc(c.detail||'')}</dd>
      <dt>${t('dSanction')}</dt><dd>${esc(c.sentence||t('notReported'))}</dd>
      <dt>${t('dConviction')}</dt><dd>${c.year||t('na')}${c.offense_year?` (${t('dOffenceYear',{y:c.offense_year})})`:''}</dd>
      <dt>${t('dStatus')}</dt><dd>${esc(lab('status',c.status))}</dd>
      <dt>${t('dPartyRaw')}</dt><dd>${esc(c.party_raw)}</dd>
      <dt>${t('dGender')}</dt><dd>${esc(lab('gender',c.gender))}</dd>
      <dt>${t('dSources')}</dt><dd class="src">${c.sources.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/,''))}</a>`).join('')}</dd>
      ${others.length?`<dt>${t('dOther')}</dt><dd>${others.map(o=>`<a href="#" data-open="${o.id}">${o.year||''} · ${esc(lab('category',o.category))}</a>`).join('<br>')}</dd>`:''}
    </dl>
    <p class="note">${t('dLangNote')}</p>`;
  $('#drawer').classList.add('open'); $('#drawer').setAttribute('aria-hidden','false');
}
function closeDrawer(){ openId = null; $('#drawer').classList.remove('open'); $('#drawer').setAttribute('aria-hidden','true'); }
$('#close').onclick = closeDrawer;
$('#dcontent').addEventListener('click', e => { const a=e.target.closest('[data-open]'); if(a){ e.preventDefault(); openDrawer(+a.dataset.open);} });

// ---------- controls ----------
document.querySelectorAll('#unitSeg button').forEach(b => b.onclick = () => {
  state.unit = b.dataset.unit; document.querySelectorAll('#unitSeg button').forEach(x=>x.classList.toggle('on',x===b)); render();
});
document.querySelectorAll('#langSeg button').forEach(b => b.onclick = () => setLang(b.dataset.lang));
function setLang(l){
  state.lang = l; localStorage.setItem('cvp-lang', l);
  const u = new URL(location.href); u.searchParams.set('lang', l); history.replaceState(null,'',u);
  applyStatic(); render();
  if (openId != null) openDrawer(openId);
}

$('#reset').onclick = () => { state.f = {}; render(); };
$('#chips').addEventListener('click', e => { const c=e.target.closest('[data-chip]'); if(c) toggle(c.dataset.chip, c.dataset.chipV); });
const root = document.documentElement;
if (localStorage.getItem('cvp-theme')==='dark' || (!localStorage.getItem('cvp-theme') && matchMedia('(prefers-color-scheme: dark)').matches)) root.classList.add('dark');
$('#theme').onclick = () => { root.classList.toggle('dark'); localStorage.setItem('cvp-theme', root.classList.contains('dark')?'dark':'light'); };

function chips(){
  const e = Object.entries(state.f).filter(([,s])=>s.size);
  $('#chips').innerHTML = e.map(([d,set])=>`<span class="chipgrp"><span class="chipdim">${t('dim'+d)}${set.size>1?` <em>(${t('orWord')})</em>`:''}</span>${
    [...set].map(v=>`<button class="chip" data-chip="${d}" data-chip-v="${esc(v)}" title="${esc(t('removeFilter'))}">${esc(d==='canton'?cantonLabel(v):lab(d,v))} ×</button>`).join('')}</span>`).join('');
  $('#reset').hidden = !e.length;
}

function render(){
  chips(); kpis(); map(); party(); gender(); positions(); timeline();
  simple('#offence','category');
  simple('#severity','severity',SEV);
  simple('#level','level',['communal','cantonal','federal','party/candidate']);
  simple('#status','status',['final','appealed/pending','unknown','overturned']);
  matrix(); table();
}
applyStatic();
render();
})();
