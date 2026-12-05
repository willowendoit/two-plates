/* Tom: the app. One page, hash routes, everything rendered from state held here.
   Gate (password) -> Who's cooking (profiles) -> the app. */
import {
  esc, cap, parseQty, fmtAmt, scaledQty, buildList, amtText, AISLE_ORDER, AISLE_LABEL,
  parseIngredientLine, parseMethod, buildVectors, dot, daysAgo, shrinkImage, isoDay, addDays, startOfWeek, dayName, FREE, allergens
} from './lib.js';

const $app = document.getElementById('app');
const ART = ['tomato', 'garlic', 'chilli', 'onion', 'carrot'];
const COLOURS = ['#F2B33D', '#DCE8D2', '#FADBD3', '#2E6DB4', '#E7D3F5', '#1F5C3A', '#8ED462', '#2B2220', '#FFFCF6'];
const LIGHT = new Set(['#F2B33D', '#E7D3F5', '#F4B3A6', '#8ED462', '#FFFCF6', '#F5EEDF']);
const GROUPS = { chicken: 'Chicken', fish: 'Fish & seafood', beef: 'Beef', pork: 'Pork', lamb: 'Lamb', eggs: 'Eggs', dairy: 'Dairy & cheese', tofu: 'Tofu & tempeh', legumes: 'Beans & lentils', other: 'Other' };
const MEALS = ['Breakfast', 'Brunch', 'Lunch', 'Dinner', 'Snacks', 'Sides', 'Pudding'];
const art = n => `/art/${n}.webp`;
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

/* ---------------------------------------------------------------- icons */
const I = {
  home: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/></svg>',
  search: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  plus: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  cal: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
  bag: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M4 8h16l-1.6 10.4a2 2 0 0 1-2 1.6H7.6a2 2 0 0 1-2-1.6L4 8Z"/><path d="M8.5 8 11 3.5M15.5 8 13 3.5"/></svg>',
  heart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2B2220" stroke-width="2" stroke-linejoin="round"><path d="M12 20.5C5.5 16 2.5 12.6 2.5 8.6 2.5 5.8 4.7 3.5 7.4 3.5c1.9 0 3.5 1.1 4.6 2.7 1.1-1.6 2.7-2.7 4.6-2.7 2.7 0 4.9 2.3 4.9 5.1 0 4-3 7.4-9.5 11.9Z"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2B2220" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  arrow: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  check: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16.5 9.5"/></svg>',
  link: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
  text: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
  pen: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
  camera: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>',
  people: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.3 0 4 1.4 4.5 4"/></svg>',
  swap: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>',
  out: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/></svg>',
  spark: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
  chev: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  chevL: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>'
};

/* ---------------------------------------------------------------- talking to the server */
async function api(path, { method = 'GET', body, raw, type } = {}) {
  const opts = { method, credentials: 'same-origin', headers: {} };
  if (raw) { opts.body = raw; opts.headers['content-type'] = type; }
  else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['content-type'] = 'application/json'; }
  try {
    const r = await fetch('/api/' + path, opts);
    let j = {}; try { j = await r.json(); } catch (e) { }
    return { ok: r.ok, status: r.status, j };
  } catch (e) { return { ok: false, status: 0, j: {}, offline: true }; }
}
let toastT;
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); }

/* ---------------------------------------------------------------- state */
let PROFILES = [], ME = null, STATE = {}, BASE = { recipes: [], photos: {}, base: '' }, USER = [], D = [], BY = {}, VEC = [], PS = [], IDX = {};
let SHOP = { recipes: [], have: {}, extra: [] }, PLAN = { items: [] }, ACTIVITY = [], COMMENTS = {};
let POSTS = [], RPOSTS = {}, CK = null, POPEN = {}; // cook posts: the feed, per recipe, the post being written, posts with all comments showing
const P = id => PROFILES.find(p => p.id === id) || { id, name: 'Someone', colour: '#ECE2CC', avatar: 'tomato' };
const me = () => P(ME);
/* free from: what each person can't eat, and what each recipe contains (worked out from ingredient names) */
const ALG = {};
const algOf = r => ALG[r.s] || (ALG[r.s] = allergens(r.i));
const freeOf = ids => [...new Set(ids.flatMap(id => P(id).free || []))];
const safeFor = (r, free) => !free.length || free.every(k => !algOf(r)[k].has.length);
const checksFor = (r, free) => [...new Set(free.flatMap(k => algOf(r)[k].check))];
const listAnd = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '';
const listOr = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1] : a[0] || '';
const freeWords = free => listOr(free.map(k => FREE[k].toLowerCase()));
const my = () => STATE[ME] || (STATE[ME] = blankPerson());
const blankPerson = () => ({ ratings: {}, favs: {}, likes: {}, skips: {}, notes: {}, reviews: {}, cooked: [] });
const household = () => PROFILES.filter(p => p.home === me().home);
const homeName = h => { const ps = PROFILES.filter(p => p.home === h).map(p => p.name); return ps.length ? ps.join(' & ') : 'New household'; };

function normaliseUser(r) {
  return { s: r.s, t: r.t, n: r.n || [0, 0, 0, 0, 0, 0, 0], m: r.m || 0, p: r.p || 'other', ml: r.ml || [], d: r.d || [], ty: [], sv: r.sv || 2, i: r.i || [], k: r.k || [], f: 1, img: r.img, by: r.by, est: r.est, about: r.about, src: r.src, created: r.created, user: 1 };
}
function rebuildRecipes() {
  for (const k in ALG) delete ALG[k];
  D = [...USER.map(normaliseUser), ...BASE.recipes];
  BY = Object.fromEntries(D.map(r => [r.s, r]));
  IDX = Object.fromEntries(D.map((r, i) => [r.s, i]));
  ({ VEC, PS } = buildVectors(D));
}

/* ---------------------------------------------------------------- saving */
let saveT, pending = { state: false, shop: false, plan: false };
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    const s = my();
    const r = await api('state', { method: 'PUT', body: { ratings: s.ratings, favs: s.favs, likes: s.likes, skips: s.skips, notes: s.notes, reviews: s.reviews, cooked: s.cooked } });
    if (r.offline) { pending.state = true; toast('You’re offline. This will save when you’re back online.'); }
    else if (r.status === 401 || r.status === 403) location.reload();
    else if (!r.ok) toast(r.j.error || 'Couldn’t save that. Try again.');
    else pending.state = false;
  }, 450);
}
const timers = {};
function saveHome(kind) {
  if (kind === 'shop') updateBadge();
  clearTimeout(timers[kind]);
  timers[kind] = setTimeout(async () => {
    const r = await api(kind, { method: 'PUT', body: kind === 'shop' ? SHOP : PLAN });
    if (r.offline) { pending[kind] = true; toast('You’re offline. This will save when you’re back online.'); }
    else if (!r.ok) toast(r.j.error || 'Couldn’t save that. Try again.');
    else pending[kind] = false;
  }, 400);
}
window.addEventListener('online', () => { document.getElementById('offline').hidden = true; if (pending.state) save(); if (pending.shop) saveHome('shop'); if (pending.plan) saveHome('plan'); });
window.addEventListener('offline', () => { document.getElementById('offline').hidden = false; });

/* ---------------------------------------------------------------- photos and faces */
const imgUrl = (r, w) => r.img ? `/api/img/${r.img}` : BASE.photos[r.s] ? '/.netlify/images?url=' + encodeURIComponent(BASE.base + BASE.photos[r.s]) + '&w=' + w + '&fm=webp&q=72' : '';
function photo(r, cls = '', w = 720) {
  const u = imgUrl(r, w);
  if (u) return `<img class="ph ${cls}" src="${u}" alt="" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'">`;
  const h = hash(r.s), bg = ['#FADBD3', '#DCE8D2', '#F7E3B5', '#E7D3F5', '#D7E4F2'][h % 5];
  return `<span class="ph art ${cls}" style="background:${bg}" aria-hidden="true"><img src="${art(ART[h % ART.length])}" alt=""></span>`;
}
function face(p, cls = '') {
  const pic = p.avatar && p.avatar.startsWith('img:') ? `<img class="photo" src="/api/img/${p.avatar.slice(4)}" alt="">` : `<img src="${art(ART.includes(p.avatar) ? p.avatar : 'tomato')}" alt="">`;
  return `<span class="av ${cls}" style="background:${esc(p.colour)}" aria-hidden="true">${pic}</span>`;
}
const ago = d => { const m = (Date.now() - new Date(d)) / 6e4; return m < 1 ? 'just now' : m < 60 ? Math.round(m) + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : m < 2880 ? 'yesterday' : new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };

/* ---------------------------------------------------------------- recommendations */
function signals(u) {
  const s = STATE[u] || blankPerson(), w = {};
  const add = (k, v) => { if (BY[k]) w[k] = (w[k] || 0) + v; };
  Object.keys(s.favs).forEach(k => add(k, 2));
  Object.entries(s.ratings).forEach(([k, v]) => add(k, v >= 5 ? 2 : v === 4 ? 1 : v === 3 ? 0 : -1));
  Object.keys(s.likes).forEach(k => add(k, 1));
  Object.keys(s.skips).forEach(k => add(k, -1));
  for (const k in w) w[k] = Math.max(-2, Math.min(3, w[k]));
  return w;
}
function tasteOf(u) {
  const sig = signals(u), p = {}; let any = false;
  for (const s in sig) { const w = sig[s]; if (!w) continue; if (w > 0) any = true; const v = VEC[IDX[s]]; for (const k in v) p[k] = (p[k] || 0) + w * v[k]; }
  if (!any) return null;
  let n = 0; for (const k in p) n += p[k] * p[k]; n = Math.sqrt(n) || 1; for (const k in p) p[k] /= n;
  return { p, sig };
}
const cookedRecently = (u, s) => (STATE[u]?.cooked || []).some(c => c.s === s && daysAgo(c.d) < 14);
const touched = (u, s) => { const x = STATE[u]; return x && (s in x.ratings || s in x.favs || s in x.skips); };
function recommend(ids, count, exclude = new Set()) {
  const profs = ids.map(u => ({ u, pr: tasteOf(u) }));
  const cands = [];
  const fr = freeOf(ids);
  D.forEach((r, i) => { if (!exclude.has(r.s) && !ids.some(u => touched(u, r.s)) && safeFor(r, fr)) cands.push(i); });
  const per = profs.map(({ u, pr }) => {
    if (!pr) return null;
    const raw = cands.map(i => dot(pr.p, VEC[i])), mx = Math.max(0.0001, ...raw), m = {};
    cands.forEach((i, k) => { m[i] = 0.6 * Math.max(0, raw[k]) / mx + 0.3 * PS[i] + 0.1 * (cookedRecently(u, D[i].s) ? 0 : 1); });
    return m;
  });
  const live = per.filter(Boolean);
  const jitter = s => (hash(s + isoDay(new Date())) % 100) / 2500; // a little day-to-day variety
  const scored = cands.map(i => ({ i, sc: (live.length ? Math.min(...live.map(m => m[i])) : PS[i]) + jitter(D[i].s) }));
  scored.sort((a, b) => b.sc - a.sc);
  const out = [], seen = {};
  for (const x of scored) { const g = D[x.i].p; if ((seen[g] || 0) >= 2 && out.length < 6) continue; seen[g] = (seen[g] || 0) + 1; out.push(x); if (out.length >= count) break; }
  return out.map(x => ({ r: D[x.i], why: whyFor(profs, x.i) }));
}
function whyFor(profs, i) {
  let best = null;
  profs.forEach(({ u, pr }) => { if (!pr) return; for (const s in pr.sig) { if (pr.sig[s] <= 0) continue; const sim = dot(VEC[IDX[s]], VEC[i]); if (!best || sim > best.sim) best = { sim, s, u }; } });
  const r = D[i];
  if (!best || best.sim < 0.08) return r.n[1] ? `${(r.n[1] / Math.max(r.n[0], 1) * 100).toFixed(1)}g protein per 100 kcal` : 'New to you';
  const who = best.u === ME ? 'you' : P(best.u).name;
  return `Because ${who} loved ${BY[best.s].t}`;
}
function similar(s, k) {
  const i0 = IDX[s]; if (i0 == null) return [];
  return D.map((r, i) => ({ i, sc: i === i0 ? -1 : dot(VEC[i0], VEC[i]) + 0.15 * PS[i] })).sort((a, b) => b.sc - a.sc).slice(0, k).map(x => D[x.i]);
}
function avgRating(s) {
  const v = PROFILES.map(p => STATE[p.id]?.ratings?.[s]).filter(Boolean);
  return v.length ? { avg: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null;
}

/* ---------------------------------------------------------------- shared pieces */
const isFav = s => !!my().favs[s];
const onList = s => (SHOP.recipes.find(x => x.s === s) || {}).sv || 0;
const starsRO = v => `<span class="ro" aria-label="${v ? v + ' out of 5' : 'Not rated'}"><i>${'★'.repeat(Math.round(v))}</i><span>${'★'.repeat(5 - Math.round(v))}</span></span>`;
function card(r, why, opts = {}) {
  const av = avgRating(r.s);
  return `<a class="rc" href="#r-${r.s}">
    ${photo(r, '', opts.small ? 480 : 640)}
    ${r.n[1] ? `<span class="prot"><b>${r.n[1]}</b><small>g protein</small></span>` : ''}
    <span class="qbtns">
      <button type="button" class="ibtn" data-act="fav" data-s="${r.s}" aria-pressed="${isFav(r.s)}" aria-label="${isFav(r.s) ? 'Remove from favourites' : 'Add to favourites'}">${I.heart}</button>
      <button type="button" class="ibtn bk" data-act="quicklist" data-s="${r.s}" aria-pressed="${!!onList(r.s)}" aria-label="${onList(r.s) ? 'Take off shopping list' : 'Add to shopping list'}">${I.bag.replace('currentColor', '#2B2220').replace('width="24" height="24"', 'width="20" height="20"')}</button>
    </span>
    <span class="meta">
      ${why ? `<span class="why">${esc(why)}</span>` : ''}
      <span class="t">${esc(r.t)}</span>
      <span class="s">${r.n[0] ? r.n[0] + ' kcal' : 'Nutrition to come'}${r.m ? ' · ' + r.m + ' min' : ''}${av ? ' · ★ ' + av.avg.toFixed(1) : ''}${r.user ? ' · by ' + esc(P(r.by).name) : ''}</span>
    </span>
  </a>`;
}
const row = list => list.length ? `<div class="row">${list.map(x => card(x.r || x, x.why)).join('')}</div>` : '';
const empty = (msg, a = 'onion', extra = '') => `<div class="empty"><img src="${art(a)}" alt="">${msg}${extra}</div>`;

/* ---------------------------------------------------------------- sheets */
function openSheet(html, label) {
  closeSheet();
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.dataset.act = 'closesheet';
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', label || 'Options');
  sh.innerHTML = '<div class="grab"></div>' + html;
  document.body.append(bg, sh);
  setTimeout(() => { const f = sh.querySelector('input,textarea,button:not([data-act="closesheet"])'); if (f && f.tagName !== 'BUTTON') f.focus(); }, 50);
}
function closeSheet() { document.querySelectorAll('.sheet,.sheet-bg').forEach(n => n.remove()); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

/* ================================================================ screens before the app */
let gateErr = '';
function vGate() {
  hideTimers();
  document.title = 'Tom';
  $app.innerHTML = `<section class="gate">
    <img class="tom" src="${art('tomato')}" alt="Tom">
    <form id="gateform" autocomplete="on">
      <label class="sr" for="pw">Password</label>
      <input id="pw" name="password" type="password" placeholder="Password" autocomplete="current-password" enterkeyhint="go" required>
      <button class="go" type="submit" aria-label="Go in">${I.arrow}</button>
    </form>
    <p class="err" role="alert">${esc(gateErr)}</p>
  </section>`;
  setTimeout(() => document.getElementById('pw')?.focus(), 300);
}
function vWho() {
  hideTimers();
  document.title = 'Who’s cooking? · Tom';
  $app.innerHTML = `<section class="who">
    <h1 class="display">Who’s cooking?</h1>
    <div class="faces">${PROFILES.map((p, k) => `<button type="button" class="face" data-act="pick" data-id="${p.id}" style="animation-delay:${k * 60}ms">
      <span class="pic" style="background:${esc(p.colour)}">${p.avatar && p.avatar.startsWith('img:') ? `<img class="photo" src="/api/img/${p.avatar.slice(4)}" alt="">` : `<img src="${art(ART.includes(p.avatar) ? p.avatar : 'tomato')}" alt="">`}</span>
      <b>${esc(p.name)}</b></button>`).join('')}</div>
    <button type="button" class="textbtn" data-act="signout">Sign out</button>
  </section>`;
}
function vOffline() {
  $app.innerHTML = `<section class="gate"><img class="tom" src="${art('tomato')}" alt=""><h1 class="display" style="font-size:40px">You’re offline</h1><p class="muted" style="max-width:320px">Tom needs a connection the first time it opens on this phone. After that it works offline.</p><button class="btn dark" data-act="reload">Try again</button></section>`;
}

/* ================================================================ the app shell */
const TABS = [['home', 'Home', I.home], ['explore', 'Explore', I.search], ['add', 'Add', I.plus], ['plan', 'Plan', I.cal], ['shop', 'Shop', I.bag]];
function shell() {
  if (document.getElementById('main')) return;
  $app.innerHTML = `<header class="top">
      <a class="brand" href="#home" aria-label="Home"><img src="${art('tomato')}" alt=""></a>
      <nav class="deskNav" aria-label="Main">${TABS.map(([id, l]) => `<a href="#${id}" data-route="${id}" class="${id === 'add' ? 'addlink' : ''}">${id === 'add' ? '+ Add a recipe' : l}${id === 'shop' ? ' <span class="badge" data-shopcount hidden style="position:static"></span>' : ''}</a>`).join('')}</nav>
      <span class="sp"></span>
      <a class="feedbtn" href="#feed" aria-label="Kitchen feed"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 4.5h13a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5H12l-4.5 3.5v-3.5h-2A2.5 2.5 0 0 1 3 15V7a2.5 2.5 0 0 1 2.5-2.5z"/><path d="M12 13.6s-3-1.7-3-3.6a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.9-3 3.6-3 3.6z"/></svg><i class="dot" data-feeddot hidden></i></a>
      <button type="button" class="avbtn" data-act="menu" aria-label="Your profile and settings">${face(me())}</button>
    </header>
    <main id="main" tabindex="-1"></main>
    <nav class="tabs" aria-label="Main">${TABS.map(([id, l, ic]) => `<a href="#${id}" data-route="${id}" class="${id === 'add' ? 'add' : ''}">${id === 'add' ? `<span class="plus" aria-label="Add a recipe"><svg viewBox="0 0 64 64" width="62" height="62" aria-hidden="true"><path fill="#E8402A" d="M3.6 36.9C3.3 35.7 3.0 34.7 2.8 33.4C2.6 32.0 2.5 30.4 2.5 29.1C2.5 27.7 2.7 26.6 3.1 25.3C3.4 24.0 4.1 22.5 4.8 21.3C5.4 20.1 6.0 19.1 6.8 18.0C7.6 16.9 8.6 15.6 9.5 14.6C10.5 13.6 11.3 12.8 12.4 12.0C13.5 11.1 14.9 10.2 16.1 9.5C17.3 8.8 18.3 8.4 19.6 7.9C20.9 7.5 22.5 7.1 23.9 6.9C25.2 6.7 26.3 6.6 27.7 6.6C29.0 6.5 30.6 6.5 32.0 6.5C33.3 6.5 34.4 6.5 35.7 6.5C37.1 6.6 38.7 6.7 40.1 6.9C41.4 7.1 42.5 7.3 43.9 7.8C45.2 8.2 46.7 8.9 47.9 9.6C49.1 10.3 50.1 10.9 51.2 11.8C52.2 12.6 53.5 13.8 54.4 14.8C55.4 15.8 56.1 16.7 56.9 17.8C57.7 18.9 58.6 20.3 59.3 21.6C59.9 22.8 60.4 23.8 60.8 25.1C61.1 26.4 61.4 28.1 61.5 29.4C61.6 30.8 61.5 31.9 61.4 33.3C61.2 34.6 60.9 36.1 60.6 37.4C60.3 38.7 60.0 39.7 59.5 40.8C59.0 42.0 58.3 43.3 57.7 44.4C57.1 45.4 56.6 46.3 55.9 47.2C55.2 48.1 54.2 49.2 53.4 50.0C52.6 50.8 51.9 51.3 51.0 52.0C50.1 52.6 49.0 53.3 48.1 53.8C47.1 54.3 46.4 54.7 45.4 55.0C44.5 55.4 43.3 55.8 42.4 56.1C41.5 56.4 40.7 56.6 39.8 56.7C38.9 56.9 37.8 57.1 36.9 57.2C36.0 57.3 35.3 57.4 34.4 57.5C33.5 57.5 32.4 57.5 31.5 57.5C30.6 57.5 29.9 57.4 29.0 57.3C28.2 57.2 27.1 57.1 26.2 56.9C25.3 56.7 24.6 56.5 23.8 56.3C22.9 56.0 21.8 55.7 21.0 55.4C20.1 55.0 19.4 54.8 18.5 54.3C17.6 53.9 16.6 53.3 15.8 52.8C14.9 52.3 14.3 51.8 13.4 51.2C12.6 50.5 11.6 49.7 10.9 48.9C10.1 48.2 9.4 47.6 8.7 46.7C8.0 45.8 7.2 44.7 6.6 43.7C5.9 42.7 5.5 41.8 5.0 40.7C4.5 39.6 4.0 38.1 3.6 36.9Z"/><path fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round" d="M32.2 22.1v19M22.7 31.6h19"/></svg></span>` : ic}${id === 'add' ? '' : l}${id === 'shop' ? '<span class="badge" data-shopcount hidden></span>' : ''}</a>`).join('')}</nav>`;
}
function updateBadge() {
  const list = buildList(SHOP, BY).filter(it => !it.staple);
  const left = list.filter(it => !SHOP.have[it.key]).length + SHOP.extra.filter(x => !x.done).length;
  document.querySelectorAll('[data-shopcount]').forEach(b => { b.textContent = left; b.hidden = !left; });
}

/* ================================================================ home */
let forWho = null; // which profiles recommendations are for (remembered per profile)
function whoIds() {
  if (!forWho && ME) { try { forWho = JSON.parse(localStorage.getItem('tom-forwho-' + ME) || 'null'); } catch (e) { } }
  return forWho && forWho.length && forWho.every(id => PROFILES.some(p => p.id === id)) ? forWho : [ME];
}
const cookCount = () => whoIds().length; // Just me = 1, with Ella = 2 …
function vHome() {
  const m = me();
  const hr = new Date().getHours();
  const hi = hr < 12 ? 'Morning' : hr < 17 ? 'Afternoon' : 'Evening';
  const ids = whoIds();
  const recs = recommend(ids, 12);
  const others = PROFILES.filter(p => p.id !== ME).sort((a, b) => (b.home === m.home) - (a.home === m.home));
  // the week strip
  const wk = startOfWeek(new Date()), today = isoDay(new Date());
  const days = [...Array(7)].map((_, k) => isoDay(addDays(wk, k)));
  const friendsLove = (() => {
    const score = {};
    PROFILES.filter(p => p.id !== ME).forEach(p => { const s = STATE[p.id]; if (!s) return; Object.entries(s.ratings).forEach(([k, v]) => { if (v >= 4 && BY[k] && !my().ratings[k]) score[k] = (score[k] || 0) + v; }); Object.keys(s.favs).forEach(k => { if (BY[k] && !my().ratings[k]) score[k] = (score[k] || 0) + 3; }); });
    return Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => BY[k]);
  })();
  const newOnes = D.filter(r => r.user).slice(0, 12);
  const favs = Object.keys(my().favs).filter(s => BY[s]).slice(-12).reverse().map(s => BY[s]);
  return `<div class="hello"><h1 class="display">${hi},<br>${esc(m.name)}</h1><img src="${art(['carrot', 'chilli', 'garlic', 'onion'][hash(today) % 4])}" alt=""></div>
    <section class="sec">
      <div class="sec-h"><h2>Cook tonight</h2></div>
      ${others.length ? `<div class="chips" role="group" aria-label="Who are you cooking for">
        <button type="button" class="chip" data-act="forwho" data-ids="${ME}" aria-pressed="${ids.length === 1}">Just me</button>
        ${others.slice(0, 8).map(p => `<button type="button" class="chip" data-act="forwho" data-ids="${ME},${p.id}" aria-pressed="${ids.length === 2 && ids[1] === p.id}">${face(p, 'sm')}With ${esc(p.name)}</button>`).join('')}
      </div>` : ''}
      ${(() => { const fr = freeOf(ids); if (!fr.length) return ''; const who = ids.filter(id => (P(id).free || []).length).map(id => id === ME ? 'you' : P(id).name); return `<p class="freenote">Leaving out ${freeWords(fr)} for ${listAnd(who)}</p>`; })()}
      ${row(recs)}
    </section>
    <section class="sec">
      <div class="sec-h"><h2>This week</h2><a href="#plan">Plan the week</a></div>
      <div class="week">${days.map(d => { const its = PLAN.items.filter(x => x.d === d); return `<a class="wd${d === today ? ' today' : ''}" href="#plan"><span class="label">${new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short' })}</span><b>${+d.slice(8)}</b><span class="dots">${its.slice(0, 4).map(x => { const r = BY[x.s]; const u = r && imgUrl(r, 80); return `<i style="${u ? `background-image:url('${u}')` : ''}"></i>`; }).join('')}</span></a>`; }).join('')}</div>
    </section>
    ${friendsLove.length ? `<section class="sec"><div class="sec-h"><h2>Friends are loving</h2></div>${row(friendsLove.map(r => ({ r, why: lovedBy(r.s) })))}</section>` : ''}
    ${POSTS.some(p => BY[p.s]) ? `<section class="sec"><div class="sec-h"><h2>From the kitchen</h2><a href="#feed">See the feed</a></div><div class="row">${POSTS.filter(p => BY[p.s] && PROFILES.some(x => x.id === p.by)).slice(0, 8).map(postTile).join('')}</div></section>` : ''}
    ${ACTIVITY.length && !POSTS.length ? `<section class="sec"><div class="sec-h"><h2>What’s cooking</h2></div><div class="panel feed">${ACTIVITY.filter(a => BY[a.s] && PROFILES.some(p => p.id === a.by)).slice(0, 8).map(feedItem).join('')}</div></section>` : ''}
    ${newOnes.length ? `<section class="sec"><div class="sec-h"><h2>Added by friends</h2><a href="#explore" data-act="filterfriends">See all</a></div>${row(newOnes)}</section>` : ''}
    ${favs.length ? `<section class="sec"><div class="sec-h"><h2>Your favourites</h2><a href="#me">See all</a></div>${row(favs)}</section>` : ''}
    <section class="sec">
      <a class="cta" href="#picks" style="background:var(--green);color:#fff"><span><b>Quick picks</b><span>Say yes or no to a few dishes and Tom learns what you like.</span></span><img src="${art('carrot')}" alt=""></a>
      <a class="cta" href="#add" style="background:var(--red-soft)"><span><b>Found a good one?</b><span>Paste a link, or write up your own recipe. Tom works out the nutrition.</span></span><img src="${art('garlic')}" alt=""></a>
    </section>`;
}
function lovedBy(s) {
  const who = PROFILES.filter(p => p.id !== ME && ((STATE[p.id]?.ratings?.[s] || 0) >= 4 || STATE[p.id]?.favs?.[s])).map(p => p.name);
  return who.length ? (who.length > 2 ? `${who.slice(0, 2).join(', ')} + ${who.length - 2} love this` : `${who.join(' & ')} ${who.length > 1 ? 'love' : 'loves'} this`) : '';
}
function feedItem(a) {
  const r = BY[a.s], p = P(a.by), nm = a.by === ME ? 'You' : esc(p.name);
  const verb = { comment: 'commented on', review: 'reviewed', recipe: 'added', cooked: 'cooked', post: 'cooked and posted' }[a.k] || 'liked';
  return `<a href="#r-${a.s}">${face(p)}<span class="tx"><b>${nm}</b> ${verb} ${esc(r.t)}${a.t && a.k !== 'recipe' ? `<q>${esc(a.t)}</q>` : ''}<time>${ago(a.d)}</time></span>${imgUrl(r, 120) ? `<img class="th" src="${imgUrl(r, 120)}" alt="" loading="lazy">` : ''}</a>`;
}

/* ================================================================ cook posts and the feed */
const pimg = (p, w) => p.img ? `/api/img/${p.img}` : '';
function postTile(p) {
  const r = BY[p.s], pr = P(p.by);
  return `<a class="ptile" href="#feed" data-act="gofeed" data-id="${p.id}">
    <span class="ph">${p.img ? `<img src="${pimg(p)}" alt="" loading="lazy">` : photo(r, '', 400)}</span>
    <span class="who">${face(pr, 'sm')}<b>${p.by === ME ? 'You' : esc(pr.name)}</b>${p.r ? `<span class="st">${'★'.repeat(p.r)}</span>` : ''}</span>
    <span class="t">${esc(r.t)}</span></a>`;
}
function postCard(p, opts = {}) {
  const r = BY[p.s], pr = P(p.by), mine = p.by === ME, liked = !!p.likes?.[ME];
  const nl = Object.keys(p.likes || {}).length, cs = p.c || [], open = POPEN[p.id], show = open ? cs : cs.slice(-2);
  const likers = Object.keys(p.likes || {}).filter(id => PROFILES.some(x => x.id === id)).map(id => id === ME ? 'you' : P(id).name);
  return `<article class="post" id="post-${p.id}">
    <header>${face(pr)}<div class="hd"><b>${mine ? 'You' : esc(pr.name)}</b> made ${opts.noRecipe ? 'this' : `<a href="#r-${p.s}">${esc(r ? r.t : 'a recipe')}</a>`}<time>${ago(p.d)}</time></div>
      ${mine || me().admin ? `<button type="button" class="pdel" data-act="pdel" data-id="${p.id}" aria-label="Delete post">${'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>'}</button>` : ''}</header>
    ${p.img ? `<img class="pimg" src="${pimg(p)}" alt="${esc((pr.name || '') + '’s ' + (r ? r.t : 'dinner'))}" loading="lazy">` : ''}
    <div class="pbody">${p.r ? `<span class="pst" aria-label="${p.r} out of 5">${'★'.repeat(p.r)}<s>${'★'.repeat(5 - p.r)}</s></span>` : ''}${p.t ? `<p>${esc(p.t)}</p>` : ''}</div>
    <div class="pacts">
      <button type="button" class="plike" data-act="plike" data-id="${p.id}" aria-pressed="${liked}">${I.heart}<span>${nl || ''}</span></button>
      <span class="plikers">${likers.length ? 'Liked by ' + esc(listAnd(likers)) : ''}</span>
      ${!opts.noRecipe && r ? `<a class="pchip" href="#r-${p.s}">${photo(r, '', 120)}<span>Recipe</span></a>` : ''}
    </div>
    <div class="pcoms">
      ${cs.length > 2 && !open ? `<button type="button" class="linkish" data-act="pmore" data-id="${p.id}">View all ${cs.length} comments</button>` : ''}
      ${show.map(c => `<p class="pc"><b>${c.by === ME ? 'You' : esc(P(c.by).name)}</b> ${esc(c.t)}${c.by === ME || mine ? ` <button type="button" class="linkish" data-act="pcdel" data-id="${p.id}" data-cid="${c.id}" aria-label="Delete comment">Delete</button>` : ''}</p>`).join('')}
      <form class="pcform" data-id="${p.id}" autocomplete="off"><input name="t" maxlength="600" placeholder="Add a comment…" aria-label="Add a comment"><button type="submit" aria-label="Post comment">${I.arrow}</button></form>
    </div>
  </article>`;
}
function vFeed() {
  const list = POSTS.filter(p => BY[p.s] && PROFILES.some(x => x.id === p.by));
  try { localStorage.setItem('tom-feedseen-' + ME, list[0]?.d || ''); } catch (e) { }
  updateFeedDot();
  return `<h1 class="page-h display">Kitchen feed</h1>
    <p class="note" style="margin:0 0 16px">What everyone’s been cooking. Made something? Open the recipe and tap <b>I cooked it</b> to post yours.</p>
    ${list.length ? `<div class="posts">${list.map(p => postCard(p)).join('')}</div>` : empty('Nothing posted yet. Cook something from Tom, tap I cooked it, and share how it turned out.', 'chilli')}`;
}
function rpostsHtml(s) {
  const list = (RPOSTS[s] || POSTS.filter(p => p.s === s)).filter(p => PROFILES.some(x => x.id === p.by));
  if (!list.length) return `<p class="note" style="margin:0">No one’s posted this yet. Cooked it? Show everyone how yours came out.</p>`;
  return `<div class="posts">${list.slice(0, 12).map(p => postCard(p, { noRecipe: true })).join('')}</div>`;
}
async function loadRPosts(s) {
  const r = await api('posts?s=' + encodeURIComponent(s));
  if (!r.ok) return;
  RPOSTS[s] = r.j.posts || [];
  const el = document.getElementById('rposts'); if (el && RS.s === s) el.innerHTML = rpostsHtml(s);
}
function friendsStrip(s) {
  const fr = PROFILES.filter(p => p.id !== ME);
  const loved = fr.filter(p => (STATE[p.id]?.ratings?.[s] || 0) >= 4 || STATE[p.id]?.favs?.[s] || STATE[p.id]?.likes?.[s]);
  const cooked = fr.filter(p => (STATE[p.id]?.cooked || []).some(c => c.s === s) || POSTS.some(x => x.s === s && x.by === p.id));
  const ppl = [...new Set([...loved, ...cooked])];
  if (!ppl.length) return '';
  const bits = [];
  if (loved.length) bits.push('Loved by ' + esc(listAnd(loved.map(p => p.name))));
  const ck = cooked.filter(p => !loved.includes(p));
  if (ck.length) bits.push((loved.length ? 'made by ' : 'Made by ') + esc(listAnd(ck.map(p => p.name))));
  return `<div class="fstrip"><span class="faces">${ppl.slice(0, 5).map(p => face(p, 'sm')).join('')}</span><span>${bits.join(', ')}</span></div>`;
}
function updateFeedDot() {
  const d = document.querySelector('[data-feeddot]'); if (!d) return;
  let seen = ''; try { seen = localStorage.getItem('tom-feedseen-' + ME) || ''; } catch (e) { }
  d.hidden = !POSTS.some(p => p.by !== ME && p.d > seen);
}
function cookSheetHtml() {
  const r = BY[CK.s];
  return `<h2 class="display" style="margin:0 0 4px;font-size:26px">How did it turn out?</h2>
    <p class="note" style="margin:0 0 14px">${esc(r.t)}</p>
    <label class="ckphoto">${CK.img ? `<img src="/api/img/${CK.img}" alt="Your photo">` : CK.up ? '<span class="spin"></span>' : `${I.camera}<span>Add a photo of yours</span>`}<input type="file" id="ckphoto" accept="image/*"></label>
    <div class="stars" role="radiogroup" aria-label="Your rating" style="margin:14px 0 6px">${[1, 2, 3, 4, 5].map(v => `<button type="button" role="radio" aria-checked="${CK.r === v}" aria-label="${v} star${v > 1 ? 's' : ''}" class="${v <= CK.r ? 'on' : ''}" data-act="ckstar" data-v="${v}">★</button>`).join('')}</div>
    <label class="sr" for="cktext">Say something</label>
    <textarea id="cktext" rows="3" maxlength="1200" placeholder="How was it? Any tweaks you made?">${esc(CK.t)}</textarea>
    <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:10px;margin-top:14px">
      <button type="button" class="btn" data-act="cklog">Just log it</button>
      <button type="button" class="btn red" data-act="ckpost" ${CK.up || CK.busy ? 'disabled' : ''}>${CK.busy ? '<span class="spin"></span>' : 'Post to the feed'}</button>
    </div>`;
}
const redrawCook = () => { const sh = document.querySelector('.sheet'); if (sh && CK) { CK.t = document.getElementById('cktext')?.value ?? CK.t; sh.innerHTML = '<div class="grab"></div>' + cookSheetHtml(); } };
function logCooked(s, r) { my().cooked.push({ s, d: new Date().toISOString() }); if (r) my().ratings[s] = r; save(); }
function findPost(id) { return POSTS.find(p => p.id === id) || Object.values(RPOSTS).flat().find(p => p.id === id); }
function eachCopy(id, fn) { [POSTS, ...Object.values(RPOSTS)].forEach(list => list.forEach(p => { if (p.id === id) fn(p); })); }
function redrawPost(id) {
  const p = findPost(id); if (!p) return;
  document.querySelectorAll(`#post-${id}`).forEach(el => { const tmp = document.createElement('div'); tmp.innerHTML = postCard(p, { noRecipe: route().startsWith('r-') }); el.replaceWith(tmp.firstElementChild); });
}

/* ================================================================ explore */
const X = { q: '', g: 'all', f: '', sort: 'top', shown: 24 };
const myFree = () => me().free || [];
function filtered() {
  const q = X.q.trim().toLowerCase(), fr = myFree();
  let list = D.filter(r => {
    if (X.g !== 'all' && r.p !== X.g) return false;
    if (!safeFor(r, fr)) return false;
    if (X.f === 'friends' && !r.user) return false;
    if (X.f === 'favs' && !isFav(r.s)) return false;
    if (X.f === 'quick' && !(r.m && r.m <= 30)) return false;
    if (X.f === 'light' && !(r.n[0] && r.n[0] <= 600)) return false;
    if (X.f === 'veggie' && !(r.d || []).some(d => /veg/i.test(d))) return false;
    if (q && !(r.t.toLowerCase().includes(q) || r.i.some(x => String(x[1]).toLowerCase().includes(q)))) return false;
    return true;
  });
  const top = s => { const a = avgRating(s); return a ? a.avg + a.n * 0.1 : 0; };
  const sorters = { top: (a, b) => top(b.s) - top(a.s) || PS[IDX[b.s]] - PS[IDX[a.s]], protein: (a, b) => b.n[1] - a.n[1], lean: (a, b) => b.n[1] / Math.max(b.n[0], 1) - a.n[1] / Math.max(a.n[0], 1), quick: (a, b) => (a.m || 999) - (b.m || 999), new: (a, b) => (b.user ? 1 : 0) - (a.user ? 1 : 0) || String(b.created || '').localeCompare(String(a.created || '')) };
  return list.sort(sorters[X.sort]);
}
function vExplore() {
  const list = filtered();
  return `<h1 class="page-h display">Explore</h1>
    <div class="search"><label class="sr" for="q">Search recipes</label><input id="q" type="search" placeholder="Search dishes or ingredients" value="${esc(X.q)}" autocomplete="off" enterkeyhint="search"></div>
    <div class="chips" role="group" aria-label="Filters">${[['', 'Everything'], ['friends', 'Friends’ recipes'], ['favs', 'Favourites'], ['quick', '30 min or less'], ['light', 'Under 600 kcal'], ['veggie', 'Veggie']].map(([v, l]) => `<button type="button" class="chip" data-act="xf" data-v="${v}" aria-pressed="${X.f === v}">${l}</button>`).join('')}</div>
    <div class="chips" role="group" aria-label="Protein" style="margin-top:8px">${[['all', 'All proteins'], ...Object.entries(GROUPS)].map(([v, l]) => `<button type="button" class="chip" data-act="xg" data-v="${v}" aria-pressed="${X.g === v}">${l}</button>`).join('')}</div>
    <div class="chips free" role="group" aria-label="Free from" style="margin-top:8px"><span class="chiplab">Free from</span>${Object.entries(FREE).map(([k, l]) => `<button type="button" class="chip" data-act="xfree" data-v="${k}" aria-pressed="${myFree().includes(k)}">${myFree().includes(k) ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12l5 5 9-10"/></svg>' : ''}${l}</button>`).join('')}</div>
    ${myFree().length ? `<p class="freenote">Hiding anything with ${freeWords(myFree())}. Tom works this out from ingredient names, so check labels on stock, sauces and anything packaged.</p>` : ''}
    <div class="sortrow"><span class="note num">${list.length} recipe${list.length === 1 ? '' : 's'}</span>
      <label><span class="sr">Sort by</span><select id="xsort">${[['top', 'Top rated'], ['protein', 'Most protein'], ['lean', 'Protein per calorie'], ['quick', 'Quickest'], ['new', 'Newest added']].map(([v, l]) => `<option value="${v}" ${X.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${list.length ? `<div class="grid" id="xgrid">${list.slice(0, X.shown).map(r => { const c = checksFor(r, myFree()); return card(r, c.length ? 'Check: ' + c.slice(0, 2).join(', ') : '', { small: true }); }).join('')}</div>
    ${list.length > X.shown ? `<div style="display:flex;justify-content:center;margin-top:20px"><button class="btn" data-act="more">Show more</button></div>` : ''}` : empty('Nothing matches that. Try another word or fewer filters.', 'chilli')}`;
}

/* ================================================================ recipe page */
const RS = { s: null, sv: 2, done: {}, got: {} };
let wakeLock = null, wakeWanted = false;
async function setWake(on) {
  try {
    if (on && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; document.querySelectorAll('[data-act="wake"]').forEach(b => b.setAttribute('aria-pressed', 'false')); }); }
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { toast('Your phone wouldn’t keep the screen on just now.'); }
  document.querySelectorAll('[data-act="wake"]').forEach(b => b.setAttribute('aria-pressed', String(!!wakeLock)));
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wakeWanted && !wakeLock) setWake(true); });

/* ---------------------------------------------------------------- cooking timers
   Times in a method step ("8–10 min", "1 hr 15 min", "30 seconds") become buttons. A tap starts a timer that
   sits above the nav bar on every page, keeps the screen awake while it runs and rings when it's done.
   Ranges count down to the lower number so you can check early, with +1 min to keep going. */
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, 'twenty-five': 25, thirty: 30, forty: 40, 'forty-five': 45, sixty: 60, 'a few': 3, 'a couple of': 2, 'a couple': 2 };
const TIME_RE = new RegExp(
  // digits: "8–10 min", "1 hr 15 min", "1½ hours", "30 seconds"
  String.raw`(\d+(?:\.\d+)?)(½)?(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|hr|h|minutes?|mins?|min|seconds?|secs?|sec)\b(?:\s*(?:and\s*)?(\d+)\s*(?:minutes?|mins?|min)\b)?` +
  // words: "half an hour", "an hour and a half", "a few minutes", "about a minute", "five minutes"
  String.raw`|\b(half an hour|an hour and a half|` + Object.keys(NUMW).sort((x, y) => y.length - x.length).join('|') + String.raw`)(?:\s+(hours?|minutes?|mins?|seconds?))?\b`, 'gi');
const unitSec = u => /^h/i.test(u) ? 3600 : /^m/i.test(u) ? 60 : 1;
function timeSec(m, a, half, b, u, extra, w, wu) {
  if (a) return Math.round((+a + (half ? .5 : 0)) * unitSec(u) + (extra ? +extra * 60 : 0));
  const lw = (w || '').toLowerCase();
  if (lw === 'half an hour') return 1800;
  if (lw === 'an hour and a half') return 5400;
  if (!wu) return 0; // a bare word like "a" or "two" with no unit isn't a time
  return Math.round(NUMW[lw] * unitSec(wu));
}
/* a short name for what's being timed, from the words around the time: "Char broccoli", "Rest chicken" */
const T_ART = /\b(the|a|an|your|some|all|of|half|little|it|them|this|that|these|those|everything)\b/gi;
const T_VERBS = 'fry|char|roast|bake|boil|simmer|blanch|steam|grill|toast|cook|rest|leave|stir|sear|poach|brown|reduce|chill|marinate|soak|whisk|knead|prove|rise|set|cool|microwave|heat|warm|melt|saute|sauté|braise|stew|stand|wilt|cover|flip|turn|caramelise|crisp|griddle|bubble|blitz|infuse|freeze|defrost|rinse|drain';
const T_PREP = /\s(in|into|on|onto|at|with|over|under|until|till|to|from|for|about|around|by|through|before|after|while|or|and|so|if|as|without)\b.*$/i;
const T_LEAD = /^\s*(and then|and|then|meanwhile|now|once|after that|next|finally|also|or)\s+/i;
const T_TAIL = /\s*\b(for|about|around|roughly|approximately|another|a further|further|over|in|after|at least|up to|a|an|the|or|until)\s*$/i;
const tclean = x => x.replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim();
function stepObject(step, at) {
  // the thing being cooked: the nearest earlier "verb + thing" in the step, e.g. "Add the chicken"
  const parts = step.slice(0, at).replace(/\([^)]*\)/g, ' ').split(new RegExp(`[.;:!?(),]|\\bthen\\b|\\sand\\s(?=(?:${T_VERBS}|add|put|place|tip|sit|lay|pour|mix|toss|season|rub|slice|chop)\\b)`, 'i')).reverse();
  for (const p of parts) {
    const words = tclean(p).replace(T_LEAD, '').replace(T_ART, ' ').replace(/\s+/g, ' ').trim().split(' ');
    if (words.length < 2 || /^(if|when|while|once|as|until|you)\b/i.test(words[0])) continue;
    const rest = (' ' + words.slice(1).join(' ')).replace(T_PREP, '').trim().split(' ').filter(Boolean);
    if (rest.length) return rest[rest.length - 1].toLowerCase();
  }
  return '';
}
function timerLabel(step, at) {
  let clause = step.slice(0, at).replace(/\([^)]*\)/g, ' ').split(/[.;:!?(),]|\bthen\b/i).pop();
  const parts = clause.split(new RegExp(`\\sand\\s(?=(?:${T_VERBS})\\b)`, 'i')); clause = parts[parts.length - 1];
  clause = tclean(clause).replace(T_LEAD, '');
  for (let k = 0; k < 4; k++) clause = clause.replace(T_TAIL, '').replace(T_LEAD, '');
  clause = clause.replace(/^(leave|set aside|allow)\s+(?:\w+\s+)?to\s+(\w+)/i, '$2');
  let phrase = clause.replace(T_ART, ' ').replace(/\s+/g, ' ').trim();
  const m = phrase.match(T_PREP); if (m) phrase = phrase.slice(0, m.index).trim();
  let words = phrase.split(' ').filter(Boolean).slice(0, 4);
  if (words.length < 2) { const obj = stepObject(step, at); if (obj && obj !== (words[0] || '').toLowerCase()) words = [...(words.length ? words : ['Cook']), obj]; }
  const s = words.join(' ').toLowerCase();
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}
const unesc = x => x.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
function timerise(html, slug, title, step) {
  let n = 0;
  return html.replace(TIME_RE, (...g) => {
    const m = g[0], sec = timeSec(...g.slice(0, 8));
    if (!sec || sec < 15 || sec > 24 * 3600) return m;
    const key = `${slug}|${step}|${n++}`;
    const at = g[g.length - 2], whole = g[g.length - 1];
    let label = ''; try { label = timerLabel(unesc(whole.slice(0, at)) + ' ', unesc(whole.slice(0, at)).length); } catch (e) { }
    return `<button type="button" class="tbtn" data-act="timer" data-key="${esc(key)}" data-label="${esc(label)}" data-sec="${sec}" data-slug="${esc(slug)}" data-title="${esc(title)}" data-step="${step}" data-txt="${esc(m)}" aria-label="Start a ${fmtT(sec)} timer"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg><span class="tt">${m}</span></button>`;
  });
}
/* the time in the method that's counting down turns red, fills as it goes and shows what's left */
function paintTimerButtons() {
  document.querySelectorAll('.tbtn.on').forEach(b => {
    if (TIMERS.some(t => t.key === b.dataset.key)) return;
    b.classList.remove('on', 'ring', 'paused'); b.style.removeProperty('--p');
    b.querySelector('.tt').textContent = b.dataset.txt; b.setAttribute('aria-label', 'Start a timer');
  });
  for (const t of TIMERS) {
    if (!t.key) continue;
    const b = document.querySelector(`.tbtn[data-key="${CSS.escape(t.key)}"]`); if (!b) continue;
    const left = tLeft(t), paused = !t.end && !t.done;
    b.classList.add('on'); b.classList.toggle('ring', t.done); b.classList.toggle('paused', paused);
    b.style.setProperty('--p', (t.done ? 100 : Math.min(100, 100 * (1 - left / t.dur))) + '%');
    const txt = t.done ? 'Done' : fmtT(left) + (paused ? ' paused' : '');
    const tt = b.querySelector('.tt'); if (tt.textContent !== txt) tt.textContent = txt;
    b.setAttribute('aria-label', t.done ? 'Timer done, tap to stop' : paused ? 'Timer paused, tap to resume' : 'Timer running, tap to pause');
  }
}
const hideTimers = () => { const d = document.getElementById('timers'); if (d) d.hidden = true; document.documentElement.style.setProperty('--dock', '0px'); };
let TIMERS = [];
try { TIMERS = JSON.parse(localStorage.getItem('tom-timers') || '[]'); } catch (e) { }
const saveTimers = () => { try { localStorage.setItem('tom-timers', JSON.stringify(TIMERS)); } catch (e) { } };
const tLeft = t => t.end ? Math.max(0, Math.round((t.end - Date.now()) / 1000)) : t.left;
const fmtT = sec => { const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), ss = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };
let audio = null, ringing = null, timerTick = null, timerLock = null, bell = null;
/* The alarm is a short chime rendered into a WAV and played through an <audio> element: on iPhone that plays
   even with the ring/silent switch on, unlike Web Audio. iOS only lets it play later if it was started once
   from a tap, so the first tap (and every timer start) primes it silently. */
function chimeWav() {
  const rate = 22050, len = Math.round(rate * 1.5), data = new Int16Array(len);
  [[0, 988], [.2, 988], [.4, 1319]].forEach(([t0, f]) => {
    const st = Math.round(t0 * rate), n = Math.round(.32 * rate);
    for (let i = 0; i < n && st + i < len; i++) {
      const t = i / rate, env = Math.min(1, t / .01) * Math.exp(-t * 9);
      data[st + i] += Math.round(13000 * env * (Math.sin(2 * Math.PI * f * t) + .25 * Math.sin(4 * Math.PI * f * t)));
    }
  });
  const buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf);
  const w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 2, true);
  new Int16Array(buf, 44).set(data);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
function unlockAudio() {
  try {
    if (!bell) { bell = new Audio(chimeWav()); bell.loop = true; bell.preload = 'auto'; bell.setAttribute('playsinline', ''); }
    if (!ringing) { bell.muted = true; const pr = bell.play(); if (pr) pr.then(() => { if (!ringing) { bell.pause(); bell.currentTime = 0; } bell.muted = false; }).catch(() => { bell.muted = false; }); }
  } catch (e) { }
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
  } catch (e) { }
}
document.addEventListener('pointerdown', function first() { unlockAudio(); document.removeEventListener('pointerdown', first, true); }, true);
function chime() { // Web Audio back-up, used only if the <audio> element won't play
  if (!audio) return;
  try {
    if (audio.state !== 'running') audio.resume();
    const t0 = audio.currentTime;
    [0, .2, .4].forEach((d, k) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = k === 2 ? 1319 : 988;
      g.gain.setValueAtTime(0, t0 + d); g.gain.linearRampToValueAtTime(.4, t0 + d + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + d + .3);
      o.connect(g); g.connect(audio.destination); o.start(t0 + d); o.stop(t0 + d + .32);
    });
  } catch (e) { }
}
function startRinging() {
  if (ringing) return;
  let n = 0, bellOk = false;
  if (bell) { bell.muted = false; bell.currentTime = 0; const pr = bell.play(); if (pr) pr.then(() => { bellOk = true; }).catch(() => { }); }
  ringing = setInterval(() => {
    if (!bellOk) chime();
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (++n > 80) stopRinging();
  }, 1500);
  setTimeout(() => { if (ringing && !bellOk) chime(); }, 300);
}
function stopRinging() { clearInterval(ringing); ringing = null; if (bell) { bell.pause(); bell.currentTime = 0; } if (navigator.vibrate) navigator.vibrate(0); }
async function holdScreenForTimers(on) {
  try {
    if (on && !timerLock && 'wakeLock' in navigator && document.visibilityState === 'visible') { timerLock = await navigator.wakeLock.request('screen'); timerLock.addEventListener('release', () => { timerLock = null; }); }
    else if (!on && timerLock) { await timerLock.release(); timerLock = null; }
  } catch (e) { }
}
function startTimer(d) {
  unlockAudio();
  const sec = +d.sec;
  const t = { id: Date.now().toString(36), key: d.key, label: d.label || '', s: d.slug, title: d.title, step: +d.step, txt: d.txt, dur: sec, end: Date.now() + sec * 1000, left: sec, done: false };
  TIMERS.push(t); saveTimers(); drawTimers();
  toast(`${d.label || 'Timer'} · ${fmtT(sec)}`);
}
function timerAct(act, id) {
  const t = TIMERS.find(x => x.id === id); if (!t) return;
  if (act === 'pause') { t.left = tLeft(t); t.end = null; }
  else if (act === 'resume') { unlockAudio(); t.end = Date.now() + t.left * 1000; }
  else if (act === 'add') {
    unlockAudio(); t.dur += 60;
    if (t.done) { t.done = false; t.end = Date.now() + 60000; t.dur = 60; }
    else if (t.end) t.end += 60000;
    else t.left += 60;
  }
  else if (act === 'stop') TIMERS = TIMERS.filter(x => x !== t);
  if (!TIMERS.some(x => x.done)) stopRinging();
  saveTimers(); drawTimers();
}
function drawTimers() {
  let dock = document.getElementById('timers');
  if (!dock) { dock = document.createElement('div'); dock.id = 'timers'; dock.className = 'timers'; dock.setAttribute('aria-live', 'polite'); document.body.appendChild(dock); }
  dock.hidden = !TIMERS.length || !ME;
  dock.innerHTML = TIMERS.map(t => {
    const left = tLeft(t), pct = t.dur ? Math.min(100, 100 * (1 - left / t.dur)) : 100, paused = !t.end && !t.done;
    return `<div class="timer${t.done ? ' ring' : ''}${paused ? ' paused' : ''}" data-id="${t.id}" style="--p:${pct}%">
      <a class="tl" href="#r-${esc(t.s)}"><b class="num" data-left>${t.done ? 'Done' : fmtT(left)}</b><span><strong>${esc(t.label || 'Step ' + t.step)}</strong> · ${esc(t.title)}</span></a>
      ${t.done ? `<button type="button" data-act="tim" data-do="add" data-id="${t.id}">+1 min</button>`
        : `<button type="button" data-act="tim" data-do="${paused ? 'resume' : 'pause'}" data-id="${t.id}" aria-label="${paused ? 'Resume' : 'Pause'}">${paused ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>'}</button>`}
      <button type="button" data-act="tim" data-do="stop" data-id="${t.id}" aria-label="${t.done ? 'Stop the alarm' : 'Cancel timer'}">${t.done ? 'Stop' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'}</button>
    </div>`;
  }).join('');
  document.documentElement.style.setProperty('--dock', dock.hidden ? '0px' : dock.offsetHeight + 34 + 'px');
  paintTimerButtons();
  const running = TIMERS.some(t => t.end && !t.done);
  holdScreenForTimers(running);
  if (TIMERS.length && !timerTick) timerTick = setInterval(tickTimers, 250);
  if (!TIMERS.length && timerTick) { clearInterval(timerTick); timerTick = null; }
}
function tickTimers() {
  let redraw = false;
  for (const t of TIMERS) {
    if (t.end && !t.done && tLeft(t) <= 0) { t.done = true; t.end = null; t.left = 0; redraw = true; toast(t.label ? `${t.label}: time’s up` : `${t.title}: step ${t.step} timer is done`); }
    const el = document.querySelector(`.timer[data-id="${t.id}"]`);
    if (el && !t.done) { el.querySelector('[data-left]').textContent = fmtT(tLeft(t)); el.style.setProperty('--p', Math.min(100, 100 * (1 - tLeft(t) / t.dur)) + '%'); }
  }
  if (redraw) { saveTimers(); drawTimers(); } else paintTimerButtons();
  if (TIMERS.some(t => t.done)) startRinging();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && TIMERS.length) { tickTimers(); drawTimers(); } });

function freeWarn(r) {
  const fr = freeOf(whoIds().concat(ME));
  if (!fr.length) return '';
  const a = algOf(r), has = fr.filter(k => a[k].has.length), chk = fr.filter(k => !a[k].has.length && a[k].check.length);
  if (!has.length && !chk.length) return `<p class="freewarn ok">${I.check}<span>No ${freeWords(fr)} in the ingredients. Still check labels on anything packaged.</span></p>`;
  return `${has.length ? `<p class="freewarn bad"><b>Contains ${listAnd(has.map(k => FREE[k].toLowerCase()))}</b><span>${has.map(k => `${FREE[k]}: ${esc(listAnd([...new Set(a[k].has)]))}`).join(' · ')}</span></p>` : ''}
    ${chk.length ? `<p class="freewarn chk"><b>Check the labels</b><span>${chk.map(k => `${esc(listAnd([...new Set(a[k].check)]))} can contain ${FREE[k].toLowerCase()}`).join(' · ')}</span></p>` : ''}`;
}
function vRecipe(s) {
  const r = BY[s];
  if (!r) return empty('That recipe isn’t here any more.', 'onion', '<a class="btn" href="#home">Back home</a>');
  if (RS.s !== s) { RS.s = s; RS.sv = onList(s) || cookCount(); RS.done = {}; RS.got = {}; loadComments(s); loadRPosts(s); }
  document.title = r.t + ' · Tom';
  const f = RS.sv / (r.sv || RS.sv);
  const main = r.i.filter(x => !x[2]), serve = r.i.filter(x => x[2]);
  const mine = r.user && (r.by === ME || me().admin);
  const myR = my().ratings[s] || 0, myRev = my().reviews[s] || '';
  const reviews = PROFILES.filter(p => p.id !== ME && (STATE[p.id]?.ratings?.[s] || STATE[p.id]?.reviews?.[s])).map(p => ({ p, r: STATE[p.id].ratings[s] || 0, t: STATE[p.id].reviews[s] || '' }));
  const av = avgRating(s);
  const planned = PLAN.items.filter(x => x.s === s && x.d >= isoDay(new Date())).sort((a, b) => a.d.localeCompare(b.d))[0];
  const cooked = my().cooked.filter(c => c.s === s);
  const hhNotes = household().filter(p => p.id !== ME && STATE[p.id]?.notes?.[s]);
  const comments = COMMENTS[s];
  const n = r.n;
  return `<div class="hero">${photo(r, '', 1100)}
      <div class="bar"><button type="button" class="ibtn" data-act="back" aria-label="Back">${I.back}</button>
      <button type="button" class="ibtn" data-act="fav" data-s="${s}" aria-pressed="${isFav(s)}" aria-label="${isFav(s) ? 'Remove from favourites' : 'Add to favourites'}">${I.heart}</button></div></div>
    <h1 class="rtitle display">${esc(r.t)}</h1>
    <div class="by">${r.user ? `${face(P(r.by), 'sm')}<span>Added by ${r.by === ME ? 'you' : esc(P(r.by).name)}${r.src ? ` · <a href="${esc(r.src)}" target="_blank" rel="noopener">original ↗</a>` : ''}</span>` : `<span>From <a href="https://www.mob.co.uk/recipes/${s}" target="_blank" rel="noopener">Mob</a></span>`}${av ? ` · ${starsRO(av.avg)} <span class="num">${av.avg.toFixed(1)}</span>` : ''}</div>
    ${r.about ? `<p style="margin:10px 0 0;font-size:16px">${esc(r.about)}</p>` : ''}
    ${friendsStrip(s)}
    <div class="stats">
      <div class="stat p"><b class="num">${n[1] || '–'}${n[1] ? '<small style="font-size:14px">g</small>' : ''}</b><span>Protein</span></div>
      <div class="stat"><b class="num">${n[0] || '–'}</b><span>kcal</span></div>
      <div class="stat"><b class="num">${r.m || '–'}</b><span>Minutes</span></div>
      <div class="stat"><b class="num">${r.sv || '–'}</b><span>Serves</span></div>
    </div>
    <div class="actions">
      <button type="button" class="btn${planned ? ' on' : ''}" data-act="plansheet" data-s="${s}">${I.cal}${planned ? dayName(planned.d) : 'Add to plan'}</button>
      <button type="button" class="btn${onList(s) ? ' on' : ''}" data-act="addlist" data-s="${s}">${I.bag}${onList(s) ? 'On the list' : 'Shopping list'}</button>
      <button type="button" class="btn${cooked.length ? ' on' : ''}" data-act="cooked" data-s="${s}">${I.check}${cooked.length ? 'Cooked ×' + cooked.length : 'I cooked it'}</button>
    </div>

    <section class="sec">
      <div class="sec-h"><h2>Nutrition</h2><span class="note">per serving</span></div>
      <div class="panel">
        <div class="macros">
          <div><span>Protein</span><b class="num">${n[1]}g</b></div><div><span>Carbs</span><b class="num">${n[2]}g</b></div><div><span>Fat</span><b class="num">${n[4]}g</b></div>
          <div><span>Fibre</span><b class="num">${n[6]}g</b></div><div><span>Sugars</span><b class="num">${n[3]}g</b></div><div><span>Sat fat</span><b class="num">${n[5]}g</b></div>
        </div>
        ${r.est ? `<span class="est">${I.spark} Estimated by Tom from the ingredients, so treat it as a guide.</span>` : ''}
      </div>
    </section>

    ${freeWarn(r)}
    <section class="sec">
      <div class="sec-h"><h2>Ingredients</h2>
        <span class="stepper" role="group" aria-label="Servings"><button type="button" data-act="sv" data-d="-1" aria-label="Fewer servings" ${RS.sv <= 1 ? 'disabled' : ''}>−</button><output>${RS.sv} ${RS.sv === 1 ? 'serving' : 'servings'}</output><button type="button" data-act="sv" data-d="1" aria-label="More servings" ${RS.sv >= 24 ? 'disabled' : ''}>+</button></span></div>
      <div class="panel">${main.map((x, k) => `<div class="ing${RS.got[k] ? ' got' : ''}" data-act="got" data-k="${k}" role="checkbox" aria-checked="${!!RS.got[k]}" tabindex="0"><span>${esc(x[1])}</span><span>${esc(scaledQty(x[0], f))}</span></div>`).join('')}</div>
      ${serve.length ? `<p class="label" style="margin:6px 4px 0">To serve</p><div class="panel">${serve.map(x => `<div class="ing"><span>${esc(x[1])}</span><span>${esc(scaledQty(x[0], f))}</span></div>`).join('')}</div>` : ''}
    </section>

    <section class="sec" id="method">
      <div class="sec-h"><h2>Method</h2>${'wakeLock' in navigator ? `<button type="button" class="toggle" data-act="wake" aria-pressed="${!!wakeLock}"><i></i>Keep screen on</button>` : ''}</div>
      ${r.k && r.k.length ? `<ol class="method">${r.k.map((st, k) => `<li data-act="step" data-k="${k}" class="${RS.done[k] ? 'done' : ''}" role="button" aria-pressed="${!!RS.done[k]}"><span>${timerise(esc(st), s, r.t, k + 1)}</span></li>`).join('')}</ol>` : empty('No method yet.', 'carrot')}
      ${!r.user ? `<p class="note">Written from the ingredient list, so treat timings as a guide. <a href="https://www.mob.co.uk/recipes/${s}" target="_blank" rel="noopener">Mob’s original ↗</a></p>` : ''}
    </section>

    <section class="sec">
      <div class="sec-h"><h2>How it turned out</h2><button type="button" class="btn small dark" data-act="cooked" data-s="${s}">${I.camera.replace(/30/g, '18')} Post yours</button></div>
      <div id="rposts">${rpostsHtml(s)}</div>
    </section>

    <section class="sec">
      <div class="sec-h"><h2>Your rating</h2></div>
      <div class="panel" style="padding:14px 16px;display:flex;flex-direction:column;gap:10px">
        <div class="stars" role="radiogroup" aria-label="Your rating">${[1, 2, 3, 4, 5].map(v => `<button type="button" role="radio" aria-checked="${myR === v}" aria-label="${v} star${v > 1 ? 's' : ''}" class="${v <= myR ? 'on' : ''}" data-act="rate" data-s="${s}" data-v="${v}">★</button>`).join('')}</div>
        <label class="sr" for="review">Your review</label>
        <textarea id="review" placeholder="Write a review for everyone to see: what worked, what you’d change…" maxlength="1500">${esc(myRev)}</textarea>
        <div style="display:flex;gap:8px;justify-content:flex-end">${myRev ? `<button type="button" class="btn small" data-act="delreview" data-s="${s}">Remove</button>` : ''}<button type="button" class="btn small dark" data-act="savereview" data-s="${s}">${myRev ? 'Update review' : 'Post review'}</button></div>
      </div>
    </section>

    ${reviews.length ? `<section class="sec"><div class="sec-h"><h2>Reviews</h2>${av ? `<span class="note num">${av.n} rating${av.n > 1 ? 's' : ''}</span>` : ''}</div>
      <div class="panel">${reviews.map(x => `<div class="rev">${face(x.p)}<div class="tx"><span class="nm">${esc(x.p.name)} ${x.r ? starsRO(x.r) : ''}</span>${x.t ? `<p>${esc(x.t)}</p>` : ''}</div></div>`).join('')}</div></section>` : ''}

    <section class="sec">
      <div class="sec-h"><h2>Comments</h2></div>
      <div class="panel" id="comments">${comments === undefined ? '<div class="empty"><span class="spin"></span></div>' : commentsHtml(s)}</div>
    </section>

    <section class="sec">
      <div class="sec-h"><h2>Your notes</h2><span class="note">${household().length > 1 ? 'shared with ' + esc(household().filter(p => p.id !== ME).map(p => p.name).join(' & ')) : 'just for you'}</span></div>
      <label class="sr" for="note">Your notes</label>
      <textarea id="note" placeholder="Swaps, shortcuts, what you’d do next time…">${esc(my().notes[s] || '')}</textarea>
      ${hhNotes.map(p => `<div class="panel" style="padding:12px 14px"><span class="label">${esc(p.name)}’s notes</span><p style="margin:4px 0 0;white-space:pre-wrap">${esc(STATE[p.id].notes[s])}</p></div>`).join('')}
    </section>

    ${mine ? `<section class="sec" style="flex-direction:row;gap:8px"><a class="btn" href="#edit-${s}">Edit recipe</a><button class="btn" data-act="delrecipe" data-s="${s}" style="color:var(--red-ink)">Delete</button></section>` : ''}

    <section class="sec"><div class="sec-h"><h2>More like this</h2></div>${row(similar(s, 10))}</section>`;
}
function commentsHtml(s) {
  const list = COMMENTS[s] || [];
  return `${list.length ? list.map(c => `<div class="rev">${face(P(c.by))}<div class="tx"><span class="nm">${esc(P(c.by).name)} <time>${ago(c.d)}</time></span><p>${esc(c.t)}</p>${c.by === ME || me().admin ? `<button type="button" class="del" data-act="delcomment" data-s="${s}" data-id="${c.id}">Delete</button>` : ''}</div></div>`).join('') : '<p class="note" style="padding:14px 16px 0;margin:0">No comments yet. Start the conversation.</p>'}
    <form class="compose" id="commentform" data-s="${s}"><label class="sr" for="ctext">Add a comment</label><textarea id="ctext" placeholder="Add a comment…" maxlength="1000" rows="1"></textarea><button class="btn dark small" type="submit" style="min-height:48px">Post</button></form>`;
}
async function loadComments(s) {
  const r = await api('comments?s=' + encodeURIComponent(s));
  COMMENTS[s] = r.ok ? r.j.comments : [];
  const el = document.getElementById('comments');
  if (el && RS.s === s) el.innerHTML = commentsHtml(s);
}

/* ---------------------------------------------------------------- plan sheet */
function planSheet(s, d) {
  const r = BY[s]; if (!r) return;
  const start = new Date(); const days = [...Array(14)].map((_, k) => isoDay(addDays(start, k)));
  PS_STATE = { s, d: d || days[0], sv: onList(s) || r.sv || 2 };
  openSheet(planSheetHtml(), 'Add to plan');
}
let PS_STATE = null;
function planSheetHtml() {
  const r = BY[PS_STATE.s]; const start = new Date(); const days = [...Array(14)].map((_, k) => isoDay(addDays(start, k)));
  return `<h2>Add to the plan</h2><p class="muted" style="margin:-6px 0 14px">${esc(r.t)}</p>
    <div class="days">${days.map((d, k) => `<button type="button" data-act="psday" data-d="${d}" aria-pressed="${PS_STATE.d === d}"><span>${k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short' })}</span><b>${+d.slice(8)}</b></button>`).join('')}</div>
    <div style="display:flex;align-items:center;justify-content:space-between;margin:16px 0">
      <span>Servings</span><span class="stepper"><button type="button" data-act="pssv" data-d="-1" aria-label="Fewer">−</button><output>${PS_STATE.sv}</output><button type="button" data-act="pssv" data-d="1" aria-label="More">+</button></span></div>
    <label style="display:flex;gap:10px;align-items:center;margin-bottom:16px;font-size:15px"><input type="checkbox" id="pslist" checked style="width:22px;height:22px;accent-color:var(--green)"> Add the ingredients to the shopping list too</label>
    <button type="button" class="btn red block" data-act="psadd">Add to ${dayName(PS_STATE.d)}</button>`;
}

/* ================================================================ plan */
let weekOff = 0;
function vPlan() {
  const wk = addDays(startOfWeek(new Date()), weekOff * 7), today = isoDay(new Date());
  const days = [...Array(7)].map((_, k) => isoDay(addDays(wk, k)));
  const inWeek = PLAN.items.filter(x => days.includes(x.d));
  const label = weekOff === 0 ? 'This week' : weekOff === 1 ? 'Next week' : weekOff === -1 ? 'Last week' : 'Week of ' + new Date(days[0] + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `<h1 class="page-h display">Plan</h1>
    <p class="note" style="margin:0">${household().length > 1 ? 'Shared with ' + esc(household().filter(p => p.id !== ME).map(p => p.name).join(' & ')) + '.' : 'Plan your week, then send it all to the shopping list.'}</p>
    <div class="weeknav"><button type="button" data-act="wk" data-d="-1" aria-label="Previous week">${I.chevL}</button><b>${label}</b><button type="button" data-act="wk" data-d="1" aria-label="Next week">${I.chev}</button></div>
    <div style="display:flex;flex-direction:column;gap:10px">${days.map(d => {
      const its = PLAN.items.filter(x => x.d === d);
      return `<div class="day${d === today ? ' today' : ''}"><div class="dh"><b>${dayName(d, true).replace(/ \d{4}$/, '')}</b>${d === today ? '<span class="label" style="color:var(--red-ink)">Today</span>' : ''}</div>
        ${its.map(x => { const r = BY[x.s]; if (!r) return ''; const u = imgUrl(r, 120); return `<div class="pi">${u ? `<img class="th" src="${u}" alt="" loading="lazy">` : photo(r, 'th', 120)}<a href="#r-${r.s}">${esc(r.t)}<small>${x.sv} serving${x.sv > 1 ? 's' : ''}${r.n[1] ? ' · ' + r.n[1] + 'g protein' : ''}${x.by && x.by !== ME ? ' · added by ' + esc(P(x.by).name) : ''}</small></a><button type="button" class="xbtn" data-act="unplan" data-id="${x.id}" aria-label="Remove ${esc(r.t)}">×</button></div>`; }).join('')}
        <button type="button" class="addday" data-act="pickfor" data-d="${d}">+ Add a recipe</button></div>`;
    }).join('')}</div>
    ${inWeek.length ? `<button type="button" class="btn green block" style="margin-top:16px;min-height:54px" data-act="weektolist" data-from="${days[0]}" data-to="${days[6]}">${I.bag} Add this week to the shopping list</button>` : ''}`;
}
let PICK_FOR = null, PICK_Q = '';
function pickSheetHtml() {
  const q = PICK_Q.trim().toLowerCase();
  const favs = Object.keys(my().favs).filter(s => BY[s]).map(s => BY[s]);
  const list = q ? D.filter(r => r.t.toLowerCase().includes(q)).slice(0, 30) : [...favs, ...recommend([ME], 12).map(x => x.r)].slice(0, 24);
  return `<h2>Add to ${dayName(PICK_FOR, true).replace(/ \d{4}$/, '')}</h2>
    <div class="search" style="position:static;padding-top:0"><input id="pickq" type="search" placeholder="Search recipes" value="${esc(PICK_Q)}" autocomplete="off"></div>
    ${!q && favs.length ? '<p class="label" style="margin:4px 0 6px">Your favourites, then ideas for you</p>' : ''}
    <div id="picklist">${list.map(r => `<button type="button" class="list-btn" data-act="pickrecipe" data-s="${r.s}">${photo(r, 'th', 120).replace('class="ph', 'style="width:48px;height:48px;border-radius:12px;object-fit:cover;flex:0 0 auto" class="ph')}<span>${esc(r.t)}<br><small class="muted">${r.n[1] ? r.n[1] + 'g protein · ' : ''}${r.n[0] ? r.n[0] + ' kcal' : ''}</small></span></button>`).join('') || '<p class="muted">Nothing matches that.</p>'}</div>`;
}

/* ================================================================ shopping list */
function vShop() {
  const list = buildList(SHOP, BY);
  const main = list.filter(it => !it.staple), staples = list.filter(it => it.staple);
  const total = main.length + SHOP.extra.length;
  const got = main.filter(it => SHOP.have[it.key]).length + SHOP.extra.filter(x => x.done).length;
  const byA = {}; main.forEach(it => (byA[it.aisle] = byA[it.aisle] || []).push(it));
  const sortGot = arr => arr.slice().sort((a, b) => (!!SHOP.have[a.key]) - (!!SHOP.have[b.key]) || a.name.localeCompare(b.name));
  const itemRow = it => { const on = !!SHOP.have[it.key], from = [...it.from]; return `<label class="item${on ? ' got' : ''}"><input type="checkbox" data-act="have" data-k="${esc(it.key)}" ${on ? 'checked' : ''}><span class="nm"><b>${esc(it.name)}</b><span>${esc(from.length > 2 ? from.slice(0, 2).join(', ') + ' + ' + (from.length - 2) + ' more' : from.join(', '))}</span></span><span class="amt">${esc(amtText(it))}</span></label>`; };
  const others = household().filter(p => p.id !== ME);
  return `<h1 class="page-h display">Shopping list</h1>
    <p class="note" style="margin:0 0 10px">${others.length ? 'Shared with ' + esc(others.map(p => p.name).join(' & ')) + '.' : 'Your list. Tap the basket on any recipe to add it.'}</p>
    ${total ? `<div class="progress"><span class="num">${got} of ${total}</span><div class="bar"><i style="width:${total ? got / total * 100 : 0}%"></i></div></div>` : ''}
    ${!SHOP.recipes.length && !SHOP.extra.length ? empty('Nothing on the list yet. Add recipes from their page or from your plan, and the ingredients are added up and sorted by aisle.', 'carrot', '<a class="btn dark" href="#plan">Plan the week</a>') : ''}
    ${SHOP.recipes.length ? `<section class="sec"><div class="sec-h"><h2>Cooking</h2></div><div class="panel">${SHOP.recipes.map(({ s, sv }) => { const r = BY[s]; if (!r) return ''; return `<div class="srow"><span class="tt"><a href="#r-${s}">${esc(r.t)}</a></span><span class="stepper" role="group" aria-label="Servings"><button type="button" data-act="shopsv" data-s="${s}" data-d="-1" aria-label="Fewer" ${sv <= 1 ? 'disabled' : ''}>−</button><output>${sv}</output><button type="button" data-act="shopsv" data-s="${s}" data-d="1" aria-label="More" ${sv >= 24 ? 'disabled' : ''}>+</button></span><button type="button" class="xbtn" data-act="shopremove" data-s="${s}" aria-label="Take ${esc(r.t)} off the list">×</button></div>`; }).join('')}</div></section>` : ''}
    <form class="addrow" id="addextra" autocomplete="off" style="margin-top:18px"><input id="extra" type="text" placeholder="Add something else: milk, bin bags…" aria-label="Add an item" maxlength="120" enterkeyhint="done"><button type="submit" class="btn dark">Add</button></form>
    ${total ? `<section>${AISLE_ORDER.filter(a => byA[a]).map(a => `<div class="aisle"><h3>${AISLE_LABEL[a]}</h3><div class="panel">${sortGot(byA[a]).map(itemRow).join('')}</div></div>`).join('')}
      ${SHOP.extra.length ? `<div class="aisle"><h3>Added by hand</h3><div class="panel">${SHOP.extra.map(x => `<label class="item${x.done ? ' got' : ''}"><input type="checkbox" data-act="extradone" data-id="${x.id}" ${x.done ? 'checked' : ''}><span class="nm"><b>${esc(x.t)}</b></span><button type="button" class="del" data-act="extradel" data-id="${x.id}" aria-label="Remove ${esc(x.t)}">×</button></label>`).join('')}</div></div>` : ''}
      ${staples.length ? `<details class="staples"><summary>Cupboard check (${staples.length})</summary><div class="panel">${sortGot(staples).map(itemRow).join('')}</div></details>` : ''}
    </section>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px"><button type="button" class="btn dark" data-act="shopshare">Share or copy</button><button type="button" class="btn" data-act="shopclear">Start a new list</button></div>` : ''}`;
}
function shopText() {
  const list = buildList(SHOP, BY).filter(it => !it.staple && !SHOP.have[it.key]);
  const byA = {}; list.forEach(it => (byA[it.aisle] = byA[it.aisle] || []).push(it));
  let out = 'Shopping list\n';
  AISLE_ORDER.filter(a => byA[a]).forEach(a => { out += '\n' + AISLE_LABEL[a] + '\n'; byA[a].sort((x, y) => x.name.localeCompare(y.name)).forEach(it => { const am = amtText(it); out += '- ' + it.name + (am ? ' (' + am + ')' : '') + '\n'; }); });
  const ex = SHOP.extra.filter(x => !x.done);
  if (ex.length) { out += '\nOther\n'; ex.forEach(x => out += '- ' + x.t + '\n'); }
  return out;
}
function addToShop(s, sv) { const r = BY[s]; if (!r) return; const e = SHOP.recipes.find(x => x.s === s); if (e) e.sv = sv || e.sv; else SHOP.recipes.push({ s, sv: sv || r.sv || 2 }); saveHome('shop'); }

/* ================================================================ add and edit recipes */
let FORM = null, WAY = 'write', IMPORTING = false, ESTIMATING = false, FORM_NOTE = '';
let SNAPS = []; // photos of a recipe waiting to be read: { blob, url }
function blankForm() { return { t: '', about: '', sv: 2, m: '', p: 'chicken', ml: ['Dinner'], itext: '', ktext: '', n: [0, 0, 0, 0, 0, 0, 0], est: 0, img: '', src: '', s: null }; }
function formFrom(r) { return { t: r.t, about: r.about || '', sv: r.sv, m: r.m || '', p: r.p, ml: r.ml || [], itext: r.i.map(x => (x[0] ? x[0] + ' ' : '') + x[1] + (x[2] ? ' (to serve)' : '')).join('\n'), ktext: (r.k || []).join('\n\n'), n: r.n.slice(), est: r.est ? 1 : 0, img: r.img || '', src: r.src || '', s: r.s }; }
function vAdd(editS) {
  if (editS) { const r = BY[editS]; if (!r || !r.user) return empty('You can only edit recipes people have added.', 'onion'); if (!FORM || FORM.s !== editS) FORM = formFrom(r); WAY = 'write'; }
  else if (!FORM || FORM.s) { FORM = blankForm(); FORM_NOTE = ''; }
  const F = FORM;
  const nutLabels = ['Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Sugars (g)', 'Fat (g)', 'Sat fat (g)', 'Fibre (g)'];
  return `<h1 class="page-h display">${editS ? 'Edit recipe' : 'Add a recipe'}</h1>
    ${!editS ? `<p class="note" style="margin:0 0 14px">Something you’ve found or made up. Everyone will be able to see it, rate it and add it to their plan.</p>
    <div class="ways" role="group" aria-label="How do you want to add it">
      <button type="button" class="way" data-act="way" data-v="photo" aria-pressed="${WAY === 'photo'}">${I.camera.replace(/30/g, '24')}Photo</button>
      <button type="button" class="way" data-act="way" data-v="link" aria-pressed="${WAY === 'link'}">${I.link}Paste a link</button>
      <button type="button" class="way" data-act="way" data-v="paste" aria-pressed="${WAY === 'paste'}">${I.text}Paste text</button>
      <button type="button" class="way" data-act="way" data-v="write" aria-pressed="${WAY === 'write'}">${I.pen}Write it</button>
    </div>
    ${WAY === 'photo' ? `<div class="sec" style="margin-top:16px">
      <div class="snaps">${SNAPS.map((p, k) => `<div class="snap"><img src="${p.url}" alt="Recipe photo ${k + 1}"><button type="button" data-act="snapdel" data-k="${k}" aria-label="Remove photo ${k + 1}">×</button></div>`).join('')}
        ${SNAPS.length < 4 ? `<label class="snap add">${I.camera}<span>${SNAPS.length ? 'Add another page' : 'Take or choose a photo'}</span><input type="file" id="snapin" accept="image/*" multiple></label>` : ''}</div>
      <button type="button" class="btn red block" data-act="import" ${IMPORTING || !SNAPS.length ? 'disabled' : ''}>${IMPORTING ? '<span class="spin"></span> Reading the recipe…' : 'Read the recipe'}</button>
      <p class="note">Snap a cookbook page, a magazine or a handwritten card. If it runs over two pages, add both. Tom writes it up in its own words and estimates the nutrition, so check it over before you save.</p></div>` : ''}
    ${WAY === 'link' ? `<div class="sec" style="margin-top:16px"><label class="field"><span>Recipe web address</span><input id="impurl" type="url" inputmode="url" placeholder="https://…" value="${esc(F.src)}"></label><button type="button" class="btn red block" data-act="import" ${IMPORTING ? 'disabled' : ''}>${IMPORTING ? '<span class="spin"></span> Reading the recipe…' : 'Bring it in'}</button><p class="note">Tom reads the page, writes the method in its own words and estimates the nutrition. Check it over before you save.</p></div>` : ''}
    ${WAY === 'paste' ? `<div class="sec" style="margin-top:16px"><label class="field"><span>Paste the recipe</span><textarea id="imptext" rows="8" placeholder="Paste the ingredients and method from anywhere: a message, a notes app, a cookbook photo’s text…"></textarea></label><button type="button" class="btn red block" data-act="import" ${IMPORTING ? 'disabled' : ''}>${IMPORTING ? '<span class="spin"></span> Reading it…' : 'Tidy it up'}</button></div>` : ''}` : ''}
    ${WAY === 'write' || editS ? `<form id="recipeform" class="sec" style="gap:16px" autocomplete="off">
      <label class="photo-pick">${F.img ? `<img src="/api/img/${F.img}" alt="Recipe photo">` : `<span class="ph-empty">${I.camera}Add a photo</span>`}<input type="file" id="rphoto" accept="image/*"><span class="sr">Recipe photo</span></label>
      <label class="field"><span>Name</span><input id="f_t" value="${esc(F.t)}" placeholder="e.g. Sticky miso salmon" maxlength="120" required></label>
      <label class="field"><span>A line about it <small>(optional)</small></span><input id="f_about" value="${esc(F.about)}" maxlength="600" placeholder="Why it’s good, where it’s from"></label>
      <div class="two"><label class="field"><span>Serves</span><input id="f_sv" type="number" inputmode="numeric" min="1" max="24" value="${esc(F.sv)}"></label><label class="field"><span>Time (minutes)</span><input id="f_m" type="number" inputmode="numeric" min="0" max="1440" value="${esc(F.m)}" placeholder="30"></label></div>
      <label class="field"><span>Main protein</span><select id="f_p">${Object.entries(GROUPS).map(([v, l]) => `<option value="${v}" ${F.p === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="field"><span>Good for</span><div class="chips" style="margin:0;padding:0;flex-wrap:wrap">${MEALS.map(m => `<button type="button" class="chip" data-act="meal" data-v="${m}" aria-pressed="${F.ml.includes(m)}">${m}</button>`).join('')}</div></div>
      <label class="field"><span>Ingredients</span><small>One per line, amount first: “400g chicken thighs”, “2 tbsp soy sauce”. Add “(to serve)” for garnishes.</small><textarea id="f_i" rows="8" placeholder="400g chicken thighs\n2 tbsp soy sauce\n1 lime (to serve)">${esc(F.itext)}</textarea></label>
      <label class="field"><span>Method</span><small>One step per line.</small><textarea id="f_k" rows="8" placeholder="Heat the oven to 200°C…">${esc(F.ktext)}</textarea></label>
      <div class="field"><span>Nutrition per serving</span><small>${F.est ? 'Estimated by Tom. Change anything you know better.' : 'Tom can estimate this from the ingredients.'}</small>
        <div class="nutri">${nutLabels.map((l, k) => `<label>${l}<input class="field-in" data-n="${k}" type="number" inputmode="numeric" min="0" value="${F.n[k] || ''}" placeholder="–" style="border:0;background:var(--card);box-shadow:inset 0 0 0 1.5px var(--line);border-radius:12px"></label>`).join('')}</div>
        <button type="button" class="btn" data-act="estimate" ${ESTIMATING ? 'disabled' : ''}>${ESTIMATING ? '<span class="spin"></span> Working it out…' : I.spark + ' Estimate nutrition'}</button>
        ${FORM_NOTE ? `<p class="note">${esc(FORM_NOTE)}</p>` : ''}
      </div>
      <button type="submit" class="btn red block" style="min-height:56px;font-size:17px">${editS ? 'Save changes' : 'Add to Tom'}</button>
      ${editS ? `<a class="btn block" href="#r-${editS}">Cancel</a>` : ''}
    </form>` : ''}`;
}
function readForm() {
  const g = id => document.getElementById(id);
  if (!g('f_t')) return;
  FORM.t = g('f_t').value; FORM.about = g('f_about').value; FORM.sv = g('f_sv').value; FORM.m = g('f_m').value; FORM.p = g('f_p').value;
  FORM.itext = g('f_i').value; FORM.ktext = g('f_k').value;
  document.querySelectorAll('[data-n]').forEach(inp => { FORM.n[+inp.dataset.n] = inp.value === '' ? 0 : Math.max(0, Math.round(+inp.value)); });
}
const formRecipe = () => ({ t: FORM.t.trim(), about: FORM.about.trim(), sv: +FORM.sv || 2, m: +FORM.m || 0, p: FORM.p, ml: FORM.ml, i: FORM.itext.split('\n').map(parseIngredientLine).filter(Boolean), k: parseMethod(FORM.ktext), n: FORM.n.map(v => +v || 0), est: FORM.est ? 1 : 0, img: FORM.img || undefined, src: FORM.src || undefined });

/* ================================================================ me and profiles */
function vMe() {
  const m = me(), s = my();
  const favs = Object.keys(s.favs).filter(k => BY[k]).reverse().map(k => BY[k]);
  const mine = D.filter(r => r.user && r.by === ME);
  const cooked = [...s.cooked].reverse().filter(c => BY[c.s]).slice(0, 8);
  return `<div class="mehead">${face(m, 'lg')}<div><h1 class="display">${esc(m.name)}</h1><p class="note" style="margin:4px 0 0">${household().length > 1 ? 'Household: ' + esc(homeName(m.home)) : 'Your own household'}</p></div></div>
    <div class="mstats"><div class="stat"><b class="num">${s.cooked.length}</b><span>Cooked</span></div><div class="stat"><b class="num">${Object.keys(s.ratings).length}</b><span>Rated</span></div><div class="stat"><b class="num">${mine.length}</b><span>Added</span></div></div>
    <section class="sec"><div class="sec-h"><h2>Favourites</h2></div>${favs.length ? `<div class="grid">${favs.slice(0, 24).map(r => card(r, '', { small: true })).join('')}</div>` : empty('Tap the heart on a recipe to keep it here.', 'chilli')}</section>
    ${mine.length ? `<section class="sec"><div class="sec-h"><h2>Recipes you’ve added</h2></div>${row(mine)}</section>` : ''}
    ${cooked.length ? `<section class="sec"><div class="sec-h"><h2>Recently cooked</h2></div><div class="panel feed">${cooked.map(c => `<a href="#r-${c.s}">${photo(BY[c.s], 'th', 120).replace('class="ph', 'class="th ph')}<span class="tx">${esc(BY[c.s].t)}<time>${ago(c.d)}</time></span></a>`).join('')}</div></section>` : ''}
    <section class="sec">
      ${m.admin ? `<a class="list-btn" href="#people">${I.people}<span>Manage profiles</span>${I.chev}</a>` : ''}
      <button type="button" class="list-btn" data-act="switch">${I.swap}<span>Switch profile</span>${I.chev}</button>
      <button type="button" class="list-btn" data-act="signout">${I.out}<span>Sign out of Tom on this phone</span>${I.chev}</button>
    </section>`;
}
function vPeople() {
  if (!me().admin) return empty('Only Will can manage profiles.', 'garlic');
  const homes = [...new Set(PROFILES.map(p => p.home))];
  return `<h1 class="page-h display">Profiles</h1>
    <p class="note" style="margin:0 0 14px">Everyone uses the same password, then taps their name. People in the same household share a shopping list and a plan.</p>
    ${homes.map(h => `<p class="label" style="margin:16px 4px 8px">${esc(homeName(h))}</p><div class="panel">${PROFILES.filter(p => p.home === h).map(p => `<button type="button" class="prow" style="width:100%;border:0;background:none;text-align:left" data-act="editprofile" data-id="${p.id}">${face(p)}<span class="tx"><b style="font-weight:500">${esc(p.name)}</b>${p.admin ? '<small>Can manage profiles</small>' : ''}</span>${I.chev}</button>`).join('')}</div>`).join('')}
    <button type="button" class="btn red block" style="margin-top:20px;min-height:54px" data-act="editprofile" data-id="">+ Add a profile</button>`;
}
let PE = null;
function profileSheetHtml() {
  const homes = [...new Set(PROFILES.map(p => p.home))];
  const isNew = !PE.id;
  return `<h2>${isNew ? 'New profile' : 'Edit ' + esc(PE.name)}</h2>
    <div style="display:flex;justify-content:center;margin-bottom:14px">${face(PE, 'lg')}</div>
    <label class="field" style="margin-bottom:14px"><span>Name</span><input id="pe_name" value="${esc(PE.name)}" maxlength="24" placeholder="Their name"></label>
    <div class="field" style="margin-bottom:14px"><span>Colour</span><div class="swatches">${COLOURS.map(c => `<button type="button" data-act="pecolour" data-v="${c}" style="background:${c}" aria-pressed="${PE.colour === c}" aria-label="Colour ${c}"></button>`).join('')}</div></div>
    <div class="field" style="margin-bottom:14px"><span>Picture</span><div class="avpick">${ART.map(a => `<button type="button" data-act="peav" data-v="${a}" style="background:${esc(PE.colour)}" aria-pressed="${PE.avatar === a}" aria-label="${a}"><img src="${art(a)}" alt=""></button>`).join('')}</div>
      <label class="btn small" style="margin-top:8px;position:relative;overflow:hidden">${PE.avatar.startsWith('img:') ? 'Change photo' : 'Use a photo instead'}<input type="file" id="pe_photo" accept="image/*" style="position:absolute;inset:0;opacity:0"></label></div>
    <label class="field" style="margin-bottom:18px"><span>Household</span><small>Shares a shopping list and plan with the others in it.</small><select id="pe_home">
      ${isNew ? `<option value="" ${!PE.home ? 'selected' : ''}>Their own household</option>` : ''}
      ${homes.map(h => `<option value="${esc(h)}" ${PE.home === h ? 'selected' : ''}>${esc(homeName(h))}</option>`).join('')}
      ${!isNew ? `<option value="__own">Move to their own household</option>` : ''}
    </select></label>
    <div class="field" style="margin-bottom:18px"><span>Can’t eat</span><small>Recipes with these are hidden for them, and left out when someone cooks with them.</small><div class="chips" style="margin:6px 0 0;padding:0;flex-wrap:wrap">${Object.entries(FREE).map(([k, l]) => `<button type="button" class="chip" data-act="pefree" data-v="${k}" aria-pressed="${(PE.free || []).includes(k)}">${l}</button>`).join('')}</div></div>
    <button type="button" class="btn red block" data-act="pesave">${isNew ? 'Add profile' : 'Save'}</button>
    ${!isNew && PE.id !== ME ? `<button type="button" class="btn block" style="margin-top:8px;color:var(--red-ink)" data-act="pedelete">Delete profile</button>` : ''}`;
}

/* ================================================================ quick picks */
let PICKS = [];
function vPicks() {
  if (!PICKS.length) PICKS = recommend([ME], 10).map(x => x.r.s).concat(D.filter(r => !touched(ME, r.s)).sort(() => Math.random() - .5).slice(0, 10).map(r => r.s)).filter((s, i, a) => a.indexOf(s) === i).slice(0, 15);
  const s = PICKS[0], r = BY[s];
  return `<h1 class="page-h display">Quick picks</h1>
    <p class="note" style="margin:0 0 14px">Would you eat this? Every answer sharpens what Tom suggests.</p>
    ${r ? `<div class="pickstack">
      ${BY[PICKS[1]] ? `<div class="pick under" aria-hidden="true">${photo(BY[PICKS[1]], '', 900)}<div class="cap"><b>${esc(BY[PICKS[1]].t)}</b><span class="note">&nbsp;</span></div></div>` : ''}
      <div class="pick" data-swipe data-s="${s}">${photo(r, '', 900)}<span class="stamp yes">Yes please</span><span class="stamp no">Not for me</span><div class="cap"><b>${esc(r.t)}</b><span class="note">${r.n[1] ? r.n[1] + 'g protein · ' : ''}${r.n[0] ? r.n[0] + ' kcal' : ''}${r.m ? ' · ' + r.m + ' min' : ''}</span></div></div>
    </div>
    <div class="pickbtns"><button type="button" class="btn" data-act="pickno" data-s="${s}">Not for me</button><button type="button" class="btn red" data-act="pickyes" data-s="${s}">Yes please</button></div>
    <p class="note" style="text-align:center;margin-top:12px"><span class="num">${PICKS.length}</span> to go · swipe or tap · <a href="#r-${s}">See the recipe</a></p>` : empty('That’s the lot for now. Your Home page has fresh ideas.', 'carrot', '<a class="btn dark" href="#home">Back home</a>')}`;
}

/* swipe right for yes, left for no; buttons and arrow keys do the same */
function pickDecide(a, s) { const x = my(); if (a === 'pickyes') { x.likes[s] = 1; delete x.skips[s]; } else { x.skips[s] = 1; delete x.likes[s]; } save(); PICKS.shift(); rerender(); }
function flyAway(c, dir, done) {
  if (c.dataset.gone) return; c.dataset.gone = 1;
  if (navigator.vibrate) navigator.vibrate(8);
  const under = document.querySelector('.pick.under');
  c.style.transition = 'transform .3s cubic-bezier(.3,.6,.4,1), opacity .3s';
  c.style.setProperty('--yes', dir > 0 ? 1 : 0); c.style.setProperty('--no', dir < 0 ? 1 : 0);
  c.style.transform = `translateX(${dir * 130}vw) rotate(${dir * 22}deg)`;
  if (under) { under.style.transition = 'transform .3s ease-out'; under.style.transform = 'none'; }
  setTimeout(done, 260);
}
let SW = null;
document.addEventListener('pointerdown', e => {
  const c = e.target.closest('.pick[data-swipe]');
  if (!c || c.dataset.gone || e.button > 0 || e.target.closest('a,button')) return;
  SW = { c, x: e.clientX, y: e.clientY, dx: 0, t: Date.now(), axis: null, id: e.pointerId, under: document.querySelector('.pick.under') };
  c.style.transition = 'none';
});
document.addEventListener('pointermove', e => {
  if (!SW || e.pointerId !== SW.id) return;
  const dx = e.clientX - SW.x, dy = e.clientY - SW.y;
  if (!SW.axis && Math.hypot(dx, dy) > 8) { SW.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (SW.axis === 'x') try { SW.c.setPointerCapture(e.pointerId); } catch (er) { } }
  if (SW.axis === 'y') { SW.c.style.transform = ''; SW = null; return; }
  if (SW.axis !== 'x') return;
  SW.dx = dx;
  const k = Math.min(1, Math.abs(dx) / 110);
  SW.c.style.transform = `translateX(${dx}px) rotate(${dx / 16}deg)`;
  SW.c.style.setProperty('--yes', dx > 0 ? k : 0); SW.c.style.setProperty('--no', dx < 0 ? k : 0);
  if (SW.under) SW.under.style.transform = `translateY(${10 - 10 * k}px) scale(${.95 + .05 * k})`;
});
const endSwipe = e => {
  if (!SW || (e.pointerId !== undefined && e.pointerId !== SW.id)) return;
  const { c, dx, t, under } = SW; SW = null;
  const fast = Math.abs(dx) / Math.max(1, Date.now() - t) > .55 && Math.abs(dx) > 40;
  if (Math.abs(dx) > 100 || fast) { const dir = dx > 0 ? 1 : -1; flyAway(c, dir, () => pickDecide(dir > 0 ? 'pickyes' : 'pickno', c.dataset.s)); return; }
  c.style.transition = 'transform .35s cubic-bezier(.3,1.4,.5,1)'; c.style.transform = ''; c.style.setProperty('--yes', 0); c.style.setProperty('--no', 0);
  if (under) { under.style.transition = 'transform .35s'; under.style.transform = ''; }
};
document.addEventListener('pointerup', endSwipe);
document.addEventListener('pointercancel', endSwipe);
document.addEventListener('keydown', e => {
  if (route() !== 'picks' || e.target.closest('input,textarea,select')) return;
  const c = document.querySelector('.pick[data-swipe]'); if (!c) return;
  if (e.key === 'ArrowRight') flyAway(c, 1, () => pickDecide('pickyes', c.dataset.s));
  if (e.key === 'ArrowLeft') flyAway(c, -1, () => pickDecide('pickno', c.dataset.s));
});

/* ================================================================ router */
const route = () => (location.hash || '#home').slice(1);
let lastRoute = null;
function render() {
  if (!ME) return;
  shell();
  const h = route();
  const top = h.startsWith('r-') ? 'recipe' : h.startsWith('edit-') ? 'add' : h;
  document.querySelectorAll('[data-route]').forEach(a => a.setAttribute('aria-current', a.dataset.route === top || (top === 'recipe' && false) ? 'page' : 'false'));
  const mainEl = document.getElementById('main');
  const views = { home: vHome, explore: vExplore, plan: vPlan, shop: vShop, me: vMe, people: vPeople, picks: vPicks, feed: vFeed };
  let html;
  if (h.startsWith('r-')) html = vRecipe(h.slice(2));
  else if (h.startsWith('edit-')) html = vAdd(h.slice(5));
  else if (h === 'add') html = vAdd();
  else html = (views[h] || vHome)();
  if (!h.startsWith('r-')) document.title = { home: 'Tom', explore: 'Explore · Tom', plan: 'Plan · Tom', shop: 'Shopping list · Tom', me: me().name + ' · Tom', feed: 'Kitchen feed · Tom', people: 'Profiles · Tom', picks: 'Quick picks · Tom', add: 'Add a recipe · Tom' }[top] || 'Tom';
  mainEl.innerHTML = html;
  paintTimerButtons();
  updateBadge();
  updateFeedDot();
}
function rerender() { const y = window.scrollY; render(); window.scrollTo(0, y); }
let navCount = 0;
window.addEventListener('hashchange', () => {
  navCount++;
  closeSheet();
  if (location.hash === '#add' && FORM?.s) FORM = null;
  render();
  if (lastRoute !== route()) window.scrollTo(0, 0);
  lastRoute = route();
  if (route() === 'shop' || route() === 'plan') refreshHome(route());
  if (route() === 'feed' || route() === 'home') api('posts').then(r => { if (r.ok) { const fresh = JSON.stringify(r.j.posts) !== JSON.stringify(POSTS); POSTS = r.j.posts || []; if (fresh && (route() === 'feed' || route() === 'home')) rerender(); else updateFeedDot(); } });
});
async function refreshHome(kind) {
  if (timers[kind]) return;
  const r = await api(kind);
  if (r.ok) { if (kind === 'shop') SHOP = { recipes: r.j.recipes || [], have: r.j.have || {}, extra: r.j.extra || [] }; else PLAN = { items: r.j.items || [] }; if (route() === kind) rerender(); }
}

/* ================================================================ events */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, s = b.dataset.s;
  const stop = () => { e.preventDefault(); e.stopPropagation(); };
  switch (a) {
    case 'reload': location.reload(); return;
    case 'closesheet': closeSheet(); return;
    case 'pick': {
      b.disabled = true;
      const r = await api('profile/select', { method: 'POST', body: { id: b.dataset.id } });
      if (!r.ok) { b.disabled = false; toast(r.j.error || 'Couldn’t open that profile.'); return; }
      ME = r.j.me; if (!location.hash || location.hash === '#') location.hash = '#home'; await loadApp(); return;
    }
    case 'signout': if (window.caches) caches.delete('tom-data'); await api('logout', { method: 'POST' }); location.hash = ''; location.reload(); return;
    case 'switch': await api('profile/leave', { method: 'POST' }); if (window.caches) caches.delete('tom-data'); ME = null; vWho(); return;
    case 'menu': location.hash = '#me'; return;
    case 'back': if (navCount > 0) history.back(); else location.hash = '#home'; return;
    case 'fav': {
      stop(); const f = my().favs; if (f[s]) delete f[s]; else f[s] = 1; save();
      document.querySelectorAll(`[data-act="fav"][data-s="${CSS.escape(s)}"]`).forEach(x => { x.setAttribute('aria-pressed', String(!!f[s])); x.setAttribute('aria-label', f[s] ? 'Remove from favourites' : 'Add to favourites'); });
      toast(f[s] ? 'Saved to your favourites' : 'Taken out of favourites'); return;
    }
    case 'quicklist': {
      stop(); if (onList(s)) { SHOP.recipes = SHOP.recipes.filter(x => x.s !== s); toast('Taken off the shopping list'); } else { addToShop(s, cookCount()); toast('On the shopping list · ' + onList(s) + ' servings'); }
      saveHome('shop'); b.setAttribute('aria-pressed', String(!!onList(s))); return;
    }
    case 'forwho': forWho = b.dataset.ids.split(','); try { localStorage.setItem('tom-forwho-' + ME, JSON.stringify(forWho)); } catch (e) { } RS.s = null; rerender(); return;
    case 'filterfriends': X.f = 'friends'; X.sort = 'new'; return;
    case 'xf': X.f = b.dataset.v; X.shown = 24; rerender(); return;
    case 'xg': X.g = b.dataset.v; X.shown = 24; rerender(); return;
    case 'xfree': {
      const cur = myFree(), k = b.dataset.v, next = cur.includes(k) ? cur.filter(x => x !== k) : cur.concat(k);
      const m = PROFILES.find(p => p.id === ME); if (m) m.free = next; X.shown = 24; rerender();
      const r = await api('profile/free', { method: 'POST', body: { free: next } });
      if (!r.ok) toast('Couldn’t save that just now, it’ll only last this visit.');
      return;
    }
    case 'more': X.shown += 24; rerender(); return;
    case 'sv': RS.sv = Math.max(1, Math.min(24, RS.sv + +b.dataset.d)); rerender(); return;
    case 'got': RS.got[b.dataset.k] = !RS.got[b.dataset.k]; b.classList.toggle('got', !!RS.got[b.dataset.k]); b.setAttribute('aria-checked', String(!!RS.got[b.dataset.k])); return;
    case 'step': RS.done[b.dataset.k] = !RS.done[b.dataset.k]; b.classList.toggle('done', !!RS.done[b.dataset.k]); b.setAttribute('aria-pressed', String(!!RS.done[b.dataset.k])); return;
    case 'wake': wakeWanted = !wakeLock; setWake(wakeWanted); return;
    case 'timer': {
      stop();
      const t = TIMERS.find(x => x.key && x.key === b.dataset.key);
      if (!t) { startTimer(b.dataset); return; }
      timerAct(t.done ? 'stop' : t.end ? 'pause' : 'resume', t.id); return;
    }
    case 'tim': stop(); timerAct(b.dataset.do, b.dataset.id); return;
    case 'addlist': { if (onList(s) && onList(s) === RS.sv) { SHOP.recipes = SHOP.recipes.filter(x => x.s !== s); saveHome('shop'); toast('Taken off the shopping list'); } else { const had = onList(s); addToShop(s, RS.sv); toast(had ? 'List updated to ' + RS.sv + ' servings' : 'Added to the shopping list'); } rerender(); return; }
    case 'cooked': { CK = { s, r: my().ratings[s] || 0, t: '', img: null }; openSheet(cookSheetHtml(), 'How did it turn out'); return; }
    case 'ckstar': { CK.r = CK.r === +b.dataset.v ? 0 : +b.dataset.v; redrawCook(); return; }
    case 'cklog': { logCooked(CK.s, CK.r); closeSheet(); toast('Nice. Logged as cooked today.'); CK = null; rerender(); return; }
    case 'ckpost': {
      CK.t = document.getElementById('cktext').value.trim();
      if (!CK.img && !CK.t && !CK.r) { toast('Add a photo, some stars or a few words.'); return; }
      CK.busy = true; redrawCook();
      const res = await api('posts', { method: 'POST', body: { s: CK.s, r: CK.r, t: CK.t, img: CK.img || undefined } });
      if (!res.ok) { CK.busy = false; redrawCook(); toast(res.j.error || 'Couldn’t post that just now.'); return; }
      logCooked(CK.s, CK.r);
      POSTS.unshift(res.j.post); if (RPOSTS[CK.s]) RPOSTS[CK.s].unshift(res.j.post);
      closeSheet(); CK = null; toast('Posted. Everyone can see how it turned out.'); rerender(); return;
    }
    case 'gofeed': return;
    case 'plike': {
      const id = b.dataset.id;
      eachCopy(id, p => { p.likes = p.likes || {}; if (p.likes[ME]) delete p.likes[ME]; else p.likes[ME] = 1; });
      redrawPost(id);
      const res = await api(`posts/${id}/like`, { method: 'POST' });
      if (res.ok) eachCopy(id, p => { p.likes = res.j.likes; });
      return;
    }
    case 'pmore': POPEN[b.dataset.id] = 1; redrawPost(b.dataset.id); return;
    case 'pcdel': {
      const id = b.dataset.id, cid = b.dataset.cid;
      const res = await api(`posts/${id}/comments/${cid}`, { method: 'DELETE' });
      if (res.ok) { eachCopy(id, p => { p.c = (p.c || []).filter(c => c.id !== cid); }); redrawPost(id); } else toast(res.j.error || 'Couldn’t delete that.');
      return;
    }
    case 'pdel': {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.classList.add('sure'); b.innerHTML = 'Delete?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.classList.remove('sure'); redrawPost(b.dataset.id); } }, 3000); return; }
      const id = b.dataset.id, res = await api(`posts/${id}`, { method: 'DELETE' });
      if (!res.ok) { toast(res.j.error || 'Couldn’t delete that.'); return; }
      POSTS = POSTS.filter(p => p.id !== id); for (const k in RPOSTS) RPOSTS[k] = RPOSTS[k].filter(p => p.id !== id);
      document.querySelectorAll(`#post-${id}`).forEach(el => el.remove()); toast('Post deleted.'); return;
    }
    case 'rate': { const v = +b.dataset.v; if (my().ratings[s] === v) delete my().ratings[s]; else my().ratings[s] = v; save(); rerender(); return; }
    case 'savereview': { const t = document.getElementById('review').value.trim(); if (!t) { toast('Write something first.'); return; } my().reviews[s] = t; save(); toast('Review posted'); rerender(); return; }
    case 'delreview': delete my().reviews[s]; save(); rerender(); return;
    case 'delcomment': { const r = await api('comments', { method: 'DELETE', body: { s, id: b.dataset.id } }); if (r.ok) { COMMENTS[s] = (COMMENTS[s] || []).filter(c => c.id !== b.dataset.id); document.getElementById('comments').innerHTML = commentsHtml(s); } else toast(r.j.error || 'Couldn’t delete that.'); return; }
    case 'delrecipe': {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Delete'; } }, 3000); return; }
      const r = await api('myrecipes/' + s, { method: 'DELETE' }); if (!r.ok) { toast(r.j.error || 'Couldn’t delete it.'); return; }
      USER = USER.filter(x => x.s !== s); rebuildRecipes(); toast('Recipe deleted'); location.hash = '#home'; return;
    }
    case 'plansheet': planSheet(s); return;
    case 'psday': PS_STATE.d = b.dataset.d; document.querySelector('.sheet').innerHTML = '<div class="grab"></div>' + planSheetHtml(); return;
    case 'pssv': PS_STATE.sv = Math.max(1, Math.min(24, PS_STATE.sv + +b.dataset.d)); document.querySelector('.sheet').innerHTML = '<div class="grab"></div>' + planSheetHtml(); return;
    case 'psadd': {
      const withList = document.getElementById('pslist')?.checked;
      PLAN.items.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), s: PS_STATE.s, d: PS_STATE.d, sv: PS_STATE.sv, by: ME }); saveHome('plan');
      if (withList) { const e2 = SHOP.recipes.find(x => x.s === PS_STATE.s); if (e2) e2.sv = Math.max(e2.sv, PS_STATE.sv); else SHOP.recipes.push({ s: PS_STATE.s, sv: PS_STATE.sv }); saveHome('shop'); }
      closeSheet(); toast('Added to ' + dayName(PS_STATE.d) + (withList ? ' and the list' : '')); rerender(); return;
    }
    case 'wk': weekOff += +b.dataset.d; rerender(); return;
    case 'unplan': PLAN.items = PLAN.items.filter(x => x.id !== b.dataset.id); saveHome('plan'); rerender(); return;
    case 'pickfor': PICK_FOR = b.dataset.d; PICK_Q = ''; openSheet(pickSheetHtml(), 'Choose a recipe'); return;
    case 'pickrecipe': { const r = BY[s]; PLAN.items.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), s, d: PICK_FOR, sv: r.sv || 2, by: ME }); saveHome('plan'); closeSheet(); rerender(); toast('Added to ' + dayName(PICK_FOR)); return; }
    case 'weektolist': {
      const its = PLAN.items.filter(x => x.d >= b.dataset.from && x.d <= b.dataset.to); const sum = {};
      its.forEach(x => sum[x.s] = (sum[x.s] || 0) + x.sv);
      Object.entries(sum).forEach(([k, sv]) => { const e2 = SHOP.recipes.find(x => x.s === k); if (e2) e2.sv = Math.max(e2.sv, Math.min(24, sv)); else SHOP.recipes.push({ s: k, sv: Math.min(24, sv) }); });
      saveHome('shop'); toast(Object.keys(sum).length + ' recipe' + (Object.keys(sum).length > 1 ? 's' : '') + ' added to the shopping list'); location.hash = '#shop'; return;
    }
    case 'have': { const k = b.dataset.k; if (b.checked) SHOP.have[k] = 1; else delete SHOP.have[k]; saveHome('shop'); rerender(); return; }
    case 'extradone': { const x = SHOP.extra.find(x => x.id === b.dataset.id); if (x) { if (b.checked) x.done = 1; else delete x.done; } saveHome('shop'); rerender(); return; }
    case 'extradel': stop(); SHOP.extra = SHOP.extra.filter(x => x.id !== b.dataset.id); saveHome('shop'); rerender(); return;
    case 'shopsv': { const en = SHOP.recipes.find(x => x.s === s); if (en) en.sv = Math.max(1, Math.min(24, en.sv + +b.dataset.d)); saveHome('shop'); rerender(); return; }
    case 'shopremove': SHOP.recipes = SHOP.recipes.filter(x => x.s !== s); saveHome('shop'); rerender(); return;
    case 'shopclear': { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to clear it all'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Start a new list'; } }, 3000); return; } SHOP = { recipes: [], have: {}, extra: [] }; saveHome('shop'); rerender(); toast('New list started'); return; }
    case 'shopshare': { const txt = shopText(); if (navigator.share) navigator.share({ title: 'Shopping list', text: txt }).catch(() => { }); else navigator.clipboard?.writeText(txt).then(() => toast('List copied')); return; }
    case 'way': readForm(); WAY = b.dataset.v; rerender(); return;
    case 'snapdel': { const [p] = SNAPS.splice(+b.dataset.k, 1); if (p) URL.revokeObjectURL(p.url); rerender(); return; }
    case 'meal': { readForm(); const v = b.dataset.v; FORM.ml = FORM.ml.includes(v) ? FORM.ml.filter(x => x !== v) : [...FORM.ml, v]; b.setAttribute('aria-pressed', String(FORM.ml.includes(v))); return; }
    case 'import': {
      const url = document.getElementById('impurl')?.value.trim(), text = document.getElementById('imptext')?.value.trim();
      if (WAY === 'photo' && !SNAPS.length) { toast('Add a photo of the recipe first.'); return; }
      if (WAY !== 'photo' && !url && !text) { toast(WAY === 'link' ? 'Paste a web address first.' : 'Paste the recipe first.'); return; }
      IMPORTING = true; rerender();
      let body;
      if (WAY === 'photo') {
        const b64 = blob => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
        body = { images: await Promise.all(SNAPS.map(async p => ({ type: 'image/jpeg', data: await b64(p.blob) }))) };
      } else body = url ? { url } : { text };
      const r = await api('import', { method: 'POST', body });
      IMPORTING = false;
      if (!r.ok) { toast(r.j.error || 'Couldn’t read that one.'); rerender(); return; }
      const x = r.j.recipe;
      FORM = { ...blankForm(), t: x.t, about: x.about || '', sv: x.sv, m: x.m || '', p: x.p, ml: x.ml || [], itext: x.i.map(i => (i[0] ? i[0] + ' ' : '') + i[1] + (i[2] ? ' (to serve)' : '')).join('\n'), ktext: x.k.join('\n\n'), n: x.n, est: 1, img: x.img || '', src: x.src || url || '' };
      if (WAY === 'photo') { SNAPS.forEach(p => URL.revokeObjectURL(p.url)); SNAPS = []; }
      FORM_NOTE = 'Brought in and tidied up. Have a look over it, then add it to Tom.'; WAY = 'write'; rerender(); window.scrollTo(0, 0); return;
    }
    case 'estimate': {
      readForm(); const rec = formRecipe();
      if (!rec.i.length) { toast('Add the ingredients first.'); return; }
      ESTIMATING = true; rerender();
      const r = await api('estimate', { method: 'POST', body: { t: rec.t || 'Recipe', sv: rec.sv, i: rec.i } });
      ESTIMATING = false;
      if (r.ok) { FORM.n = r.j.n; FORM.est = 1; FORM_NOTE = r.j.note || ''; } else toast(r.j.error || 'Couldn’t estimate it just now.');
      rerender(); return;
    }
    case 'editprofile': {
      const p = b.dataset.id ? P(b.dataset.id) : { id: '', name: '', colour: COLOURS[PROFILES.length % COLOURS.length], avatar: ART[PROFILES.length % ART.length], home: '' };
      PE = { ...p }; openSheet(profileSheetHtml(), 'Profile'); return;
    }
    case 'pecolour': PE.name = document.getElementById('pe_name').value; PE.home = document.getElementById('pe_home').value; PE.colour = b.dataset.v; document.querySelector('.sheet').innerHTML = '<div class="grab"></div>' + profileSheetHtml(); return;
    case 'pefree': { const k = b.dataset.v; PE.free = (PE.free || []).includes(k) ? PE.free.filter(x => x !== k) : (PE.free || []).concat(k); b.setAttribute('aria-pressed', String(PE.free.includes(k))); return; }
    case 'peav': PE.name = document.getElementById('pe_name').value; PE.home = document.getElementById('pe_home').value; PE.avatar = b.dataset.v; document.querySelector('.sheet').innerHTML = '<div class="grab"></div>' + profileSheetHtml(); return;
    case 'pesave': {
      const name = document.getElementById('pe_name').value.trim(); if (!name) { toast('Give them a name.'); return; }
      let home = document.getElementById('pe_home').value; if (home === '__own') home = 'h-' + Math.random().toString(36).slice(2, 8);
      const body = { name, colour: PE.colour, avatar: PE.avatar, home, free: PE.free || [] };
      b.disabled = true;
      const r = PE.id ? await api('profiles/' + PE.id, { method: 'PUT', body }) : await api('profiles', { method: 'POST', body });
      b.disabled = false;
      if (!r.ok) { toast(r.j.error || 'Couldn’t save that profile.'); return; }
      const pr = await api('profiles'); if (pr.ok) PROFILES = pr.j.profiles;
      closeSheet(); toast(PE.id ? 'Profile saved' : name + ' can now pick their name when they open Tom'); shellReset(); render(); return;
    }
    case 'pedelete': {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete ' + PE.name; return; }
      const r = await api('profiles/' + PE.id, { method: 'DELETE' }); if (!r.ok) { toast(r.j.error || 'Couldn’t delete that.'); return; }
      PROFILES = PROFILES.filter(p => p.id !== PE.id); closeSheet(); render(); return;
    }
    case 'pickyes': case 'pickno': { const c = document.querySelector('.pick[data-swipe]'); if (c) flyAway(c, a === 'pickyes' ? 1 : -1, () => pickDecide(a, s)); else pickDecide(a, s); return; }
  }
});
function shellReset() { const m = document.getElementById('main'); if (m) $app.innerHTML = ''; }

document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.ing[data-act]')) { e.preventDefault(); e.target.click(); } });

document.addEventListener('input', e => {
  if (e.target.id === 'q') { X.q = e.target.value; X.shown = 24; clearTimeout(qT); qT = setTimeout(() => { const pos = e.target.selectionStart; rerender(); const q = document.getElementById('q'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) { } }, 220); }
  if (e.target.id === 'pickq') { PICK_Q = e.target.value; const list = document.getElementById('picklist'); const tmp = document.createElement('div'); tmp.innerHTML = pickSheetHtml(); list.innerHTML = tmp.querySelector('#picklist').innerHTML; }
  if (e.target.id === 'note') { const s = RS.s; const v = e.target.value; if (v.trim()) my().notes[s] = v; else delete my().notes[s]; save(); }
});
let qT;
document.addEventListener('change', async e => {
  if (e.target.id === 'xsort') { X.sort = e.target.value; rerender(); }
  if (e.target.id === 'ckphoto' && e.target.files[0] && CK) {
    CK.up = true; redrawCook();
    const blob = await shrinkImage(e.target.files[0], 1600);
    const r = await api('img', { method: 'POST', raw: blob, type: 'image/jpeg' });
    CK.up = false;
    if (r.ok) CK.img = r.j.key; else toast(r.j.error || 'Couldn’t upload that photo.');
    redrawCook();
  }
  if (e.target.id === 'snapin' && e.target.files.length) {
    for (const f of [...e.target.files].slice(0, 4 - SNAPS.length)) {
      const blob = await shrinkImage(f, 1600);
      if (blob) SNAPS.push({ blob, url: URL.createObjectURL(blob) });
    }
    rerender();
  }
  if (e.target.id === 'rphoto' && e.target.files[0]) {
    readForm(); toast('Uploading your photo…');
    const blob = await shrinkImage(e.target.files[0]);
    const r = await api('img', { method: 'POST', raw: blob, type: 'image/jpeg' });
    if (r.ok) { FORM.img = r.j.key; rerender(); } else toast(r.j.error || 'Couldn’t upload that photo.');
  }
  if (e.target.id === 'pe_photo' && e.target.files[0]) {
    PE.name = document.getElementById('pe_name').value; PE.home = document.getElementById('pe_home').value;
    const blob = await shrinkImage(e.target.files[0], 600);
    const r = await api('img', { method: 'POST', raw: blob, type: 'image/jpeg' });
    if (r.ok) { PE.avatar = 'img:' + r.j.key; document.querySelector('.sheet').innerHTML = '<div class="grab"></div>' + profileSheetHtml(); } else toast(r.j.error || 'Couldn’t upload that photo.');
  }
});
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.classList.contains('pcform')) {
    e.preventDefault();
    const id = f.dataset.id, inp = f.querySelector('input'), t = inp.value.trim();
    if (!t) return;
    inp.disabled = true;
    const res = await api(`posts/${id}/comments`, { method: 'POST', body: { t } });
    if (!res.ok) { inp.disabled = false; toast(res.j.error || 'Couldn’t post that.'); return; }
    eachCopy(id, p => { p.c = [...(p.c || []), res.j.comment]; });
    POPEN[id] = 1; redrawPost(id);
    return;
  }
  if (f.id === 'gateform') {
    e.preventDefault();
    const btn = f.querySelector('button'); btn.disabled = true;
    const r = await api('login', { method: 'POST', body: { password: document.getElementById('pw').value } });
    btn.disabled = false;
    if (!r.ok) { gateErr = r.offline ? 'You’re offline. Try again when you have signal.' : (r.j.error || 'That password isn’t right.'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); document.querySelector('.gate .err').textContent = gateErr; return; }
    gateErr = ''; const pr = await api('profiles'); PROFILES = pr.j.profiles || []; vWho(); return;
  }
  if (f.id === 'addextra') { e.preventDefault(); const inp = document.getElementById('extra'); const t = inp.value.trim(); if (!t) return; SHOP.extra.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t }); saveHome('shop'); rerender(); document.getElementById('extra')?.focus(); return; }
  if (f.id === 'commentform') {
    e.preventDefault(); const s = f.dataset.s; const ta = document.getElementById('ctext'); const t = ta.value.trim(); if (!t) return;
    const btn = f.querySelector('button'); btn.disabled = true;
    const r = await api('comments', { method: 'POST', body: { s, t } });
    btn.disabled = false;
    if (!r.ok) { toast(r.j.error || 'Couldn’t post that.'); return; }
    (COMMENTS[s] = COMMENTS[s] || []).push(r.j.comment); document.getElementById('comments').innerHTML = commentsHtml(s); return;
  }
  if (f.id === 'recipeform') {
    e.preventDefault(); readForm();
    const rec = formRecipe();
    if (!rec.t) { toast('Give it a name.'); return; }
    if (!rec.i.length) { toast('Add at least one ingredient.'); return; }
    const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
    if (!rec.n[0] && !rec.n[1]) {
      btn.innerHTML = '<span class="spin"></span> Working out the nutrition…';
      const est = await api('estimate', { method: 'POST', body: { t: rec.t, sv: rec.sv, i: rec.i } });
      if (est.ok) { rec.n = est.j.n; rec.est = 1; }
    }
    btn.innerHTML = '<span class="spin"></span> Saving…';
    const r = FORM.s ? await api('myrecipes/' + FORM.s, { method: 'PUT', body: rec }) : await api('myrecipes', { method: 'POST', body: rec });
    btn.disabled = false;
    if (!r.ok) { toast(r.j.error || 'Couldn’t save it.'); rerender(); return; }
    USER = [r.j.recipe, ...USER.filter(x => x.s !== r.j.recipe.s)]; rebuildRecipes();
    FORM = null; FORM_NOTE = ''; WAY = 'write';
    toast(r.j.recipe.est ? 'Added. Nutrition is estimated.' : 'Saved');
    location.hash = '#r-' + r.j.recipe.s;
  }
});

/* ================================================================ boot */
async function loadApp() {
  const [st, rec, mine, shop, plan, act, posts] = await Promise.all([api('state'), api('recipes'), api('myrecipes'), api('shop'), api('plan'), api('activity'), api('posts')]);
  if (st.status === 401) { vGate(); return; }
  if (st.status === 403) { ME = null; vWho(); return; }
  if (!st.ok || !rec.ok) { if (st.offline || rec.offline) vOffline(); else { toast('Tom couldn’t load. Try again.'); vOffline(); } return; }
  STATE = st.j.people || {}; ME = st.j.me;
  for (const k in STATE) STATE[k] = { ...blankPerson(), ...STATE[k] };
  BASE = rec.j; USER = mine.ok ? mine.j.recipes : [];
  rebuildRecipes();
  if (shop.ok) SHOP = { recipes: shop.j.recipes || [], have: shop.j.have || {}, extra: shop.j.extra || [] };
  if (plan.ok) PLAN = { items: plan.j.items || [] };
  if (act.ok) ACTIVITY = act.j.activity || [];
  if (posts.ok) POSTS = posts.j.posts || [];
  $app.innerHTML = '';
  render();
  drawTimers();
}
async function boot() {
  document.getElementById('offline').hidden = navigator.onLine;
  const r = await api('profiles');
  if (r.offline) { vOffline(); return; }
  if (r.status === 401) { vGate(); return; }
  PROFILES = r.j.profiles || []; ME = r.j.me;
  if (!ME) { vWho(); return; }
  await loadApp();
}
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('/sw.js').then(reg => {
    // installed apps often resume rather than reload, so check for a new version whenever Tom comes back into view
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => { }); });
  }).catch(() => { });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true; location.reload();
  });
}

// Installed app only: stop pinch and double-tap zoom so the layout can't get knocked askew.
// In a normal browser tab zoom stays available.
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if (standalone) {
  document.documentElement.classList.add('standalone');
  document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover');
  const stop = e => e.preventDefault();
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, stop, { passive: false }));
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  let lastTap = 0;
  document.addEventListener('touchend', e => {
    const now = Date.now();
    if (now - lastTap < 300 && !e.target.closest('input,textarea,select,button,a,[data-act]')) e.preventDefault();
    lastTap = now;
  }, { passive: false });
}
boot();
