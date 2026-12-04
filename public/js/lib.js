/* Tom: pure helpers with no page state. Quantities and scaling, shopping-list maths,
   ingredient-line parsing for recipes people type in, and the recommendation maths. */

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

/* ---------------------------------------------------------------- quantities */
const FR = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3 };
export function parseQty(q) {
  q = String(q || '').trim().toLowerCase().replace(/[½¼¾⅓⅔]/g, m => ' ' + FR[m]).replace(/\s+/g, ' ').trim();
  if (!q) return null;
  let m = q.match(/^(\d+(?:\.\d+)?|\.\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(g|kg|ml|l)\b\s*(.*)$/);
  if (m) return { n: +m[1], unit: (m[2] + m[3] + (m[4] ? ' ' + m[4].replace(/s$/, '') : '')).trim() };
  m = q.match(/^(\d+(?:\.\d+)?|\.\d+)(?:\s+(\d?\.\d+))?(?:\s*\/\s*(\d+))?\s*(.*)$/);
  if (!m) return { n: null, unit: q };
  let n = +m[1] + (m[2] ? +m[2] : 0);
  if (m[3]) n = +m[1] / +m[3];
  let u = m[4].trim();
  if (/^kg\b/.test(u)) { n *= 1000; u = 'g'; }
  else if (/^g\b|^grams?\b/.test(u)) u = 'g';
  else if (/^l\b|^litres?\b|^liters?\b/.test(u)) { n *= 1000; u = 'ml'; }
  else if (/^ml\b/.test(u)) u = 'ml';
  else if (/^tbsp\b|^tablespoons?\b|^tbs\b/.test(u)) { n *= 3; u = 'tsp'; }
  else if (/^tsp\b|^teaspoons?\b/.test(u)) u = 'tsp';
  else u = u.replace(/s$/, '');
  return { n, unit: u };
}
export const nice = v => {
  const w = Math.floor(v + 1e-9), f = v - w;
  const fr = f > .8 ? 1 : f > .6 ? .75 : f > .4 ? .5 : f > .15 ? .25 : 0;
  const ww = w + (fr === 1 ? 1 : 0), ff = fr === 1 ? 0 : fr;
  return ((ww || !ff ? ww : '') + (ff === .5 ? '½' : ff === .25 ? '¼' : ff === .75 ? '¾' : '')) || '0';
};
const roundG = v => v < 10 ? Math.round(v) : v < 100 ? Math.round(v / 5) * 5 : v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50;
export function fmtAmt(n, unit, shopping) {
  if (n == null) return unit || '';
  if (unit === 'g') return n >= 1000 ? (Math.round(n / 100) / 10) + 'kg' : roundG(n) + 'g';
  if (unit === 'ml') return n >= 1000 ? (Math.round(n / 100) / 10) + ' litres' : roundG(n) + 'ml';
  if (unit === 'tsp') return n >= 3 ? nice(n / 3) + ' tbsp' : nice(n) + ' tsp';
  const c = shopping ? Math.ceil(n - 0.01) : n;
  const num = shopping ? String(c) : nice(n);
  if (!unit) return num;
  if (/^\d/.test(unit)) return num + ' × ' + unit;
  return num + ' ' + unit + (c > 1 && !/s$|sh$|ch$/.test(unit) ? (/[^aeiou]y$/.test(unit) ? '' : 's') : '');
}
export function scaledQty(q, f) {
  const p = parseQty(q);
  if (!p) return '';
  if (p.n == null || Math.abs(f - 1) < 1e-6) return q;
  return fmtAmt(p.n * f, p.unit, false);
}

/* ---------------------------------------------------------------- shopping list */
export const STAPLES = /^(salt|sea salt|flaky sea salt|fine sea salt|fine salt|coarse sea salt|black pepper|ground black pepper|pepper|whole black peppercorns|water|cold water|boiling water|warm water|hot water|ice|ice cube|olive oil|extra virgin olive oil|vegetable oil|neutral oil|sunflower oil|rapeseed oil|oil|olive oil spray|vegetable oil spray|low-calorie oil spray|cooking spray|spray oil)$/;
export function itemKey(name) {
  let k = String(name).toLowerCase().replace(/⁣/g, '').replace(/\(.*?\)/g, '').replace(/,.*$/, '').replace(/\b\d+% fat\b/g, '')
    .replace(/\b(fresh|large|small|medium|free-range|ripe|good-quality|good quality|unwaxed|organic)\b/g, '').replace(/\s+/g, ' ').trim();
  k = k.replace(/^garlic cloves?$|^cloves? garlic$|^garlic$/, 'garlic').replace(/^eggs?$/, 'egg');
  if (!/ss$|us$|is$/.test(k)) k = k.replace(/ies$/, 'y').replace(/(tomato|potato|mango)es$/, '$1').replace(/([^s])s$/, '$1');
  return k.replace(/[^a-z0-9 '&|.\-]/g, '').slice(0, 120);
}
const AISLES = [
  ['frozen', 'Frozen', /frozen|ice cream/],
  ['tins', 'Tins & jars', /tinned|canned|\bjar(red)?\b|chickpea|butter bean|cannellini|black bean|kidney bean|borlotti|haricot|white bean|refried|chopped tomato|passata|coconut milk|coconut cream|\bstock\b|broth|olive(?! oil)|caper|pickle|cornichon|gherkin|roasted red pepper|artichoke|sun-dried|tuna(?! steak)|anchov|pesto|tomato pur|sweetcorn|baked beans|cooked .*lentil|lentil.*pouch|puy lentil|tamarind|chipotle|harissa|curry paste|kimchi|sauerkraut|pickled/],
  ['spice', 'Spices & seasoning', /ground |powder|paprika|cumin|turmeric|masala|chilli flake|red pepper flake|seeds?$|nigella|cinnamon|cardamom|\bcloves?$|nutmeg|allspice|za.?atar|sumac|five[- ]spice|seasoning|stock cube|stock pot|bouillon|\bmsg\b|bay lea|dried (oregano|mint|thyme|basil|herb)|mixed herb|peppercorn|star anise|saffron|ras el hanout|baharat|7-spice|cajun|togarashi|pul biber|aleppo|urfa|gochugaru|garlic granule|onion granule|vanilla/],
  ['sauce', 'Sauces, oils & condiments', /sauce|\bsoy\b|tamari|miso|gochujang|vinegar|mustard|mayo|ketchup|honey|maple|syrup|agave|tahini|peanut butter|almond butter|cashew butter|sriracha|chutney|sesame oil|chilli oil|chilli crisp|crispy chilli|molasses|mirin|sake|wine|\bjam\b|relish|sugar|kecap|teriyaki|hoisin|ponzu|sambal|nduja|worcestershire|\boil\b|ghee|dashi|marmite|yeast/],
  ['nuts', 'Nuts, seeds & dried fruit', /\bnut|almond|cashew|walnut|pistachio|hazelnut|pecan|macadamia|peanut|sesame|pumpkin seed|sunflower seed|chia|flax|linseed|hemp|poppy|raisin|sultana|\bdates?\b|apricot|cranberr|coconut flake|desiccated|granola|crispy (fried )?onion|crispy shallot|fried shallot|tortilla chip|prawn cracker|crisps|nori|seaweed/],
  ['meat', 'Meat & fish', /chicken|beef|pork|lamb|turkey|\bduck|steak|mince|sausage|bacon|chorizo|\bham\b|prosciutto|serrano|jam(o|ó)n|pancetta|mortadella|salmon|\bcod\b|haddock|hake|sea ?bass|bream|monkfish|halibut|tuna steak|prawn|shrimp|mussel|mackerel|trout|fish/],
  ['dairy', 'Dairy, eggs & chilled', /\begg|milk|yoghurt|yogurt|skyr|kefir|cheese|feta|parmesan|pecorino|halloumi|paneer|\bbutter\b(?! bean)|cream|crème|creme|ricotta|mozzarella|burrata|cheddar|manchego|labneh|mascarpone|tofu|tempeh|hummus|tzatziki|gnocchi|fresh pasta|queso/],
  ['bakery', 'Bread & wraps', /bread|sourdough|tortilla|\bwraps?\b|pitta|pita|flatbread|naan|bagel|\bbuns?\b|brioche|ciabatta|baguette|\broti\b|paratha|croissant|crumpet|wonton|filo|pastry|rice paper|pancake/],
  ['grains', 'Rice, pasta & grains', /\brice\b|noodle|udon|soba|ramen|vermicelli|spaghetti|linguine|penne|rigatoni|orecchiette|fusilli|macaroni|orzo|pasta|ditalini|fregola|conchigli|farfalle|spirali|couscous|quinoa|bulgur|freekeh|barley|spelt|buckwheat|\boats?\b|polenta|lentil|split pea|dal\b/],
  ['baking', 'Baking', /flour|cornflour|cornstarch|baking|bicarb|protein powder|cocoa|chocolate|breadcrumb|panko|cornflake|biscuit|biscoff|espresso|coffee/],
  ['veg', 'Fruit, veg & herbs', /./]
];
export const AISLE_ORDER = ['veg', 'meat', 'dairy', 'bakery', 'grains', 'tins', 'sauce', 'spice', 'nuts', 'baking', 'frozen'];
export const AISLE_LABEL = Object.fromEntries(AISLES.map(([id, l]) => [id, l]));
export const aisleOf = (key, q) => {
  if (/\b(can|tin|jar)s?\b/.test(String(q).toLowerCase()) && !/frozen/.test(key)) return 'tins';
  for (const [id, , re] of AISLES) if (re.test(key)) return id;
  return 'veg';
};
export function buildList(shop, BY) {
  const items = {};
  shop.recipes.forEach(({ s, sv }) => {
    const r = BY[s]; if (!r) return;
    const f = sv / (r.sv || sv);
    r.i.forEach(x => {
      const key = itemKey(x[1]); if (!key) return;
      const it = items[key] || (items[key] = { key, name: String(x[1]).replace(/⁣/g, '').replace(/\s*\(.*?\)/g, ''), amounts: {}, from: new Set(), aisle: aisleOf(key, x[0]), staple: STAPLES.test(key) });
      it.from.add(r.t);
      const p = parseQty(x[0]);
      if (!p || p.n == null) return;
      it.amounts[p.unit] = (it.amounts[p.unit] || 0) + p.n * f;
    });
  });
  return Object.values(items);
}
export const amtText = it => Object.entries(it.amounts).map(([u, n]) => fmtAmt(n, u, true)).join(' + ');

/* ---------------------------------------------------------------- typed-in recipes */
// "400g chicken thighs" -> ["400g", "chicken thighs"]; "2 tbsp olive oil" -> ["2 tbsp", "olive oil"]
const UNITS = 'g|kg|ml|l|litres?|tsp|tbsp|teaspoons?|tablespoons?|cups?|cloves?|tins?|cans?|jars?|packs?|bunch(?:es)?|handfuls?|pinch(?:es)?|sprigs?|slices?|sticks?|heads?|knobs?|fillets?|rashers?|bags?|pieces?|oz|lb';
export function parseIngredientLine(line) {
  let s = String(line).trim().replace(/^[-•*·]\s*/, '');
  if (!s) return null;
  let serve = false;
  if (/\((to serve|optional, to serve|for serving)\)$|,\s*to serve$/i.test(s)) { serve = true; s = s.replace(/\s*\((to serve|optional, to serve|for serving)\)$|,\s*to serve$/i, ''); }
  const m = s.match(new RegExp(`^((?:\\d+(?:[.,]\\d+)?|[½¼¾⅓⅔]|\\d+\\s*[½¼¾]|\\d+\\/\\d+)(?:\\s*x\\s*\\d+(?:\\.\\d+)?\\s*(?:g|kg|ml|l))?\\s*(?:${UNITS})?\\.?)\\s+(?:of\\s+)?(.+)$`, 'i'));
  const out = m ? [m[1].replace(',', '.').trim(), m[2].trim()] : ['', s];
  out[1] = out[1].replace(/^./, c => c.toUpperCase());
  if (serve) out.push(1);
  return out;
}
export function parseMethod(text) {
  const t = String(text || '').trim();
  if (!t) return [];
  let parts = t.split(/\n\s*\n/).map(x => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
  if (parts.length <= 1) parts = t.split(/\n/).map(x => x.trim()).filter(Boolean);
  return parts.map(x => x.replace(/^(step\s*)?\d+[.):]\s*/i, '').trim()).filter(Boolean);
}

/* ---------------------------------------------------------------- recommendations */
const STAPLE_ING = new Set(['salt', 'sea salt', 'black pepper', 'pepper', 'olive oil', 'vegetable oil', 'oil', 'water', 'garlic', 'garlic clove', 'onion', 'sugar', 'lemon', 'lime', 'cooking spray', 'vegetable oil spray', 'flaky sea salt', 'extra virgin olive oil', 'neutral oil', 'rapeseed oil', 'sunflower oil', 'spray oil', 'ice']);
const normIng = s => String(s).toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(fresh|skin-on|skinless|boneless|dried|tinned|canned|ground|cooked|drained|large|small|medium|free-range|ripe|raw)\b/g, '').replace(/[,]/g, ' ').replace(/\s+/g, ' ').trim().replace(/(es|s)$/, '');
export function buildVectors(D) {
  const N = D.length;
  const toks = D.map(r => {
    const t = {};
    t['p:' + r.p] = 3;
    (r.ty || []).forEach(x => t['t:' + x.toLowerCase()] = 2);
    (r.i || []).forEach(x => { if (x[2]) return; const k = normIng(x[1]); if (!k || STAPLE_ING.has(k) || STAPLE_ING.has(k + 's')) return; t['i:' + k] = 1; });
    return t;
  });
  const df = {}; toks.forEach(t => Object.keys(t).forEach(k => df[k] = (df[k] || 0) + 1));
  const VEC = toks.map(t => { const v = {}; let n = 0; for (const k in t) { const w = t[k] * Math.log(1 + N / df[k]); v[k] = w; n += w * w; } n = Math.sqrt(n) || 1; for (const k in v) v[k] /= n; return v; });
  const dens = r => r.n[1] / Math.max(r.n[0], 1);
  const pct = vals => { const o = vals.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const out = new Array(vals.length); o.forEach(([, i], k) => out[i] = vals.length > 1 ? k / (vals.length - 1) : .5); return out; };
  const PD = pct(D.map(dens)), PP = pct(D.map(r => r.n[1]));
  const PS = D.map((r, i) => r.n[1] ? 0.6 * PD[i] + 0.4 * PP[i] : 0.3);
  return { VEC, PS };
}
export const dot = (a, b) => { let s = 0; const [x, y] = Object.keys(a).length < Object.keys(b).length ? [a, b] : [b, a]; for (const k in x) if (k in y) s += x[k] * y[k]; return s; };
export const daysAgo = d => (Date.now() - new Date(d).getTime()) / 864e5;

/* ---------------------------------------------------------------- photos */
export async function shrinkImage(file, max = 1400) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/jpeg', 0.82));
  } finally { URL.revokeObjectURL(url); }
}

/* ---------------------------------------------------------------- dates */
export const isoDay = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfWeek = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); };
export const dayName = (d, long) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric' });

/* ---------------------------------------------------------------- free from
   Works out from ingredient names whether a recipe contains gluten, dairy, egg, soy or nuts.
   "has" means the ingredient itself contains it; "check" means it often does (stock cubes, sauces,
   chocolate) so the label needs checking. It reads names only, so it's a guide, not a guarantee. */
export const FREE = { gluten: 'Gluten', dairy: 'Dairy', egg: 'Egg', soy: 'Soy', nuts: 'Nuts' };
const R = s => new RegExp(s, 'i');
const RULES = {
  gluten: {
    not: R('gluten[- ]free|\\bgf\\b|chickpea flour|gram flour|corn ?flour|cornstarch|rice flour|buckwheat|rice noodle|rice vermicelli|rice paper|mung bean|corn tortilla|cauliflower rice|potato (flour|starch)|everything bagel seasoning'),
    has: R('flour|bread|breadcrumb|panko|baguette|ciabatta|focaccia|sourdough|brioche|bagel|croissant|\\bnaan|pitta|flatbread|\\broti\\b|paratha|\\bwraps?\\b|tortilla(?! chips)|pasta|spaghetti|linguine|penne|fusilli|farfalle|rigatoni|orzo|macaroni|conchigli|ditalini|orecchiette|paccheri|pastina|spirali|fregola|couscous|bulgur|freekeh|spelt|barley|wheat|\\budon|ramen|instant noodle|egg noodle|soba|gnocchi|pastry|filo|wonton|chinese pancake|biscuit|soy sauce|shoyu|kecap manis|sweet soy|hoisin|teriyaki|malt vinegar|gochujang|shaoxing|marmite|fish finger|breaded|seitan|beer|rye'),
    check: R('stock|bouillon|broth|\\boats?\\b|granola|cornflake|worcestershire|henderson|oyster sauce|\\bmiso|chilli bean sauce|katsu|crisps|cracker|sausage|xo sauce|poppadom|mixed grains|taco seasoning|fajita seasoning|cajun|planted|noodle|\\btamari\\b'),
  },
  dairy: {
    not: R('coconut|almond milk|oat milk|soya|\\bsoy|vegan|butter ?beans?|butternut|peanut butter|nut butter|almond butter|cashew butter|biscoff spread|dairy[- ]free|cocoa butter|plant-based'),
    has: R('milk|butter|lurpak|cheese|cheddar|parmesan|mozzarella|feta|halloumi|paneer|ricotta|mascarpone|manchego|pecorino|queso|labneh|kefir|yoghurt|yogurt|skyr|cream|crème fraîche|creme fraiche|ghee|tzatziki|whey|pesto|garlic bread|brioche|croissant'),
    check: R('protein powder|chocolate|naan|korma|tikka masala|katsu|granola|breaded|fish finger|tartar'),
  },
  egg: {
    not: R('vegan|egg[- ]free|eggplant|rice noodle|rice vermicelli|flat rice|mung bean'),
    has: R('\\beggs?\\b|egg yolk|mayonnaise|kewpie|brioche|tartar sauce'),
    check: R('fresh pasta|lasagne|tagliatelle|pappardelle|ravioli|tortellini|ramen|instant noodle|wonton|gnocchi|naan|croissant|breaded|fish finger'),
  },
  soy: {
    not: R('soy[- ]free|planted'),
    has: R('\\bsoy|soya|tofu|tempeh|edamame|\\bmiso|\\btamari\\b|shoyu|kecap manis|teriyaki|hoisin|textured soy|chilli bean sauce|gochujang'),
    check: R('furikake|oyster sauce|xo sauce|katsu|chocolate|vegan (butter|cream cheese|mayonnaise|yoghurt|feta|greek yoghurt)|protein powder|stock cube|bouillon|curry laksa'),
  },
  nuts: {
    not: R('nutmeg|butternut|coconut|chestnut mushroom|nutritional|doughnut|water chestnut|pine ?apple'),
    has: R('almond|cashew|hazelnut|walnut|pecan|pistachio|pine nut|macadamia|brazil nut|peanut|\\bnuts?\\b|nut butter|satay|praline|marzipan|pesto'),
    check: R('granola|korma|curry laksa|mole|romesco|dukkah'),
  },
};
export function allergens(ingredients) {
  const out = {};
  for (const k in RULES) out[k] = { has: [], check: [] };
  for (const x of ingredients || []) {
    const n = String(x[1] || '').toLowerCase();
    for (const [k, r] of Object.entries(RULES)) {
      if (r.not.test(n)) continue;
      if (r.has.test(n)) out[k].has.push(x[1]);
      else if (r.check.test(n)) out[k].check.push(x[1]);
    }
  }
  return out;
}
