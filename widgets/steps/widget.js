// Stair climber: ten stairs are the daily goal, and a small blob stands on the stair you have reached.
const P = (light, dark) => ({ light, dark });
const SKY = P("#EDFFF6", "#1A473D"), GROUND = P("#B4E8D0", "#0B231E"), INK = P("#123B33", "#EAFBF3"), SOFT = P("#123B33D9", "#EAFBF3C0");
const STAIR = "#FF6B5C";
// A stair has 3 faces: its front, the tread on top, and the riser at its left side.
const DONE = { front: ["#FF7D69", "#D8402F"], tread: "#FFC0B0", riser: "#B93426" };
const LEFTOVER = { front: [P("#5DBE97", "#4B9A85"), P("#2B8A64", "#1D5648")], tread: P("#F4FFFA", "#8CCDB9"), riser: P("#1F7452", "#174A3E") };
const PLATE = P("#FFFFFF", "#4A8F7D"), PLATE_LIP = P("#8CC4AB", "#24584B"), MAIN = P("#1B5447", "#F2FFF9"), MAIN_LIP = P("#08231D", "#8FC2AF");
const BAR = { linear: ["#FFA08F", "#FF6B5C", "#CC3D2E"], from: "leading", to: "trailing" }, DOT = { linear: [P("#C6F0DD", "#3F7F6E"), P("#6DBF9C", "#1D4D41")], from: "topLeading", to: "bottomTrailing" }, DOT_NOW = { linear: [P("#3E8572", "#FFFFFF"), P("#0C2B25", "#A9D6C5")], from: "topLeading", to: "bottomTrailing" };
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };

// Copy this line, and read values only by it: ctx.settings can be missing.
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));

// Dates, from start.js
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 2) => Array.from({ length: n + 1 }, (_, i) => STOPS.map(h => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, h).getTime() + 1000, state: {} }; })).flat().filter(e => e.at > now);

// Steps
const MAX = 99999;
const dayNow = ctx => dayOf(ctx.now, ctx.timeZone);
const today = ctx => ctx.state.log[dayNow(ctx)] ?? 0;
const goalOf = ctx => goalNow(ctx, settingsOf(ctx).dailyGoal);
const say = (ctx, n) => new Intl.NumberFormat(ctx.locale).format(n);
const lastAdds = ctx => (ctx.state.adds.day === dayNow(ctx) ? ctx.state.adds.list : []);

const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });

// DEPTH. Light falls from the top left. key: a raised button with a darker lip under its face. ball: a round, lit fill for bars and dots.
const lit = (...colors) => ({ linear: colors, from: "topLeading", to: "bottomTrailing" });
const down = (...colors) => ({ linear: colors, from: "top", to: "bottom" });
const key = (h, w, main, label) => ZStack({ align: "top", height: h, ...(w ? { width: w } : { maxWidth: "infinity" }) },
  Capsule({ fill: main ? MAIN_LIP : PLATE_LIP, height: h - 3, maxWidth: "infinity", offset: { x: 0, y: 3 } }),
  ZStack({ height: h - 3, maxWidth: "infinity", background: main ? MAIN : PLATE, clip: "capsule" }, label));

// The stairs from index a to b as solid blocks, seen a little from above. top(i): the y of the front edge of stair i. z: how deep a tread is.
function flight(a, b, w, h, top, z, look, more) {
  if (a >= b) return null;
  const sw = w / 10, at = (x, y) => [Math.max(0, x) / w, y / h], front = [["M", ...at(a * sw, h)]], treads = [], risers = [];
  for (let i = a; i < b; i++) {
    const x = i * sw, y = top(i), low = i ? top(i - 1) : y;
    front.push(["L", ...at(x, y)], ["L", ...at(x + sw, y)]);
    treads.push(["M", ...at(x, y)], ["L", ...at(x + sw, y)], ["L", ...at(x + sw - z, y - z)], ["L", ...at(x - z, y - z)], ["Z"]);
    if (i) risers.push(["M", ...at(x, y)], ["L", ...at(x, low)], ["L", ...at(x - z, low - z)], ["L", ...at(x - z, y - z)], ["Z"]);
  }
  front.push(["L", ...at(b * sw, h)], ["Z"]);
  const face = (d, fill) => (d.length ? Path({ d, width: w, height: h, fill }) : null);
  return ZStack({ align: "topLeading", width: w, height: h, ...more }, face(treads, look.tread), face(risers, look.riser), face(front, down(...look.front)));
}

// The monster: horns, odd eyes, one tooth. All in a box of s x s, feet at the bottom.
// beat: 0 or 1, so each tap swaps its feet and arms.
const HORN = "#FFE7BF", SUN = "#FFC62E", SUN_LOW = "#E08A00", MOUTH = "#2A0F5C", ROSE = "#FF7F9E";

// MOTION. iOS moves a widget only at a tap. Each tap adds a beat: the monster tips over to its other side, and the icon that was tapped bounces.
let BEAT = 0, TAPS = {};
const tapOf = (action, a) => action + (a?.part ?? a?.by ?? ""), spring = () => ({ curve: "bouncy", duration: 0.6, value: BEAT }), bounce = (action, a) => ({ effect: { value: TAPS[tapOf(action, a)] ?? 0 } });
const lively = widget => {
  const { render, actions } = widget;
  for (const [name, run] of Object.entries(actions)) actions[name] = (ctx, a) => { const taps = ctx.state.taps ?? {}, id = tapOf(name, a); ctx.state.beat = ((ctx.state.beat ?? 0) + 1) % 1000; ctx.state.taps = { ...taps, [id]: ((taps[id] ?? 0) + 1) % 1000 }; const back = run(ctx, a); if (GOAL.hit && !GOAL.hit(ctx, dayNow(ctx))) ctx.state.seen = null; return back; };
  widget.render = ctx => { BEAT = ctx.state.beat ?? 0; TAPS = ctx.state.taps ?? {}; TINY = false; const page = screens(ctx); if (page) return page; TINY = ctx.family === "small"; return render(ctx); };
  return widget;
};

// THE MONSTER'S LOOK: [fur, head, eyes, marks]. A tap on it brings the next friend. MINE, if set, is the person's own and comes first.
const FURS = { violet: ["#B7A5FF", "#7350FA", "#4320C4"], coral: ["#FFB7A6", "#F4604C", "#B02A1C"], sky: ["#A9E0FF", "#2E9BEA", "#0F5CA8"], mint: ["#A8F0CC", "#22B07D", "#0B6E4C"], honey: ["#FFE59A", "#F2A91E", "#B36A00"], pink: ["#FFC1E0", "#EE5CA5", "#A8246B"], teal: ["#9DEBEA", "#1AA3A8", "#08626B"], plum: ["#E3A6F5", "#A33FC4", "#641A80"] };
const MINE = null, FRIENDS = [["violet", "horns", "odd", "plain"], ["mint", "antennae", "one", "spots"], ["coral", "ears", "even", "stripes"], ["sky", "horns", "three", "spots"], ["honey", "ears", "odd", "spots"], ["pink", "antennae", "even", "plain"], ["teal", "ears", "one", "stripes"], ["plum", "horns", "even", "spots"]];
const ALL = MINE ? [MINE, ...FRIENDS] : FRIENDS, lookOf = ctx => { const l = ctx.state.look; return Array.isArray(l) ? l : ALL[(l ?? 0) % ALL.length]; };
const dress = ctx => { const l = ctx.state.look; ctx.state.look = Array.isArray(l) ? 0 : ((l ?? 0) + 1) % ALL.length; };
const EYES = { odd: [[0.39, 0.42, 0.28], [0.65, 0.4, 0.22]], even: [[0.38, 0.41, 0.25], [0.64, 0.41, 0.25]], one: [[0.51, 0.42, 0.32]], three: [[0.31, 0.43, 0.18], [0.51, 0.4, 0.22], [0.72, 0.43, 0.18]] };
const headOf = (head, high, low, { at, pen, oval }) => head === "ears" ? [oval(0.23, 0.2, 0.26, 0.26, low), oval(0.77, 0.2, 0.26, 0.26, low), oval(0.23, 0.2, 0.14, 0.14, ROSE), oval(0.77, 0.2, 0.14, 0.14, ROSE)]
  : head === "antennae" ? [at([["M", 0.33, 0.28], ["Q", 0.26, 0.14, 0.15, 0.1], ["M", 0.67, 0.28], ["Q", 0.74, 0.14, 0.85, 0.1]], pen(low, 0.055)), oval(0.14, 0.09, 0.14, 0.14, SUN), oval(0.86, 0.09, 0.14, 0.14, SUN)]
  : at([["M", 0.25, 0.34], ["Q", 0.13, 0.16, 0.17, 0.02], ["Q", 0.35, 0.06, 0.45, 0.2], ["Z"], ["M", 0.75, 0.34], ["Q", 0.87, 0.16, 0.83, 0.02], ["Q", 0.65, 0.06, 0.55, 0.2], ["Z"]], { fill: down(HORN, "#E9A94F") });
const marksOf = (marks, low, { at, pen, oval }) => marks === "spots" ? [[0.25, 0.72, 0.1], [0.36, 0.83, 0.07], [0.79, 0.71, 0.08], [0.69, 0.82, 0.1]].map(([x, y, d]) => oval(x, y, d, d, low, { opacity: 0.45 }))
  : marks === "stripes" ? at([["M", 0.17, 0.68], ["Q", 0.24, 0.71, 0.3, 0.68], ["M", 0.2, 0.77], ["Q", 0.27, 0.8, 0.33, 0.77], ["M", 0.83, 0.68], ["Q", 0.76, 0.71, 0.7, 0.68], ["M", 0.8, 0.77], ["Q", 0.73, 0.8, 0.67, 0.77]], { ...pen(low, 0.04), opacity: 0.6 }) : null;
// EMOTIONS. The face follows how far the day is and how much is done: ready, cheerful, thrilled, worried, sad, at the goal happy. tilt: how the lids of an eye slope.
const STOPS = [0, 7, 15, 20];   // the hours at which it looks again
const hourOf = ctx => +formatOf("en-US", { hour: "numeric", hourCycle: "h23", timeZone: ctx.timeZone }).format(new Date(ctx.now)) % 24;
const feel = (ctx, part) => { const h = hourOf(ctx); return part >= 1 ? "party" : part >= 0.8 ? "thrilled" : h >= 20 && part < 0.5 ? "sad" : h >= 15 && part < 0.35 ? "worried" : part > 0 ? (part >= 0.4 ? "cheerful" : "curious") : h < 7 ? "asleep" : "curious"; };
const SAYS = { asleep: "asleep", curious: "ready", cheerful: "cheerful", thrilled: "thrilled", keen: "determined", worried: "worried", sad: "sad", drowsy: "tired", party: "cheering", star: "starry-eyed" };
const ARMS_OF = mood => (mood === "party" || mood === "star" ? "up" : mood === "sad" || mood === "asleep" ? "rest" : "wave");
function faceOf(mood, eyes, { at, pen, oval }, fur, ink = "#FFFFFF") {
  const low = mood === "sad", blue = low || mood === "worried", keen = mood === "keen", up = { curious: 0.16, worried: 0.12, sad: -0.13 }[mood] ?? 0.02;
  const eye = ([x, y, d]) => {
    if (mood === "asleep") return at([["M", x - d * 0.4, y], ["Q", x, y + d * 0.45, x + d * 0.4, y]], pen(ink, 0.05));
    if (mood === "party") return at([["M", x - d * 0.4, y + d * 0.2], ["Q", x, y - d * 0.6, x + d * 0.4, y + d * 0.2]], pen(ink, 0.06));
    if (mood === "star") return [oval(x, y, d * 1.12, d * 1.12, "#FFFFFF"), at([...Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = d * (i % 2 ? 0.24 : 0.5); return [i ? "L" : "M", x + Math.cos(a) * r, y + Math.sin(a) * r]; }), ["Z"]], { fill: down("#FFC62E", "#F08A00") })];
    const side = Math.abs(x - 0.51) < 0.04 ? 0 : x < 0.5 ? -1 : 1, lean = blue ? side * 24 : keen ? -side * 10 : 0, [from, to] = mood === "drowsy" ? [180, 360] : low ? [193, 347] : keen ? [218, 322] : [208, 332];
    return [oval(x, y, d, d, "#FFFFFF"), oval(x + d * (blue ? 0.04 : 0.14), y - d * up, d * 0.56, d * 0.56, "#1B1050"), oval(x + d * (blue ? 0.14 : 0.24), y - d * (up + 0.12), d * 0.2, d * 0.2, "#FFFFFF"),
      blue || keen || mood === "drowsy" ? at([["A", x, y, d * 0.54, from + lean, to + lean], ["Z"]], { fill: fur }) : null];
  };
  const open = ["party", "star", "thrilled", "cheerful"].includes(mood);
  return [(EYES[eyes] ?? EYES.odd).map(eye), low ? oval(0.27, 0.58, 0.075, 0.13, "#9FE0FF") : mood === "worried" ? oval(0.84, 0.36, 0.075, 0.12, "#9FE0FF") : null,
    open ? [at([["M", 0.35, 0.6], ["Q", 0.52, 0.65, 0.69, 0.58], ["Q", 0.67, 0.81, 0.52, 0.81], ["Q", 0.38, 0.81, 0.35, 0.6], ["Z"]], { fill: MOUTH }), oval(0.53, 0.755, 0.18, 0.08, ROSE)]
      : at(low ? [["M", 0.4, 0.73], ["Q", 0.53, 0.59, 0.66, 0.72]] : mood === "worried" ? [["M", 0.38, 0.68], ["Q", 0.43, 0.61, 0.48, 0.67], ["Q", 0.53, 0.74, 0.58, 0.67], ["Q", 0.63, 0.61, 0.68, 0.67]] : [["M", 0.36, 0.6], ["Q", 0.53, 0.8, 0.7, 0.58]], pen(MOUTH, 0.055)),
    blue ? null : at(open ? [["M", 0.43, 0.615], ["L", 0.53, 0.625], ["L", 0.485, 0.715], ["Z"]] : [["M", 0.43, 0.665], ["L", 0.53, 0.69], ["L", 0.475, 0.765], ["Z"]], { fill: "#FFFFFF" })];
}
// All of the monster is a button, 36 or more a side.
let TINY = false;   // small: the number is the button, and the monster changes on the goal screen
const touch = (s, art) => { if (TINY) return ZStack({ width: s, height: s, rotation: BEAT % 2 ? 3 : 0, animation: spring() }, art); const d = Math.max(36, s); return Button({ action: "dress", label: "Change the monster", width: d, height: d, offset: { x: (s - d) / 2, y: (s - d) / 2 } }, ZStack({ width: d, height: d, rotation: BEAT ? (BEAT % 2 ? 5 : -5) : 0, animation: spring() }, art)); };
function monster(ctx, s, mood, beat) {
  const [fur, head, eyes, marks] = lookOf(ctx), [FUR_HIGH, FUR, FUR_LOW] = FURS[fur] ?? FURS.violet;
  const at = (d, paint) => Path({ d, width: s, height: s, ...paint }), pen = (color, w) => ({ stroke: color, lineWidth: Math.max(1, s * w), lineCap: "round" });
  const oval = (x, y, w, h, fill, o) => Ellipse({ fill, width: s * w, height: s * h, offset: { x: s * (x - w / 2), y: s * (y - h / 2) }, ...o });
  const party = mood === "party" || mood === "star", asleep = mood === "asleep" || mood === "sad", fine = s >= 30;
  const arms = asleep ? [["M", 0.2, 0.6], ["L", 0.1, 0.74], ["M", 0.8, 0.6], ["L", 0.9, 0.74]] : party ? [["M", 0.2, 0.55], ["L", 0.07, 0.26], ["M", 0.8, 0.55], ["L", 0.93, 0.26]]
    : beat ? [["M", 0.2, 0.58], ["L", 0.07, 0.72], ["M", 0.8, 0.58], ["L", 0.94, 0.44]] : [["M", 0.2, 0.58], ["L", 0.07, 0.44], ["M", 0.8, 0.58], ["L", 0.94, 0.7]];
  const feet = asleep || party ? [[0.35, 1], [0.65, 1]] : beat ? [[0.3, 1], [0.72, 0.94]] : [[0.32, 0.94], [0.68, 1]];
  return touch(s, ZStack({ id: [fur, head, eyes, marks].join("-"), transition: "scale", align: "topLeading", width: s, height: s, label: "Monster, " + SAYS[mood] },
    // The tails of the headband fly behind it.
    at([["M", 0.22, 0.27], ["L", 0.02, 0.17], ["L", 0.06, 0.27], ["L", 0.01, 0.37], ["Z"]], { fill: SUN_LOW }),
    at(arms, pen(FUR_LOW, 0.1)),
    at(feet.flatMap(([x, y], i) => [["M", i ? 0.62 : 0.38, 0.78], ["L", x, y - 0.06]]), pen(FUR_LOW, 0.11)),
    feet.map(([x, y]) => Capsule({ fill: down(SUN, SUN_LOW), width: s * 0.23, height: s * 0.12, offset: { x: s * (x - 0.09), y: s * (y - 0.12) } })),
    headOf(head, FUR_HIGH, FUR_LOW, { at, pen, oval }),
    at([["M", 0.5, 0.13], ["C", 0.74, 0.13, 0.82, 0.32, 0.85, 0.56], ["C", 0.88, 0.8, 0.7, 0.88, 0.5, 0.88], ["C", 0.3, 0.88, 0.12, 0.8, 0.15, 0.56], ["C", 0.18, 0.32, 0.26, 0.13, 0.5, 0.13], ["Z"]], { fill: lit(FUR_HIGH, FUR, FUR_LOW) }),
    fine ? marksOf(marks, FUR_LOW, { at, pen, oval }) : null,
    fine ? [oval(0.5, 0.79, 0.4, 0.15, "#FFFFFF", { opacity: 0.2 }), oval(0.23, 0.6, 0.11, 0.07, ROSE, { opacity: 0.85 }), oval(0.79, 0.58, 0.1, 0.07, ROSE, { opacity: 0.85 })] : null,
    at([["M", 0.235, 0.275], ["Q", 0.5, 0.175, 0.765, 0.275]], { ...pen(SUN, 0.085), lineCap: "butt" }),
    faceOf(mood, eyes, { at, pen, oval }, FUR)));
}

// Stairs and climber. first: the y of the lowest stair. rise: how much each one is higher. h: the y where they end.
function scene(ctx, w, h, first, rise, size) {
  const n = today(ctx), goal = goalOf(ctx), k = Math.min(10, Math.floor((n * 10) / goal)), top = i => first - i * rise, at = Math.max(0, k - 1), sw = w / 10;
  const z = Math.min(sw * 0.3, size * 0.24), mid = at * sw + sw / 2 - z / 2, x = Math.min(w - size - 14, Math.max(16, mid - size / 2)), y = top(at) - z * 0.4;
  return ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading" },
    flight(k, 10, w, h, top, z, LEFTOVER, { opacity: 0.6 }), flight(0, k, w, h, top, z, DONE, { accentable: true }),
    Ellipse({ fill: "#1A0E2E", opacity: 0.28, width: size * 0.6, height: size * 0.14, offset: { x: x + size * 0.24, y: y - size * 0.08 } }),
    Group({ offset: { x, y: y - size }, animation: spring() }, monster(ctx, size, feel(ctx, n / goal), lastAdds(ctx).length % 2)));
}

const more = d => Icon("caret-right", { font: d, weight: "bold", color: SOFT, label: "Change the goal" });
const aimed = (value, line) => TINY ? Button({ action: "aim" }, VStack({ align: "leading", spacing: 0 }, value, HStack({ spacing: 2 }, line, more(13)))) : VStack({ align: "leading", spacing: 0 }, Button({ action: "aim" }, HStack({ spacing: 2 }, value, more(17))), line);
function hero(ctx, font, small) {
  const n = today(ctx), goal = goalOf(ctx);
  const line = n === 0 ? "steps to go" : n >= goal ? "Goal reached" : small ? "steps today" : "of " + say(ctx, goal) + " steps";
  return aimed(t(say(ctx, n || goal), font, "bold", { contentTransition: "numericText", accentable: true }), t(line, small || ctx.family === "medium" ? 13 : 15, "semibold", { color: SOFT }));
}

const undo = (ctx, d) => Button({ action: "undo", hidden: lastAdds(ctx).length === 0 },
  key(d, d, false, Icon("arrow-bend-up-left", { ...bounce("undo"), label: "Undo", font: 17, weight: "semibold", color: INK })));
const adder = (ctx, part, main, o) => {
  const n = Math.round(settingsOf(ctx).quickAddAmount * part);
  return Button({ action: "add", args: { part } }, key(o.height, o.width, main, t("+" + say(ctx, n), 15, "bold", { label: "Add " + say(ctx, n) + " steps", color: main ? GROUND : INK })));
};
const bar = (ctx, h, wide) => HStack({ spacing: 8 }, undo(ctx, h),
  adder(ctx, 0.1, false, wide ? { height: h, width: 92 } : { height: h, width: 64 }), adder(ctx, 1, true, wide ? { height: h, maxWidth: "infinity" } : { height: h, width: 84 }));

// The last 7 days: a bar grows out of its dot and is full at the goal.
function week(ctx, h, w) {
  const now = dayNow(ctx), goal = goalOf(ctx);
  return HStack({ spacing: 0 }, Array.from({ length: 7 }, (_, i) => {
    const day = now - 6 + i, got = ctx.state.log[day] ?? 0, isToday = i === 6;
    return [i ? Spacer({ minLength: 0 }) : null, VStack({ spacing: 6, width: 32 },
      ZStack({ align: "bottom", width: w, height: h, frameAlign: "bottom" }, Capsule({ width: w, height: Math.max(w, h * Math.min(1, got / goal)), fill: got > 0 ? BAR : isToday ? DOT_NOW : DOT })),
      t(sayDay(day, ctx.locale, { weekday: "narrow" }), 13, isToday ? "bold" : "regular", { color: isToday ? INK : SOFT, label: sayDay(day, ctx.locale, { weekday: "long" }) + ", " + say(ctx, got) + " steps" }))];
  }));
}
function facts(ctx) {
  const now = dayNow(ctx), goal = goalOf(ctx), hit = Array.from({ length: 7 }, (_, i) => ctx.state.log[now - i] ?? 0).filter(v => v >= goal).length;
  return HStack({ spacing: 8 }, t("1 stair is " + say(ctx, Math.round(goal / 10)) + " steps", 15, "regular", { ...LEFT, color: SOFT }),
    t(hit + " of 7 goal days", 15, "semibold"));
}
const head = s => t(s, 17, "semibold", LEFT);

// THE GOAL SCREEN AND THE SUCCESS SCREEN. Each takes the whole widget. A tap on the big number opens the goal. Success comes once a day, when the goal is reached.
const badge = (r, cx, cy) => { const at = (a, k) => [0.5 + Math.cos(a) * k / 2, 0.5 + Math.sin(a) * k / 2], n = 18; return Path({ id: "badge", transition: "scale", d: [...Array.from({ length: n * 2 }, (_, i) => [i ? "L" : "M", ...at(i * Math.PI / n, i % 2 ? 0.84 : 1)]), ["Z"]], width: r * 2, height: r * 2, offset: { x: cx - r, y: cy - r }, fill: down("#FFE27A", "#FFB52E"), opacity: 0.85 }); };
const CONFETTI = [[-0.2, -0.3, 0], [-0.75, -0.12, 1], [-0.35, 0.12, 2], [-0.95, 0.24, 3], [-0.1, 0.36, 4], [0.25, -0.34, 3], [0.8, -0.2, 4], [0.45, 0.02, 1], [0.95, 0.16, 0], [0.15, 0.32, 2]], PARTY = ["#F4604C", "#FFC62E", "#2E9BEA", "#22B07D", "#EE5CA5"];
const paper = (s, room, cx, cy) => CONFETTI.map(([x, y, c], i) => { const d = Math.max(4, s * 0.06), long = i % 2 ? 1.8 : 1; return RoundedRectangle({ id: "bit" + i, transition: "scale", radius: i % 2 ? 1.5 : d / 2, fill: PARTY[c], width: d, height: d * long, rotation: i % 2 ? 25 + i * 20 : 0, offset: { x: cx + Math.sign(x) * (s * 0.56 + Math.abs(x) * room) - d / 2, y: cy + y * s - d / 2 } }); });
// lines: 3 texts by size. o: mood, party, controls(h) as a row, more under the texts.
function screen(ctx, o) {
  const f = ctx.family, W = ctx.width, H = ctx.height, half = Math.round(W / 2), [s, cx, cy, room, R] = { small: o.party ? [50, W / 2, 82, 26, 0] : [36, W - 34, 84, 0], medium: [88, 78, 82, 12, 62], large: [124, W / 2, 92, 60, 76], extraLarge: [200, W / 2, 158, 30, 126], extraWide: [220, half / 2 + 8, 180, 44, 150] }[f];
  const mid = f === "large" || f === "extraLarge", x = f === "medium" ? 148 : f === "extraWide" ? half + 24 : 20, y = { small: 20, medium: 20, large: 182, extraLarge: 298, extraWide: 72 }[f], h = f === "small" || f === "medium" ? 36 : 40, words = o.lines(f);
  return ZStack({ containerBackground: { linear: [SKY, GROUND], from: "top", to: "bottom" }, tint: GOAL.tint, color: INK, design: "rounded", fullBleed: true, padding: 0, align: "topLeading", ...FULL, frameAlign: "topLeading" },
    o.party ? [R ? badge(R, cx, cy) : null, paper(s, room, cx, cy)] : null,
    Ellipse({ fill: "#1A0E2E", opacity: 0.22, width: s * 0.7, height: s * 0.13, offset: { x: cx - s * 0.35, y: cy + s * 0.43 } }),
    Group({ offset: { x: cx - s / 2, y: cy - s / 2 }, animation: spring() }, GOAL.mon(ctx, s, o.mood)),
    Group({ offset: { x, y } }, VStack({ align: mid ? "center" : "leading", spacing: 0, width: W - x - 20 }, words, o.more && (f === "extraLarge" || f === "extraWide") ? o.more(f) : null)),
    Group({ offset: { x: x - 4, y: H - h - 16 } }, HStack({ spacing: 8, width: W - x - 12, height: h }, o.controls(h, f))));
}
const press = (action, args, label, h, w, main, kid, hidden) => Button({ action, args, label, hidden }, key(h, w, main, kid));
const mark = (icon, action, args, main) => Icon(icon, { ...bounce(action, args), font: 17, weight: "bold", color: main ? GROUND : INK });
const goalNow = (ctx, base) => { const g = ctx.state.goal; return g && g.from === base ? g.n : base; };   // a goal set here counts until Edit Widget changes it
const aim = ctx => { ctx.state.page = "goal"; }, close = ctx => { ctx.state.page = null; };
const setGoal = (ctx, a) => { const { base, min, max, step } = GOAL.range(ctx); ctx.state.goal = { from: base, n: Math.min(max, Math.max(min, GOAL.of(ctx) + a.by * step)) }; };
const keep = ctx => { ctx.state.seen = dayNow(ctx); };
const streak = ctx => { let n = 0; while (n < 90 && GOAL.hit(ctx, dayNow(ctx) - n)) n++; return n; };
const seven = ctx => HStack({ spacing: 8, padding: { top: 14 } }, Array.from({ length: 7 }, (_, i) => { const day = dayNow(ctx) - 6 + i, on = GOAL.hit(ctx, day); return VStack({ spacing: 4 }, ZStack({ width: 26, height: 26 }, Circle({ width: 26, height: 26, fill: on ? down("#FFD75E", "#F5A300") : DOT }), on ? Icon("check", { font: 13, weight: "bold", color: "#4A2A00", label: "Goal reached" }) : null), t(sayDay(day, ctx.locale, { weekday: "narrow" }), 13, i === 6 ? "bold" : "regular", { color: i === 6 ? INK : SOFT, label: sayDay(day, ctx.locale, { weekday: "long" }) })); }));
const SIZE = { small: [17, 13], medium: [20, 15], large: [34, 17], extraLarge: [34, 17], extraWide: [34, 17] };
function screens(ctx) {
  if (GOAL.of && ctx.state.page === "goal") {
    const n = GOAL.of(ctx), { min, max } = GOAL.range(ctx);
    return screen(ctx, { mood: "keen", lines: f => [t(GOAL.name, f === "small" ? 13 : SIZE[f][1], "semibold", { color: SOFT }), t(GOAL.value(ctx, n), f === "small" || f === "medium" ? 28 : 48, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7 }), t(GOAL.unit, SIZE[f][1], "semibold", { color: SOFT })],
      more: GOAL.hit && GOAL.days ? () => seven(ctx) : null,
      controls: (h, f) => [press("goal", { by: -1 }, "Lower goal", h, h, false, mark("minus", "goal", { by: -1 }), n <= min), press("goal", { by: 1 }, "Higher goal", h, h, false, mark("plus", "goal", { by: 1 }), n >= max), f === "small" ? Spacer({ minLength: 0 }) : null,
        press("close", undefined, "Close the goal", h, f === "small" ? h : 0, true, f === "small" ? mark("check", "close", undefined, true) : t("Done", 15, "bold", { color: GROUND }))] });
  }
  if (GOAL.win && GOAL.win(ctx) && ctx.state.seen !== dayNow(ctx)) {
    const run = GOAL.days ? streak(ctx) : 0, days = run + "-day streak";
    return screen(ctx, { party: true, mood: "star", lines: f => [t(GOAL.title, SIZE[f][0], "bold", { accentable: true, minScale: 0.7 }), t(f === "small" && run > 1 ? days : GOAL.did(ctx), SIZE[f][1], "semibold", { color: SOFT, minScale: 0.7 }), f !== "small" && run ? t(days, SIZE[f][1], "semibold", {}) : null],
      more: GOAL.days ? () => seven(ctx) : null, controls: h => press("keep", undefined, undefined, h, 0, true, t(GOAL.keep, 15, "bold", { color: GROUND })) });
  }
  return null;
}
const GOAL = { tint: STAIR, days: true, of: goalOf, range: ctx => ({ ...widget.settings.dailyGoal, base: settingsOf(ctx).dailyGoal }), value: say, unit: "steps a day", name: "Step goal", hit: (ctx, day) => (ctx.state.log[day] ?? 0) >= goalOf(ctx), win: ctx => today(ctx) >= goalOf(ctx), title: "Goal reached", did: ctx => say(ctx, today(ctx)) + " steps", keep: "Keep going", mon: (ctx, s, mood) => monster(ctx, s, mood, 0) };

widget = lively({
  layout: 2,
  settings: {
    dailyGoal: { title: "Daily goal", type: "number", min: 1000, max: 50000, step: 500, default: 10000 },
    quickAddAmount: { title: "Quick add amount", type: "number", min: 100, max: 5000, step: 100, default: 1000 },
  },
  initialState: { look: 0, page: null, goal: null, seen: null, log: {}, adds: { day: 0, list: [] } },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    dress, aim, close, goal: setGoal, keep, 
    add(ctx, args) {
      const day = dayNow(ctx), before = today(ctx), next = Math.min(MAX, before + Math.round(settingsOf(ctx).quickAddAmount * (args?.part ?? 1)));
      if (next === before) return;
      ctx.state.adds = { day, list: [...lastAdds(ctx), next - before].slice(-40) };
      ctx.state.log[day] = next;
      for (const key of Object.keys(ctx.state.log)) if (+key < day - 90) delete ctx.state.log[key];
    },
    undo(ctx) {
      const list = [...lastAdds(ctx)], day = dayNow(ctx);
      if (!list.length) return;
      ctx.state.log[day] = Math.max(0, today(ctx) - list.pop());
      ctx.state.adds = { day, list };
    },
  },
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, gap = Spacer({ minLength: 0 });
    const root = { containerBackground: { linear: [SKY, GROUND], from: "top", to: "bottom" }, tint: STAIR, color: INK, design: "rounded", fullBleed: true, padding: 0, align: "topLeading", ...FULL };
    const page = (...kids) => VStack({ align: "leading", spacing: 0, padding: 20, ...FULL, frameAlign: "topLeading" }, kids);
    if (f === "small") return ZStack(root, scene(ctx, W, H, 127, 5.1, 27),
      page(hero(ctx, 28, true), gap, HStack({ spacing: 8, margin: { trailing: -4, bottom: -4 } }, Spacer({ minLength: 0 }), undo(ctx, 36),
        Button({ action: "add", args: { part: 1 } }, key(36, 36, true, Icon("plus", { ...bounce("add", { part: 1 }), label: "Add " + say(ctx, settingsOf(ctx).quickAddAmount) + " steps", font: 17, weight: "bold", color: GROUND }))))));
    if (f === "medium") return ZStack(root, scene(ctx, W, H, 126, 8, 32),
      page(hero(ctx, 28), gap, HStack({ spacing: 0, margin: { trailing: -4, bottom: -4 } }, Spacer({ minLength: 0 }), bar(ctx, 36))));
    if (f === "extraWide") {
      const half = Math.round(W / 2);
      return ZStack(root, scene(ctx, half, H, 262, 17, 60), HStack({ spacing: 0, ...FULL },
        VStack({ align: "leading", spacing: 0, padding: 20, width: half, maxHeight: "infinity" }, hero(ctx, 48), gap, HStack({ spacing: 0, margin: { horizontal: -4, bottom: -4 }, maxWidth: "infinity" }, bar(ctx, 40, true))),
        VStack({ align: "leading", spacing: 0, padding: { top: 20, bottom: 20, trailing: 20, leading: 32 }, ...FULL }, head("Last 7 days"), gap, week(ctx, 160, 24), gap, facts(ctx))));
    }
    const big = f === "extraLarge", base = big ? 272 : 204;
    return ZStack(root, scene(ctx, W, base, base - 22, big ? 15 : 12, big ? 56 : 44),
      page(hero(ctx, big ? 48 : 34), gap, HStack({ spacing: 0, margin: { horizontal: -4 } }, bar(ctx, 40, true)), VStack({ align: "leading", spacing: 12, padding: { top: 20 }, maxWidth: "infinity" }, big ? [head("Last 7 days"), week(ctx, 96, 22), facts(ctx)] : week(ctx, 34, 14))));
  },
  lockScreen: {
    circular: ctx => Gauge({ value: Math.min(today(ctx), goalOf(ctx)), max: goalOf(ctx), valueLabel: today(ctx) < 1000 ? String(today(ctx)) : (Math.floor(today(ctx) / 100) / 10) + "K", label: "Steps", style: "circularCapacity" }),
    rectangular: ctx => VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" },
      HStack({ spacing: 4 }, Icon("person-simple-walk", { font: 14, style: "fill" }), Text("Steps", { font: 15, weight: "semibold" })),
      Text(say(ctx, today(ctx)) + " of " + say(ctx, goalOf(ctx)), { font: 15, lineLimit: 1, minScale: 0.6 }),
      Progress({ value: Math.min(today(ctx), goalOf(ctx)), total: goalOf(ctx) })),
    inline: ctx => Text(say(ctx, today(ctx)) + " steps today"),
  },
  control: ctx => ({ title: "Add steps", value: say(ctx, today(ctx)) + " steps", icon: "person-simple-walk", action: "add", args: { part: 1 } }),
  extraWide: ctx => widget.render(ctx),
});
