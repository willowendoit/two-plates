import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import Anthropic from "@anthropic-ai/sdk";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import RECIPES from "../../data/recipes.json" with { type: "json" };

/* Tom API
   Getting in works like a streaming service: one shared password (KITCHEN_PASSCODE) lets you
   in, then you pick a profile. Only admin profiles can add or change profiles.
   Each profile writes only its own blob ("person/<id>"), so people can't overwrite each other.
   Profiles belong to a household; the shopping list and schedule are kept per household. */

const COOKIE = "tom";
const MAX_AGE = 60 * 60 * 24 * 180; // stay signed in for 180 days
const ID = /^[a-z0-9-]{1,40}$/;
const SLUG = /^[a-z0-9-]{1,140}$/;
const IMGKEY = /^[a-z0-9]{16,40}$/;
const AVATAR = /^([a-z]{2,20}|img:[a-z0-9]{16,40})$/;
const COLOUR = /^#[0-9a-fA-F]{6}$/;
const GROUPS = ["chicken", "fish", "beef", "pork", "lamb", "eggs", "dairy", "tofu", "legumes", "other"];
const MEALS = ["Breakfast", "Brunch", "Lunch", "Dinner", "Snacks", "Sides", "Pudding"];
const AI_MODEL = "claude-sonnet-5-5";

const store = () => getStore({ name: "two-plates", consistency: "strong" });
const RECIPES_BODY = JSON.stringify(RECIPES);
const RECIPES_ETAG = `"${createHash("sha1").update(RECIPES_BODY).digest("base64url").slice(0, 16)}"`;
const BASE_SLUGS = new Set((RECIPES as any).recipes.map((r: any) => r.s));

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
const err = (msg: string, status = 400) => json({ error: msg }, status);
const now = () => new Date().toISOString();
const rid = (n = 8) => randomBytes(n).toString("hex");

/* ---------------------------------------------------------------- sessions */
function secret(): string {
  const s = Netlify.env.get("SESSION_SECRET");
  if (!s || s.length < 32) throw new Error("SESSION_SECRET is not set");
  return s;
}
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");
const sameText = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

// pid "-" means "past the password, no profile chosen yet"
function cookieFor(pid: string) {
  const exp = Date.now() + MAX_AGE * 1000;
  const v = `${pid}.${exp}`;
  return `${COOKIE}=${v}.${sign(v)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`;
}
const clearCookie = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

function session(req: Request): { pid: string } | null {
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)tom=([^;]+)/);
  if (!m) return null;
  const [pid, exp, sig] = m[1].split(".");
  if (!pid || !exp || !sig || Number(exp) < Date.now()) return null;
  if (pid !== "-" && !ID.test(pid)) return null;
  return sameText(sig, sign(`${pid}.${exp}`)) ? { pid } : null;
}

/* ---------------------------------------------------------------- profiles */
type Profile = { id: string; name: string; colour: string; avatar: string; home: string; admin?: 1; created?: string; free?: string[] };
// Things a person can't eat. Recipes containing them are hidden for that person.
const ALLERGENS = ["gluten", "dairy", "egg", "soy", "nuts"];
const cleanFree = (v: any): string[] => (Array.isArray(v) ? ALLERGENS.filter((a) => v.includes(a)) : []);
const SEED: Profile[] = [
  { id: "will", name: "Will", colour: "#F2B33D", avatar: "tomato", home: "will-ella", admin: 1 },
  { id: "ella", name: "Ella", colour: "#DCE8D2", avatar: "garlic", home: "will-ella" },
];
async function readProfiles(): Promise<Profile[]> {
  const v = (await store().get("profiles", { type: "json" })) as { list: Profile[] } | null;
  if (v?.list?.length) return v.list;
  await store().setJSON("profiles", { list: SEED });
  return SEED;
}
const saveProfiles = (list: Profile[]) => store().setJSON("profiles", { list });
const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function cleanProfileInput(b: any, existing?: Profile): Omit<Profile, "id"> | string {
  const name = typeof b?.name === "string" ? b.name.trim().slice(0, 24) : existing?.name || "";
  if (!name) return "Give the profile a name.";
  const colour = COLOUR.test(b?.colour) ? b.colour : existing?.colour || "#FF705D";
  const avatar = AVATAR.test(b?.avatar) ? b.avatar : existing?.avatar || "tomato";
  const home0 = existing?.home;
  const home = typeof b?.home === "string" && ID.test(b.home) ? b.home : home0 || "";
  const free = b && "free" in b ? cleanFree(b.free) : existing?.free || [];
  return { name, colour, avatar, home, free, ...(existing?.admin ? { admin: 1 as const } : {}) };
}

/* ---------------------------------------------------------------- per-person state */
type PersonState = {
  ratings: Record<string, number>;
  favs: Record<string, 1>;
  likes: Record<string, 1>;
  skips: Record<string, 1>;
  notes: Record<string, string>;    // private notes, shown to your household
  reviews: Record<string, string>;  // public review text, shown to everyone
  cooked: { s: string; d: string }[];
  updated?: string;
};
const emptyPerson = (): PersonState => ({ ratings: {}, favs: {}, likes: {}, skips: {}, notes: {}, reviews: {}, cooked: [] });

function cleanPerson(body: any): PersonState | null {
  if (!body || typeof body !== "object") return null;
  const out = emptyPerson();
  const flags = (src: any, dst: Record<string, 1>) => {
    if (!src || typeof src !== "object") return;
    for (const k of Object.keys(src).slice(0, 5000)) if (SLUG.test(k)) dst[k] = 1;
  };
  const texts = (src: any, dst: Record<string, string>, max: number) => {
    if (!src || typeof src !== "object") return;
    for (const [k, v] of Object.entries(src).slice(0, 3000)) if (SLUG.test(k) && typeof v === "string" && v.trim()) dst[k] = v.trim().slice(0, max);
  };
  if (body.ratings && typeof body.ratings === "object") {
    for (const [k, v] of Object.entries(body.ratings).slice(0, 5000)) {
      const n = Number(v);
      if (SLUG.test(k) && Number.isInteger(n) && n >= 1 && n <= 5) out.ratings[k] = n;
    }
  }
  flags(body.favs, out.favs);
  flags(body.likes, out.likes);
  flags(body.skips, out.skips);
  texts(body.notes, out.notes, 4000);
  texts(body.reviews, out.reviews, 1500);
  if (Array.isArray(body.cooked)) {
    for (const c of body.cooked.slice(-3000)) {
      if (c && SLUG.test(c.s) && typeof c.d === "string" && !Number.isNaN(Date.parse(c.d))) out.cooked.push({ s: c.s, d: new Date(c.d).toISOString() });
    }
  }
  return out;
}
async function readPerson(id: string): Promise<PersonState> {
  const v = (await store().get(`person/${id}`, { type: "json" })) as PersonState | null;
  return v ? { ...emptyPerson(), ...v } : emptyPerson();
}

/* ---------------------------------------------------------------- activity feed */
type Activity = { k: "comment" | "review" | "recipe" | "cooked" | "post"; s: string; by: string; d: string; t?: string };

/* ---------------------------------------------------------------- cook posts: "here's how mine turned out" */
type PostComment = { id: string; by: string; t: string; d: string };
type Post = { id: string; s: string; by: string; d: string; r: number; t: string; img?: string; likes: Record<string, 1>; c: PostComment[] };
const IMGKEY = /^[A-Za-z0-9_-]{6,40}$/;
const readPosts = async () => ((await store().get("posts", { type: "json" })) as Post[] | null) || [];
const savePosts = (v: Post[]) => store().setJSON("posts", v.slice(0, 500));
async function pushActivity(a: Activity) {
  const v = ((await store().get("activity", { type: "json" })) as Activity[] | null) || [];
  v.unshift(a);
  await store().setJSON("activity", v.slice(0, 80));
}

/* ---------------------------------------------------------------- household shopping list and schedule */
type ShopState = { recipes: { s: string; sv: number }[]; have: Record<string, 1>; extra: { id: string; t: string; done?: 1 }[]; updated?: string; by?: string };
const emptyShop = (): ShopState => ({ recipes: [], have: {}, extra: [] });
const KEY = /^[a-z0-9 '&|.\-]{1,120}$/;
function cleanShop(body: any): ShopState | null {
  if (!body || typeof body !== "object") return null;
  const out = emptyShop();
  if (Array.isArray(body.recipes)) {
    const seen = new Set<string>();
    for (const r of body.recipes.slice(0, 60)) {
      const sv = Number(r?.sv);
      if (r && SLUG.test(r.s) && !seen.has(r.s) && Number.isInteger(sv) && sv >= 1 && sv <= 24) { out.recipes.push({ s: r.s, sv }); seen.add(r.s); }
    }
  }
  if (body.have && typeof body.have === "object") for (const k of Object.keys(body.have).slice(0, 2000)) if (KEY.test(k)) out.have[k] = 1;
  if (Array.isArray(body.extra)) {
    for (const x of body.extra.slice(0, 200)) {
      if (x && typeof x.id === "string" && /^[a-z0-9]{1,24}$/.test(x.id) && typeof x.t === "string" && x.t.trim())
        out.extra.push({ id: x.id, t: x.t.trim().slice(0, 120), ...(x.done ? { done: 1 as const } : {}) });
    }
  }
  return out;
}
type PlanState = { items: { id: string; s: string; d: string; sv: number; by?: string }[]; updated?: string };
function cleanPlan(body: any): PlanState | null {
  if (!body || typeof body !== "object" || !Array.isArray(body.items)) return null;
  const items: PlanState["items"] = [];
  for (const x of body.items.slice(0, 400)) {
    const sv = Number(x?.sv);
    if (x && /^[a-z0-9]{1,24}$/.test(x.id) && SLUG.test(x.s) && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && Number.isInteger(sv) && sv >= 1 && sv <= 24)
      items.push({ id: x.id, s: x.s, d: x.d, sv, ...(typeof x.by === "string" && ID.test(x.by) ? { by: x.by } : {}) });
  }
  return { items };
}

/* ---------------------------------------------------------------- recipes added by people */
type UserRecipe = {
  s: string; t: string; sv: number; m: number; p: string; ml: string[]; d: string[];
  i: [string, string, 1?][]; k: string[]; n: number[]; est?: 1; img?: string; src?: string; about?: string;
  by: string; created: string; updated?: string;
};
const num = (v: any, lo: number, hi: number, dflt: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : dflt; };
function cleanRecipe(b: any): Omit<UserRecipe, "s" | "by" | "created"> | string {
  if (!b || typeof b !== "object") return "Couldn't read that recipe.";
  const t = typeof b.t === "string" ? b.t.trim().replace(/\s+/g, " ").slice(0, 120) : "";
  if (!t) return "Give the recipe a name.";
  const i: [string, string, 1?][] = [];
  if (Array.isArray(b.i)) for (const x of b.i.slice(0, 80)) {
    if (!Array.isArray(x)) continue;
    const q = typeof x[0] === "string" ? x[0].trim().slice(0, 40) : "";
    const item = typeof x[1] === "string" ? x[1].trim().slice(0, 100) : "";
    if (item) i.push(x[2] ? [q, item, 1] : [q, item]);
  }
  if (!i.length) return "Add at least one ingredient.";
  const k = Array.isArray(b.k) ? b.k.filter((s: any) => typeof s === "string" && s.trim()).slice(0, 40).map((s: string) => s.trim().slice(0, 1200)) : [];
  const n = Array.isArray(b.n) && b.n.length === 7 ? b.n.map((v: any) => num(v, 0, 9999, 0)) : [0, 0, 0, 0, 0, 0, 0];
  const out: Omit<UserRecipe, "s" | "by" | "created"> = {
    t, i, k, n,
    sv: num(b.sv, 1, 24, 2),
    m: num(b.m, 0, 1440, 0),
    p: GROUPS.includes(b.p) ? b.p : "other",
    ml: Array.isArray(b.ml) ? b.ml.filter((x: any) => MEALS.includes(x)) : [],
    d: Array.isArray(b.d) ? b.d.filter((x: any) => typeof x === "string").slice(0, 6).map((x: string) => x.slice(0, 30)) : [],
  };
  if (b.est) out.est = 1;
  if (typeof b.img === "string" && IMGKEY.test(b.img)) out.img = b.img;
  if (typeof b.src === "string" && /^https?:\/\/\S{3,400}$/.test(b.src)) out.src = b.src;
  if (typeof b.about === "string" && b.about.trim()) out.about = b.about.trim().slice(0, 600);
  return out;
}
async function listUserRecipes(): Promise<UserRecipe[]> {
  const { blobs } = await store().list({ prefix: "myrecipes/" });
  const all = await Promise.all(blobs.map((b) => store().get(b.key, { type: "json" }) as Promise<UserRecipe | null>));
  return all.filter(Boolean).sort((a, b) => (b!.created || "").localeCompare(a!.created || "")) as UserRecipe[];
}

/* ---------------------------------------------------------------- AI: nutrition estimates and imports */
const NUTRITION_RULES = `Nutrition is per serving: [kcal, protein g, carbs g, sugars g, fat g, saturated fat g, fibre g], whole numbers.
Estimate from typical UK supermarket ingredients and standard portion sizes. Ingredients with no quantity (oil, salt, "to serve" garnishes) count as a small sensible amount.`;

function aiClient() {
  if (!process.env.ANTHROPIC_BASE_URL && !process.env.ANTHROPIC_API_KEY) return null;
  return new Anthropic();
}
function firstJson(text: string): any {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

async function estimateNutrition(t: string, sv: number, items: [string, string, 1?][]) {
  const ai = aiClient();
  if (!ai) return null;
  const list = items.map((x) => `- ${x[0] ? x[0] + " " : ""}${x[1]}${x[2] ? " (to serve)" : ""}`).join("\n");
  const msg = await ai.messages.create({
    model: AI_MODEL,
    max_tokens: 400,
    messages: [{
      role: "user",
      content: `Estimate the nutrition for this recipe. ${NUTRITION_RULES}
Recipe: ${t}
Serves: ${sv}
Ingredients (for the whole recipe):
${list}

Reply with JSON only, no other text: {"n":[kcal,protein,carbs,sugars,fat,satfat,fibre],"note":"one short sentence on the biggest uncertainty"}`,
    }],
  });
  const text = msg.content.map((c: any) => (c.type === "text" ? c.text : "")).join("");
  const j = firstJson(text);
  if (!j || !Array.isArray(j.n) || j.n.length !== 7) return null;
  return { n: j.n.map((v: any) => num(v, 0, 9999, 0)), note: typeof j.note === "string" ? j.note.slice(0, 200) : "" };
}

function ldRecipe(html: string): any {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const isRecipe = (o: any) => o && (o["@type"] === "Recipe" || (Array.isArray(o["@type"]) && o["@type"].includes("Recipe")));
  for (const b of blocks) {
    let j: any;
    try { j = JSON.parse(b.trim()); } catch { continue; }
    const pool = Array.isArray(j) ? j : j["@graph"] ? j["@graph"] : [j];
    const r = pool.find(isRecipe);
    if (r) return r;
  }
  return null;
}
const pageText = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

type Pic = { type: string; data: string };
async function importRecipe(input: { url?: string; text?: string; images?: Pic[] }) {
  const ai = aiClient();
  if (!ai) return { error: "Recipe import isn't switched on yet. Try again after the next deploy." };
  let source = "";
  let image = "";
  if (input.url) {
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 9000);
    try {
      const res = await fetch(input.url, { signal: ctrl.signal, headers: { "user-agent": "Mozilla/5.0 (compatible; TomRecipes/1.0)", accept: "text/html" } });
      if (!res.ok) return { error: "That page wouldn't open. Try pasting the recipe text instead." };
      const html = (await res.text()).slice(0, 1_500_000);
      const ld = ldRecipe(html);
      if (ld) {
        const img = Array.isArray(ld.image) ? ld.image[0] : ld.image;
        image = typeof img === "string" ? img : img?.url || "";
        source = JSON.stringify({ name: ld.name, recipeYield: ld.recipeYield, totalTime: ld.totalTime, recipeIngredient: ld.recipeIngredient, recipeInstructions: ld.recipeInstructions, nutrition: ld.nutrition, recipeCategory: ld.recipeCategory, description: ld.description }).slice(0, 30000);
      } else {
        source = pageText(html).slice(0, 25000);
      }
    } catch {
      return { error: "That page took too long to open. Try pasting the recipe text instead." };
    } finally { clearTimeout(to); }
  } else if (input.images?.length) {
    source = "(the photos above)";
  } else {
    source = (input.text || "").slice(0, 25000);
  }
  if (!input.images?.length && source.length < 40) return { error: "There isn't enough there to make a recipe from." };
  const pics = (input.images || []).map((p) => ({ type: "image", source: { type: "base64", media_type: p.type, data: p.data } }));

  const msg = await ai.messages.create({
    model: AI_MODEL,
    max_tokens: 3000,
    messages: [{
      role: "user",
      content: [...pics, { type: "text", text: `${pics.length ? "These are photos of a recipe, from a cookbook, a magazine, a card or someone's handwriting. Read them carefully (pages may continue from one photo to the next) and t" : "T"}urn this into a recipe for a personal recipe app. Use British English and metric units.
- "t": the dish name.
- "sv": servings (whole number; guess 2 if not given).
- "m": total time in minutes (whole number; 0 if unknown).
- "p": main protein, one of ${GROUPS.join(", ")}.
- "ml": meals it suits, from ${MEALS.join(", ")}.
- "i": ingredients as [quantity, item] pairs, e.g. ["400g","chicken thighs"], ["2 tbsp","olive oil"], ["","salt"]. Add a third value 1 for garnishes or things to serve with it.
- "k": the method as short, clear steps written in your own words (don't copy the source wording). Keep every cooking time, temperature and heat level the source gives, and write times with digits and a unit, e.g. "Fry for 8-10 min", "Roast for 1 hr 15 min", "Simmer for 30 min". Never turn a specific time into something vague like "a few minutes". If the source only says to follow the packet, say so.
- "n": ${NUTRITION_RULES} If the source gives nutrition per serving, use it.
- "about": one sentence describing the dish.
If this isn't a recipe at all, reply {"error":"not a recipe"}.
Reply with JSON only.

Source:
${source}` }],
    }],
  });
  const text = msg.content.map((c: any) => (c.type === "text" ? c.text : "")).join("");
  const j = firstJson(text);
  if (!j || j.error) return { error: "I couldn't find a recipe in that." };
  return { recipe: { ...j, est: 1, src: input.url || undefined }, image };
}

/* ---------------------------------------------------------------- images */
async function storeImageBytes(buf: ArrayBuffer, type: string) {
  const key = rid(12);
  await store().set(`img/${key}`, buf, { metadata: { type } });
  return key;
}

/* ================================================================ handler */
export default async (req: Request) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, "");
  const method = req.method;

  if (path === "login" && method === "POST") {
    const body = await req.json().catch(() => null);
    const pass = typeof body?.password === "string" ? body.password.trim() : "";
    const expected = Netlify.env.get("KITCHEN_PASSCODE") || "";
    if (!expected || !sameText(pass.toLowerCase(), expected.toLowerCase())) return err("That password isn't right.", 401);
    return json({ ok: true }, 200, { "set-cookie": cookieFor("-") });
  }
  if (path === "logout" && method === "POST") return json({ ok: true }, 200, { "set-cookie": clearCookie });

  const sess = session(req);
  if (!sess) return err("Enter the password to carry on.", 401);

  const profiles = await readProfiles();
  const me = profiles.find((p) => p.id === sess.pid) || null;

  if (path === "profiles" && method === "GET") {
    return json({ me: me?.id || null, profiles: profiles.map(({ id, name, colour, avatar, home, admin, free }) => ({ id, name, colour, avatar, home, free: free || [], ...(admin ? { admin } : {}) })) });
  }
  if (path === "profile/select" && method === "POST") {
    const body = await req.json().catch(() => null);
    const p = profiles.find((x) => x.id === body?.id);
    if (!p) return err("That profile doesn't exist any more.", 404);
    return json({ ok: true, me: p.id }, 200, { "set-cookie": cookieFor(p.id) });
  }
  if (path === "profile/leave" && method === "POST") return json({ ok: true }, 200, { "set-cookie": cookieFor("-") });

  // Images: anyone past the password can see them, so profile pictures show on the picker.
  if (path.startsWith("img/") && method === "GET") {
    const key = path.slice(4);
    if (!IMGKEY.test(key)) return err("Not found", 404);
    const v = await store().getWithMetadata(`img/${key}`, { type: "arrayBuffer" });
    if (!v) return err("Not found", 404);
    return new Response(v.data as ArrayBuffer, { headers: { "content-type": String(v.metadata?.type || "image/jpeg"), "cache-control": "private, max-age=31536000, immutable" } });
  }

  if (!me) return err("Pick a profile first.", 403);
  const isAdmin = !!me.admin;

  /* ---- your own dietary needs: anyone can set these for themselves ---- */
  if (path === "profile/free" && method === "POST") {
    const body = await req.json().catch(() => null);
    const idx = profiles.findIndex((p) => p.id === me.id);
    profiles[idx] = { ...profiles[idx], free: cleanFree(body?.free) };
    await saveProfiles(profiles);
    return json({ ok: true, free: profiles[idx].free });
  }

  /* ---- managing profiles (admins only) ---- */
  if (path === "profiles" && method === "POST") {
    if (!isAdmin) return err("Only Will can add profiles.", 403);
    const body = await req.json().catch(() => null);
    const c = cleanProfileInput(body);
    if (typeof c === "string") return err(c);
    if (profiles.length >= 30) return err("That's the most profiles Tom can hold.");
    let id = slugify(c.name).slice(0, 30) || "cook";
    while (profiles.some((p) => p.id === id)) id = `${slugify(c.name).slice(0, 24) || "cook"}-${rid(2)}`;
    const p: Profile = { id, ...c, home: c.home || id, created: now() };
    profiles.push(p);
    await saveProfiles(profiles);
    return json({ ok: true, profile: p });
  }
  if (path.startsWith("profiles/") && (method === "PUT" || method === "DELETE")) {
    if (!isAdmin) return err("Only Will can change profiles.", 403);
    const id = path.slice(9);
    const idx = profiles.findIndex((p) => p.id === id);
    if (idx < 0) return err("That profile doesn't exist.", 404);
    if (method === "DELETE") {
      if (id === me.id) return err("You can't delete your own profile.");
      profiles.splice(idx, 1);
      await saveProfiles(profiles);
      return json({ ok: true });
    }
    const body = await req.json().catch(() => null);
    const c = cleanProfileInput(body, profiles[idx]);
    if (typeof c === "string") return err(c);
    profiles[idx] = { ...profiles[idx], ...c, home: c.home || profiles[idx].home };
    await saveProfiles(profiles);
    return json({ ok: true, profile: profiles[idx] });
  }

  /* ---- recipes ---- */
  if (path === "recipes" && method === "GET") {
    if (req.headers.get("if-none-match") === RECIPES_ETAG) return new Response(null, { status: 304, headers: { etag: RECIPES_ETAG } });
    return new Response(RECIPES_BODY, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-cache", etag: RECIPES_ETAG } });
  }
  if (path === "myrecipes" && method === "GET") return json({ recipes: await listUserRecipes() });
  if (path === "myrecipes" && method === "POST") {
    const raw = await req.text();
    if (raw.length > 120_000) return err("That recipe is too long to save.", 413);
    let body: any; try { body = JSON.parse(raw); } catch { return err("Couldn't read that recipe."); }
    const c = cleanRecipe(body);
    if (typeof c === "string") return err(c);
    let s = `u-${slugify(c.t).slice(0, 60) || "recipe"}`;
    while (BASE_SLUGS.has(s) || (await store().get(`myrecipes/${s}`))) s = `u-${slugify(c.t).slice(0, 54) || "recipe"}-${rid(2)}`;
    const r: UserRecipe = { ...c, s, by: me.id, created: now() };
    await store().setJSON(`myrecipes/${s}`, r);
    await pushActivity({ k: "recipe", s, by: me.id, d: r.created, t: r.t });
    return json({ ok: true, recipe: r });
  }
  if (path.startsWith("myrecipes/") && (method === "PUT" || method === "DELETE")) {
    const s = path.slice(10);
    if (!SLUG.test(s)) return err("Not found", 404);
    const cur = (await store().get(`myrecipes/${s}`, { type: "json" })) as UserRecipe | null;
    if (!cur) return err("That recipe doesn't exist.", 404);
    if (cur.by !== me.id && !isAdmin) return err("Only the person who added this recipe can change it.", 403);
    if (method === "DELETE") { await store().delete(`myrecipes/${s}`); return json({ ok: true }); }
    const raw = await req.text();
    if (raw.length > 120_000) return err("That recipe is too long to save.", 413);
    let body: any; try { body = JSON.parse(raw); } catch { return err("Couldn't read that recipe."); }
    const c = cleanRecipe(body);
    if (typeof c === "string") return err(c);
    const r: UserRecipe = { ...c, s, by: cur.by, created: cur.created, updated: now() };
    await store().setJSON(`myrecipes/${s}`, r);
    return json({ ok: true, recipe: r });
  }

  if (path === "img" && method === "POST") {
    const type = (req.headers.get("content-type") || "").split(";")[0];
    if (!/^image\/(jpeg|png|webp)$/.test(type)) return err("Photos need to be JPEG, PNG or WebP.");
    const buf = await req.arrayBuffer();
    if (buf.byteLength > 3_000_000) return err("That photo is too big. Try a smaller one.", 413);
    return json({ ok: true, key: await storeImageBytes(buf, type) });
  }

  if (path === "estimate" && method === "POST") {
    const body = await req.json().catch(() => null);
    const c = cleanRecipe({ ...body, t: body?.t || "Recipe" });
    if (typeof c === "string") return err(c);
    try {
      const e = await estimateNutrition(c.t, c.sv, c.i);
      if (!e) return err("Couldn't work out the nutrition just now. Try again in a minute.", 503);
      return json(e);
    } catch {
      return err("Couldn't work out the nutrition just now. Try again in a minute.", 503);
    }
  }
  if (path === "import" && method === "POST") {
    const body = await req.json().catch(() => null);
    const u = typeof body?.url === "string" ? body.url.trim() : "";
    const text = typeof body?.text === "string" ? body.text : "";
    const images: Pic[] = Array.isArray(body?.images) ? body.images.slice(0, 4).filter((p: any) => p && /^image\/(jpeg|png|webp)$/.test(p.type) && typeof p.data === "string" && p.data.length < 2_800_000 && /^[A-Za-z0-9+/=]+$/.test(p.data.slice(0, 200))) : [];
    if (Array.isArray(body?.images) && !images.length) return err("Those photos couldn't be read. Try JPEG or PNG.");
    if (u && !/^https?:\/\/[^\s/]+\.[^\s]+$/.test(u)) return err("That doesn't look like a web address.");
    if (u && /^https?:\/\/(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/i.test(u)) return err("That doesn't look like a web address.");
    try {
      const out = await importRecipe(u ? { url: u } : images.length ? { images } : { text });
      if ("error" in out) return err(out.error as string, 422);
      const c = cleanRecipe(out.recipe);
      if (typeof c === "string") return err("I couldn't find a recipe in that.", 422);
      // Bring the recipe's photo across too, if it has one.
      let img: string | undefined;
      if (out.image && /^https:\/\//.test(out.image)) {
        try {
          const r = await fetch(out.image, { headers: { "user-agent": "Mozilla/5.0 (compatible; TomRecipes/1.0)" } });
          const type = (r.headers.get("content-type") || "").split(";")[0];
          if (r.ok && /^image\/(jpeg|png|webp)$/.test(type)) {
            const buf = await r.arrayBuffer();
            if (buf.byteLength < 3_000_000) img = await storeImageBytes(buf, type);
          }
        } catch { /* no photo is fine */ }
      }
      return json({ recipe: { ...c, ...(img ? { img } : {}) } });
    } catch {
      return err("Couldn't read that recipe just now. Try again in a minute.", 503);
    }
  }

  /* ---- people ---- */
  if (path === "state" && method === "GET") {
    const states = await Promise.all(profiles.map((p) => readPerson(p.id)));
    const people: Record<string, PersonState> = {};
    profiles.forEach((p, k) => {
      const st = states[k];
      // Private notes only go to your own household.
      people[p.id] = p.home === me.home ? st : { ...st, notes: {} };
    });
    return json({ me: me.id, people });
  }
  if (path === "state" && method === "PUT") {
    const raw = await req.text();
    if (raw.length > 900_000) return err("That's too much to save in one go.", 413);
    let body: unknown; try { body = JSON.parse(raw); } catch { return err("Couldn't read that save."); }
    const state = cleanPerson(body);
    if (!state) return err("Couldn't read that save.");
    const prev = await readPerson(me.id);
    state.updated = now();
    await store().setJSON(`person/${me.id}`, state);
    // New or changed reviews show up in everyone's feed.
    const changed = Object.entries(state.reviews).filter(([s, t]) => prev.reviews?.[s] !== t);
    for (const [s, t] of changed.slice(0, 3)) await pushActivity({ k: "review", s, by: me.id, d: state.updated, t: t.slice(0, 200) });
    const newCooks = state.cooked.length - (prev.cooked?.length || 0);
    if (newCooks > 0 && newCooks < 4) { const c = state.cooked[state.cooked.length - 1]; await pushActivity({ k: "cooked", s: c.s, by: me.id, d: c.d }); }
    return json({ ok: true, updated: state.updated });
  }

  /* ---- comments ---- */
  if (path === "comments" && method === "GET") {
    const s = url.searchParams.get("s") || "";
    if (!SLUG.test(s)) return err("Not found", 404);
    return json({ comments: ((await store().get(`comments/${s}`, { type: "json" })) as any[]) || [] });
  }
  if (path === "comments" && method === "POST") {
    const body = await req.json().catch(() => null);
    const s = body?.s, t = typeof body?.t === "string" ? body.t.trim().slice(0, 1000) : "";
    if (!SLUG.test(s) || !t) return err("Write something first.");
    const list = ((await store().get(`comments/${s}`, { type: "json" })) as any[]) || [];
    const c = { id: rid(6), by: me.id, t, d: now() };
    list.push(c);
    await store().setJSON(`comments/${s}`, list.slice(-300));
    await pushActivity({ k: "comment", s, by: me.id, d: c.d, t: t.slice(0, 200) });
    return json({ ok: true, comment: c });
  }
  if (path === "comments" && method === "DELETE") {
    const body = await req.json().catch(() => null);
    const s = body?.s, id = body?.id;
    if (!SLUG.test(s) || typeof id !== "string") return err("Not found", 404);
    const list = ((await store().get(`comments/${s}`, { type: "json" })) as any[]) || [];
    const c = list.find((x) => x.id === id);
    if (!c) return err("Not found", 404);
    if (c.by !== me.id && !isAdmin) return err("You can only delete your own comments.", 403);
    await store().setJSON(`comments/${s}`, list.filter((x) => x.id !== id));
    return json({ ok: true });
  }
  /* ---- cook posts ---- */
  if (path === "posts" && method === "GET") {
    const s = url.searchParams.get("s");
    const all = await readPosts();
    return json({ posts: s ? all.filter((p) => p.s === s) : all.slice(0, 80) });
  }
  if (path === "posts" && method === "POST") {
    const b = await req.json().catch(() => null);
    const s = b?.s, t = typeof b?.t === "string" ? b.t.trim().slice(0, 1200) : "";
    const r = Math.max(0, Math.min(5, Math.round(+b?.r || 0)));
    const img = typeof b?.img === "string" && IMGKEY.test(b.img) ? b.img : undefined;
    if (!SLUG.test(s)) return err("Not found", 404);
    if (!img && !t && !r) return err("Add a photo, a rating or a few words first.");
    const post: Post = { id: rid(8), s, by: me.id, d: now(), r, t, ...(img ? { img } : {}), likes: {}, c: [] };
    const all = await readPosts();
    all.unshift(post);
    await savePosts(all);
    await pushActivity({ k: "post", s, by: me.id, d: post.d, t: t.slice(0, 200) });
    return json({ ok: true, post });
  }
  {
    const m = path.match(/^posts\/([A-Za-z0-9_-]{4,20})(?:\/(like|comments)(?:\/([A-Za-z0-9_-]{4,20}))?)?$/);
    if (m) {
      const [, id, sub, cid] = m;
      const all = await readPosts();
      const post = all.find((p) => p.id === id);
      if (!post) return err("That post has gone.", 404);
      if (!sub && method === "DELETE") {
        if (post.by !== me.id && !isAdmin) return err("You can only delete your own posts.", 403);
        await savePosts(all.filter((p) => p !== post));
        return json({ ok: true });
      }
      if (sub === "like" && method === "POST") {
        if (post.likes[me.id]) delete post.likes[me.id]; else post.likes[me.id] = 1;
        await savePosts(all);
        return json({ ok: true, likes: post.likes });
      }
      if (sub === "comments" && !cid && method === "POST") {
        const b = await req.json().catch(() => null);
        const t = typeof b?.t === "string" ? b.t.trim().slice(0, 600) : "";
        if (!t) return err("Write something first.");
        const c = { id: rid(6), by: me.id, t, d: now() };
        post.c = [...(post.c || []), c].slice(-100);
        await savePosts(all);
        return json({ ok: true, comment: c });
      }
      if (sub === "comments" && cid && method === "DELETE") {
        const c = (post.c || []).find((x) => x.id === cid);
        if (!c) return err("Not found", 404);
        if (c.by !== me.id && post.by !== me.id && !isAdmin) return err("You can only delete your own comments.", 403);
        post.c = post.c.filter((x) => x !== c);
        await savePosts(all);
        return json({ ok: true });
      }
    }
  }
  if (path === "activity" && method === "GET") return json({ activity: ((await store().get("activity", { type: "json" })) as Activity[]) || [] });

  /* ---- household shopping list ---- */
  const home = me.home;
  if (path === "shop" && method === "GET") {
    let v = (await store().get(`home/${home}/shop`, { type: "json" })) as ShopState | null;
    if (!v && home === "will-ella") v = (await store().get("shared/shop", { type: "json" })) as ShopState | null; // carry over the old shared list
    return json(v || emptyShop());
  }
  if (path === "shop" && method === "PUT") {
    const raw = await req.text();
    if (raw.length > 200_000) return err("That list is too long to save.", 413);
    let body: unknown; try { body = JSON.parse(raw); } catch { return err("Couldn't read that list."); }
    const shop = cleanShop(body);
    if (!shop) return err("Couldn't read that list.");
    shop.updated = now(); shop.by = me.id;
    await store().setJSON(`home/${home}/shop`, shop);
    return json({ ok: true, updated: shop.updated });
  }

  /* ---- household schedule ---- */
  if (path === "plan" && method === "GET") return json(((await store().get(`home/${home}/plan`, { type: "json" })) as PlanState) || { items: [] });
  if (path === "plan" && method === "PUT") {
    const raw = await req.text();
    if (raw.length > 200_000) return err("That schedule is too long to save.", 413);
    let body: unknown; try { body = JSON.parse(raw); } catch { return err("Couldn't read that schedule."); }
    const plan = cleanPlan(body);
    if (!plan) return err("Couldn't read that schedule.");
    plan.updated = now();
    await store().setJSON(`home/${home}/plan`, plan);
    return json({ ok: true, updated: plan.updated });
  }

  return err("Not found", 404);
};

export const config: Config = {
  path: "/api/*",
  rateLimit: { windowLimit: 300, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
