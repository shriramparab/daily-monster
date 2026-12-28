import { draw, forgetFonts, nodes } from "./engine.js";
import { react } from "./life.js";

const LIST = [
  { id: "steps", name: "Stair Steps", short: "Steps", about: "Climb ten stairs to the day's step goal.", stage: ["#D3EFE1", "#15332C"], home: "small" },
  { id: "water", name: "Wave Water", short: "Water", about: "The sea rises with every glass.", stage: ["#CDE6F8", "#12293D"], home: "small" },
  { id: "sleep", name: "Star Sleep", short: "Sleep", about: "One star lights up for each hour slept.", stage: ["#DAD9F1", "#1C1A3C"], home: "medium" },
  { id: "mood", name: "Mood Monster", short: "Mood", about: "The weather follows how the day feels.", stage: ["#FBEBC0", "#35290E"], home: "medium" },
  { id: "calories", name: "Snack Stack", short: "Calories", about: "Each pancake is a tenth of the calorie goal.", stage: ["#FBE0CD", "#371C10"], home: "medium" },
  { id: "focus", name: "Deep Focus", short: "Focus", about: "A timer dive. Finished sessions leave a pearl.", stage: ["#CBE6E8", "#0D2C33"], home: "small" },
  { id: "habits", name: "Habit Garden", short: "Habits", about: "Every habit you tick grows a flower.", stage: ["#DAF1C6", "#1C3114"], home: "small" },
  { id: "todo", name: "To-do Receipt", short: "To-do", about: "Your list printed as a bill. Tick it down to zero.", stage: ["#FAD8E5", "#38162A"], home: "medium" },
];
const SIZES = { small: ["Small", 162, 162], medium: ["Medium", 342, 162], large: ["Large", 342, 358], extraLarge: ["Tall", 342, 554], extraWide: ["iPad", 742, 358], lock: ["Lock Screen", 340, 330] };
const MINUTE = 60000, DAY = 24 * 60 * MINUTE, $ = id => document.getElementById(id), root = document.documentElement;
const query = new URLSearchParams(location.search), embed = query.has("embed"), KEY = "daily-monster-1";

// What a visitor logs is kept in this browser.
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* no storage: start fresh */ }
const ui = { view: query.get("view") === "all" ? "all" : "one", id: LIST.some(w => w.id === query.get("widget")) ? query.get("widget") : "steps", size: SIZES[query.get("size")] ? query.get("size") : "medium", mode: root.dataset.mode };
// The monster's look is shared by all widgets: the number of a friend, or the visitor's own [fur, head, eyes, marks]. The names are those in the widgets' code.
const FRIENDS = [["violet", "horns", "odd", "plain"], ["mint", "antennae", "one", "spots"], ["coral", "ears", "even", "stripes"], ["sky", "horns", "three", "spots"], ["honey", "ears", "odd", "spots"], ["pink", "antennae", "even", "plain"], ["teal", "ears", "one", "stripes"], ["plum", "horns", "even", "spots"]];
const DYES = { violet: "#7350FA", coral: "#F4604C", sky: "#2E9BEA", mint: "#22B07D", honey: "#F2A91E", pink: "#EE5CA5", teal: "#1AA3A8", plum: "#A33FC4" };
const PARTS = [["Head", [["horns", "Horns"], ["ears", "Ears"], ["antennae", "Antennae"]]], ["Eyes", [["odd", "Odd"], ["even", "Even"], ["one", "One"], ["three", "Three"]]], ["Marks", [["plain", "None"], ["spots", "Spots"], ["stripes", "Stripes"]]]];
const fits = l => Array.isArray(l) ? l.length === 4 && l[0] in DYES && PARTS.every(([, list], i) => list.some(([v]) => v === l[i + 1])) : Number.isInteger(l) && l >= 0 && l < FRIENDS.length;
let look = !embed && fits(saved.look) ? saved.look : 0;
const parts = () => (Array.isArray(look) ? look : FRIENDS[look]);
let ahead = 0;   // how far the visitor has moved the clock, in ms
const now = () => Date.now() + ahead;
const save = () => { if (embed) return; try { localStorage.setItem(KEY, JSON.stringify({ look, ...Object.fromEntries(LIST.map(w => [w.id, { state: w.state, settings: w.settings }])) })); } catch { /* full or blocked */ } };

const defaults = w => Object.fromEntries(Object.entries(w.code.settings ?? {}).map(([key, s]) => [key, s.default]));
const fresh = w => structuredClone(w.code.initialState ?? {});
const ctxOf = (w, family, width, height) => ({ state: Object.assign(w.state, { look }), settings: w.settings, family, width, height, now: now(), locale: "en-US", timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, units: { hours: 12, system: "us", temperature: "fahrenheit" }, process: "app", isPreview: false });

// A sample week. Today is the first entry of each list, then yesterday, and so on.
const today = () => { const d = new Date(now()); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY; };
const week = list => Object.fromEntries(list.map((v, i) => [today() - i, v]));
const SAMPLES = {
  steps: () => ({ log: week([6000, 8200, 10400, 5100, 9300, 10000, 7400]), adds: { day: 0, list: [] } }),
  water: () => ({ log: week([5, 8, 6, 7, 3, 8, 6]) }),
  sleep: () => ({ log: week([7, 6.5, 8, 8.5, 5, 7.5, 7]) }),
  mood: () => ({ log: week([4, 3, 5, 2, 4, 1, 3]) }),
  calories: () => ({ log: week([1250, 1850, 2100, 1500, 1950, 1700, 2000]), adds: { day: 0, list: [] } }),
  focus: () => ({ log: week([2, 3, 4, 1, 4, 2, 3]), run: null }),
  habits: w => { const names = String(w.settings.habits).split(",").map(s => s.trim()).filter(Boolean).slice(0, 6), of = names.length; return { log: week([[0, 1], [0, 1, 2, 3], [0, 2], [1], [0, 1, 3], [0, 1, 2, 3], [2, 3]].map(on => ({ done: names.filter((_, i) => on.includes(i)), of }))) }; },
  todo: w => ({ done: String(w.settings.text).split(",").map(s => s.trim()).slice(0, 2) }),
};

// Drawing. Each place that shows a widget is a view, and all of them are drawn again after a tap.
const views = new Set(), pages = {};
function view(holder, w, family, { scale = 1, inert = false } = {}) {
  const [, width, height] = SIZES[family], outer = document.createElement(inert ? "span" : "div"), el = document.createElement("div");
  outer.style.cssText = `display:block;width:${width * scale}px;height:${height * scale}px`;
  el.className = "widget"; el.style.cssText = `width:${width}px;height:${height}px;transform:scale(${scale})`;
  if (inert) { el.inert = true; el.setAttribute("aria-hidden", "true"); } else { el.setAttribute("role", "group"); el.setAttribute("aria-label", w.name); }
  outer.append(el); holder.append(outer);
  const v = { w, el, live: false, draw() { v.live = draw(el, w.code.render(ctxOf(w, family, width, height)), width, height, hooks(w, family)); } };
  views.add(v); v.draw();
  return v;
}
const hooks = (w, family, mode = ui.mode) => ({
  mode, now: now(), pages: Object.fromEntries(Object.entries(pages).filter(([k]) => k.startsWith(w.id + family)).map(([k, v]) => [k.slice((w.id + family + ".").length), v])),
  turn(id, page) { pages[w.id + family + "." + id] = page; redraw(w); },
  async act(name, args, from) {
    const host = from.closest(".widget"), rect = from.getBoundingClientRect(), won = reached(w), was = JSON.stringify(facts(w)), [, width, height] = SIZES[family], fur = () => DYES[parts()[0]];
    await w.code.actions[name](ctxOf(w, family, width, height), args ?? {});
    if (name === "dress") { wear(w.state.look); return react(host, rect, "dress", fur()); }
    const set = w.state.goal;   // a goal set on the goal screen moves the slider too
    if (set && w.code.settings?.dailyGoal) { w.settings.dailyGoal = set.n; w.state.goal = null; if (w === current()) settings(); }
    save(); redraw(w);
    if (!won && reached(w)) react(host, rect, "win", fur());
    else if (JSON.stringify(facts(w)) !== was) react(host, rect, BACK.has(name) || args?.by < 0 ? "back" : "add", fur());
  },
});
// What the visitor logged or set, without what only the drawing needs.
const facts = w => { const { beat, taps, look, page, seen, order, ...rest } = w.state; return [rest, w.settings.dailyGoal]; };
// When the monster has something to cheer about, and what counts as a step back.
const BACK = new Set(["undo", "less", "again"]), names = text => [...new Set(String(text).split(",").map(x => x.trim()).filter(Boolean))];
const reached = w => {
  const s = w.state, set = w.settings, day = s.log?.[today()];
  if (w.id === "todo") return names(set.text).every(x => s.done.includes(x));
  if (w.id === "habits") return !!day && day.done.length >= (s.goal?.n ?? names(set.habits).length);
  return w.id === "mood" ? day === 5 : w.id !== "calories" && day >= set.dailyGoal;
};
const redraw = w => { for (const v of views) if (!w || v.w === w) v.draw(); };
const drop = holder => { for (const v of views) if (holder.contains(v.el)) views.delete(v); holder.replaceChildren(); };

function lock(holder, w, scale) {
  const wrap = document.createElement("div"), parts = [["inline", 250, 22], ["circular", 58, 58], ["rectangular", 160, 58]];
  wrap.className = "lock"; wrap.style.zoom = scale;
  wrap.innerHTML = '<div class="slot"></div><div class="time"></div><div class="row"></div>';
  holder.append(wrap);
  const els = parts.map(([kind, width, height], i) => { const el = document.createElement("div"); el.className = "widget"; el.style.cssText = `width:${width}px;height:${height}px`; (i ? wrap.children[2] : wrap.children[0]).append(el); return [el, kind, width, height]; });
  const v = { w, el: wrap, live: false, draw() {
    wrap.children[1].textContent = new Date(now()).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/ [AP]M/, "");
    v.live = false;
    for (const [el, kind, width, height] of els) { const tree = nodes.ZStack({ maxWidth: "infinity", maxHeight: "infinity" }, w.code.lockScreen[kind](ctxOf(w, kind, width, height))); v.live = draw(el, tree, width, height, { ...hooks(w, kind, "dark"), color: "#FFFFFF" }) || v.live; }
  } };
  views.add(v); v.draw();
}

// The page
const button = (text, on, pressed) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.onclick = on; if (pressed !== undefined) b.setAttribute("aria-pressed", pressed); return b; };
const choices = (el, list, value, pick) => { if (!el.children.length) el.append(...list.map(([v, text]) => { const b = button(text, () => pick(v), false); b.dataset.v = v; return b; })); for (const b of el.children) b.setAttribute("aria-pressed", b.dataset.v === value); };
const current = () => LIST.find(w => w.id === ui.id);
const remember = () => { const q = new URLSearchParams({ widget: ui.id, size: ui.size, mode: ui.mode }); if (ui.view === "all") q.set("view", "all"); if (embed) q.set("embed", ""); history.replaceState(null, "", "?" + q); };

function stage() {
  const w = current(), fit = $("fit"), room = $("stage"), [, width, height] = SIZES[ui.size], pad = embed ? 0 : innerWidth < 700 ? 32 : 72;
  const scale = Math.min((room.clientWidth - pad) / width, (Math.min(room.clientHeight, embed ? 1e4 : 640) - pad) / height, embed ? 3 : 1.7);
  drop(fit);
  room.style.setProperty("--stage", w.stage[ui.mode === "dark" ? 1 : 0]);
  if (ui.size === "lock") lock(fit, w, Math.min(1.4, scale)); else view(fit, w, ui.size, { scale });
}
function picker() {
  const el = $("picker"); drop(el);
  for (const w of LIST) {
    const b = button("", () => { ui.id = w.id; paint(); }), thumb = document.createElement("span");
    thumb.className = "thumb"; b.append(thumb, w.short); el.append(b); b.dataset.v = w.id;
    view(thumb, w, "small", { scale: (innerWidth <= 960 ? 84 : 104) / 162, inert: true });
  }
}
function settings() {
  const w = current(), el = $("settings"); el.replaceChildren();
  const entries = Object.entries(w.code.settings ?? {});
  if (!entries.length) return;
  for (const [key, s] of entries) {
    const label = document.createElement("label"), head = document.createElement("span"), change = v => { w.settings[key] = v; save(); redraw(w); };
    label.className = "set"; head.textContent = s.title; label.append(head);
    if (s.type === "number") {
      const input = Object.assign(document.createElement("input"), { type: "range", min: s.min, max: s.max, step: s.step, value: w.settings[key] }), out = document.createElement("output");
      const show = () => { out.textContent = Number(input.value).toLocaleString("en-US"); };
      input.oninput = () => { show(); change(Number(input.value)); }; show(); head.append(out); label.append(input);
    } else if (s.type === "list") {
      const select = document.createElement("select"); select.append(...s.choices.map(c => new Option(c, c, false, c === w.settings[key]))); select.onchange = () => change(select.value); label.append(select);
    } else { const input = Object.assign(document.createElement("input"), { type: "text", maxLength: 100, value: w.settings[key] }); input.oninput = () => change(input.value); label.append(input); }
    el.append(label);
  }
}
function wear(next) { look = next; $("lookNote").textContent = ""; save(); redraw(); maker(); }
function maker() {
  const el = $("look"), [fur, ...rest] = parts(), set = (i, v) => { const l = [...parts()]; l[i] = v; wear(l); };
  if (!el.children.length) {
    const group = (name, cls) => { const box = document.createElement("div"), h = document.createElement("h4"), g = document.createElement("div"); h.textContent = name; g.className = cls; g.setAttribute("role", "group"); g.setAttribute("aria-label", name); box.append(h, g); el.append(box); return g; };
    const dyes = group("Color", "dyes");
    for (const [name, hex] of Object.entries(DYES)) { const b = button("", () => set(0, name), false); b.dataset.v = name; b.setAttribute("aria-label", name); b.title = name; b.style.setProperty("--dye", hex); dyes.append(b); }
    PARTS.forEach(([name, list], i) => choices(group(name, "seg"), list, "", v => set(i + 1, v)));
    const any = list => list[Math.floor(Math.random() * list.length)];
    $("lookActs").append(button("Surprise me", () => { let l; do l = [any(Object.keys(DYES)), ...PARTS.map(([, list]) => any(list)[0])]; while (l.join() === parts().join()); wear(l); }), button("Copy for my iPhone", async () => {
      const [a, b, c, d] = parts(), text = `Make the monster on all my iPhone widgets: ${a}, ${b}, ${c} ${c === "one" ? "eye" : "eyes"}, ${d === "plain" ? "no marks" : d}.`;
      try { await navigator.clipboard.writeText(text); $("lookNote").textContent = "Copied. Paste it to Claude to put this monster on your widgets."; } catch { $("lookNote").textContent = "Send this to Claude: " + text; }
    }));
  }
  [fur, ...rest].forEach((v, i) => { for (const b of el.children[i].lastChild.children) b.setAttribute("aria-pressed", b.dataset.v === v); });
}
function moments() {
  const w = current(), el = $("moments"), shift = ms => { ahead += ms; redraw(); clock(); };
  el.replaceChildren(button(w.id === "todo" ? "Tick two off" : "Fill a week", () => { w.state = SAMPLES[w.id](w); save(); redraw(w); }), button("Start over", () => { w.state = fresh(w); save(); redraw(w); }));
  if (w.id !== "mood" && w.id !== "calories") el.append(button("Reach the goal", () => {
    const g = w.settings.dailyGoal, list = names(w.settings.habits ?? w.settings.text ?? "");
    Object.assign(w.state, { page: null, seen: null }, w.id === "todo" ? { done: list } : { log: { ...w.state.log, [today()]: w.id === "habits" ? { done: list, of: list.length } : g } }, w.id === "focus" ? { run: null } : {});
    save(); redraw(w); react($("fit").querySelector(".widget"), $("fit").getBoundingClientRect(), "win", DYES[parts()[0]]);
  }), button(w.id === "sleep" ? "Short night" : "Evening, not done", () => {
    const { [today()]: _, ...log } = w.state.log ?? {}, at = new Date(now());
    Object.assign(w.state, { page: null, seen: null }, w.id === "todo" ? { done: [] } : { log: w.id === "sleep" ? { ...log, [today()]: 3 } : log }, w.id === "focus" ? { run: null } : {});
    save(); if (w.id === "sleep") return redraw(w);
    at.setHours(20, 5, 0, 0); ahead = at - Date.now(); redraw(); clock();
  }));
  if (w.id === "focus") el.append(button("Skip 5 minutes", () => shift(5 * MINUTE)));
  if (w.id !== "todo") el.append(button("Next day", () => shift(DAY)));
}
function clock() {
  $("clock").replaceChildren();
  if (!ahead) return;
  const back = button("Back to now", () => {
    ahead = 0;
    const focus = LIST.find(w => w.id === "focus");
    if (focus.state.run?.start > now()) { focus.state.run = null; save(); }   // it was started on a day that has not come yet
    redraw(); clock();
  });
  back.style.cssText = "padding:0;border:0;background:none;font-weight:700;text-decoration:underline;min-height:32px";
  $("clock").append("The widgets think it is " + new Date(now()).toLocaleString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit" }) + ". ", back);
}
function home() { const el = $("home"), k = Math.min(1, (innerWidth - 40) / 342); drop(el); el.style.setProperty("--k", k); for (const w of LIST) view(el, w, w.home, { scale: k }); }

function paint() {
  const w = current();
  root.dataset.mode = ui.mode;
  $("one").hidden = ui.view !== "one"; $("all").hidden = ui.view !== "all";
  choices($("view"), [["one", "One by one"], ["all", "All together"]], ui.view, v => { ui.view = v; paint(); });
  choices($("size"), Object.entries(SIZES).map(([k, [text]]) => [k, text]), ui.size, v => { ui.size = v; paint(); });
  choices($("mode"), [["light", "Light"], ["dark", "Dark"]], ui.mode, v => { ui.mode = v; paint(); });
  remember();
  if (ui.view === "all") { drop($("fit")); home(); return; }
  drop($("home"));
  $("name").textContent = w.name; $("about").textContent = w.about;
  for (const b of $("picker").children) b.setAttribute("aria-current", b.dataset.v === ui.id);
  const on = $("picker").querySelector('[aria-current="true"]');
  if (on) $("picker").scrollTo({ left: on.offsetLeft - $("picker").offsetLeft - 40 });
  stage(); maker(); settings(); moments(); clock();
  for (const v of views) if (v.w && $("picker").contains(v.el)) v.draw();
}

// The font may take its time: draw without it after a moment, and measure the words again when it is there.
const font = Promise.all(["400", "600", "700"].map(n => document.fonts.load(n + " 20px Nunito"))).then(() => { forgetFonts(); redraw(); }, () => {});
const needed = embed && ui.view === "one" ? [current()] : LIST;
await Promise.all([Promise.race([font, new Promise(r => setTimeout(r, 400))]), ...needed.map(async w => {
  w.code = (await import(`./widgets/${w.id}.js`)).default(nodes);
  const old = embed ? undefined : saved[w.id];
  w.settings = { ...defaults(w), ...old?.settings };
  w.state = old?.state ?? SAMPLES[w.id](w);
})]);
if (!embed) picker();
paint();
let wide = innerWidth;
addEventListener("resize", () => { if (innerWidth === wide && !embed) return; wide = innerWidth; if (!embed) picker(); paint(); });
setInterval(() => { for (const v of views) if (v.live) v.draw(); }, 1000);
