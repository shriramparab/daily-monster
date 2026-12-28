// Snack Stack: 1 of a set with the same violet monster.
const P = (light, dark) => ({ light, dark });
const SKY = P("#FFF4EA", "#5C2E18"), GROUND = P("#FFC79E", "#200F06"), INK = P("#4F210E", "#FFF1E6"), SOFT = P("#4F210EE0", "#FFF1E6C8");
const PLATE = P("#FFFFFF", "#8A4E2E"), PLATE_LIP = P("#D99A6C", "#44210F"), MAIN = P("#5E2812", "#FFF0E2"), MAIN_LIP = P("#2B0F04", "#CF9A78"), MAIN_INK = P("#FFD9BC", "#4A1E0B"), TINT = "#F2A33A";
const BAR = { linear: ["#FFDC94", "#F2A33A", "#B86A14"], from: "leading", to: "trailing" }, DOT = { linear: [P("#FFE8D4", "#7D4A2E"), P("#EDAE80", "#40200F")], from: "topLeading", to: "bottomTrailing" }, DOT_NOW = { linear: [P("#94502C", "#FFFFFF"), P("#3F1808", "#E3B79A")], from: "topLeading", to: "bottomTrailing" }, PRIVATE = false;
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };

// Copy this line, and read values only by it: ctx.settings can be missing.
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings ?? {}).map(([key, s]) => [key, s.default]));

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

const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const dayNow = ctx => dayOf(ctx.now, ctx.timeZone);
// The height of a row, so that whole rows fill the room. With more than fit, the page buttons take 24 pt.
const rowFor = (room, n, most) => { if (room / n >= 32) return Math.min(most, Math.floor(room / n)); const left = room - 24; return Math.floor(left / Math.floor(left / 32)); };
const num = (ctx, n) => new Intl.NumberFormat(ctx.locale).format(n);
const prune = (log, day) => { for (const key of Object.keys(log)) if (+key < day - 90) delete log[key]; };
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });

// THE SET'S KIT. Light falls from the top left.
const lit = (...colors) => ({ linear: colors, from: "topLeading", to: "bottomTrailing" });
const down = (...colors) => ({ linear: colors, from: "top", to: "bottom" });
const tube = (...colors) => ({ linear: colors, from: "leading", to: "trailing" });
const key = (h, w, main, label) => ZStack({ align: "top", height: h, ...(w ? { width: w } : { maxWidth: "infinity" }) },
  Capsule({ fill: main ? MAIN_LIP : PLATE_LIP, height: h - 3, maxWidth: "infinity", offset: { x: 0, y: 3 } }),
  ZStack({ height: h - 3, maxWidth: "infinity", background: main ? MAIN : PLATE, clip: "capsule" }, label));
const iconKey = (action, args, icon, label, d, main, hidden) => Button({ action, args, hidden }, key(d, d, main, Icon(icon, { ...bounce(action, args), label, font: 17, weight: "bold", color: main ? MAIN_INK : INK })));
const wordKey = (action, args, word, label, h, w, main, hidden) => Button({ action, args, hidden }, key(h, w, main, t(word, 15, "bold", { label, color: main ? MAIN_INK : INK, minScale: 0.7, padding: { horizontal: 8 } })));

// The monster: horns, odd eyes, one tooth, always a smile. All in a box of s x s, feet at the bottom. o: arms, back and gear of this widget.
const HORN = "#FFE7BF", SUN = "#FFC62E", SUN_LOW = "#E08A00", MOUTH = "#2A0F5C", ROSE = "#FF7F9E";
const ARMS = { rest: [0.1, 0.74, 0.9, 0.74], up: [0.07, 0.26, 0.93, 0.26], other: [0.06, 0.4, 0.93, 0.72], wave: [0.07, 0.72, 0.94, 0.4] };
// MOTION. iOS moves a widget only at a tap. Each tap adds a beat: the monster tips over to its other side, and the icon that was tapped bounces.
let BEAT = 0, TAPS = {};
const tapOf = (action, a) => action + (a?.part ?? a?.by ?? ""), spring = () => ({ curve: "bouncy", duration: 0.6, value: BEAT }), bounce = (action, a) => ({ effect: { value: TAPS[tapOf(action, a)] ?? 0 } });
const lively = widget => {
  const { render, actions } = widget;
  for (const [name, run] of Object.entries(actions)) actions[name] = (ctx, a) => { const taps = ctx.state.taps ?? {}, id = tapOf(name, a); ctx.state.beat = ((ctx.state.beat ?? 0) + 1) % 1000; ctx.state.taps = { ...taps, [id]: ((taps[id] ?? 0) + 1) % 1000 }; const back = run(ctx, a); return back; };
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
function monster(ctx, s, mood, o = {}) {
  const [fur, head, eyes, marks] = lookOf(ctx), [FUR_HIGH, FUR, FUR_LOW] = FURS[fur] ?? FURS.violet;
  const at = (d, paint) => Path({ d, width: s, height: s, ...paint }), pen = (color, w) => ({ stroke: color, lineWidth: Math.max(1, s * w), lineCap: "round" });
  const oval = (x, y, w, h, fill, more) => Ellipse({ fill, width: s * w, height: s * h, offset: { x: s * (x - w / 2), y: s * (y - h / 2) }, ...more });
  const fine = s >= 30, [ax, ay, bx, by] = ARMS[o.arms === "wave" && BEAT % 2 ? "other" : o.arms ?? "rest"], kit = { at, pen, oval, s };
  return touch(s, ZStack({ id: [fur, head, eyes, marks].join("-"), transition: "scale", align: "topLeading", width: s, height: s, label: (o.label ?? "Monster") + ", " + SAYS[mood], accentable: true },
    o.back?.(kit), at([["M", 0.2, 0.57], ["L", ax, ay], ["M", 0.8, 0.57], ["L", bx, by]], pen(FUR_LOW, 0.1)),
    at([["M", 0.38, 0.78], ["L", 0.35, 0.94], ["M", 0.62, 0.78], ["L", 0.65, 0.94]], pen(FUR_LOW, 0.11)),
    [0.35, 0.65].map(x => Capsule({ fill: down(SUN, SUN_LOW), width: s * 0.23, height: s * 0.12, offset: { x: s * (x - 0.09), y: s * 0.88 } })),
    headOf(head, FUR_HIGH, FUR_LOW, { at, pen, oval }),
    at([["M", 0.5, 0.13], ["C", 0.74, 0.13, 0.82, 0.32, 0.85, 0.56], ["C", 0.88, 0.8, 0.7, 0.88, 0.5, 0.88], ["C", 0.3, 0.88, 0.12, 0.8, 0.15, 0.56], ["C", 0.18, 0.32, 0.26, 0.13, 0.5, 0.13], ["Z"]], { fill: lit(FUR_HIGH, FUR, FUR_LOW) }),
    fine ? marksOf(marks, FUR_LOW, { at, pen, oval }) : null,
    fine ? [oval(0.5, 0.79, 0.4, 0.15, "#FFFFFF", { opacity: 0.2 }), oval(0.23, 0.6, 0.11, 0.07, ROSE, { opacity: 0.85 }), oval(0.79, 0.58, 0.1, 0.07, ROSE, { opacity: 0.85 })] : null,
    faceOf(mood, eyes, kit, FUR), o.gear?.(kit)));
}
const put = (x, y, node) => Group({ offset: { x, y }, animation: spring() }, node);
const shade = (x, y, w) => Ellipse({ fill: "#1A0E2E", opacity: 0.26, width: w, height: w * 0.2, offset: { x, y } });

// The last 7 days: a bar grows out of its dot. of(day): { part: 0...1, fill, say }.
function week(ctx, h, w, of) {
  const now = dayNow(ctx);
  return HStack({ spacing: 0 }, Array.from({ length: 7 }, (_, i) => {
    const day = now - 6 + i, { part, fill, say } = of(day), isToday = i === 6;
    return [i ? Spacer({ minLength: 0 }) : null, VStack({ spacing: 6, width: 32 },
      ZStack({ align: "bottom", width: w, height: h, frameAlign: "bottom" }, Capsule({ width: w, height: Math.max(w, h * Math.min(1, part)), fill: part > 0 ? fill ?? BAR : isToday ? DOT_NOW : DOT, ...(PRIVATE ? { privacy: true } : {}) })),
      t(sayDay(day, ctx.locale, { weekday: "narrow" }), 13, isToday ? "bold" : "regular", { color: isToday ? INK : SOFT, label: sayDay(day, ctx.locale, { weekday: "long" }) + (say ? ", " + say : "") }))];
  }));
}
const head = s => t(s, 17, "semibold", LEFT);
const rootOf = () => ({ containerBackground: { linear: [SKY, GROUND], from: "top", to: "bottom" }, tint: TINT, color: INK, design: "rounded", fullBleed: true, padding: 0, align: "topLeading", ...FULL, frameAlign: "topLeading" });
const page = (...kids) => VStack({ align: "leading", spacing: 0, padding: 20, ...FULL, frameAlign: "topLeading" }, kids);
const gap = () => Spacer({ minLength: 0 });
const more = d => Icon("caret-right", { font: d, weight: "bold", color: SOFT, label: "Change the goal" });
const aimed = (value, line) => TINY ? Button({ action: "aim" }, VStack({ align: "leading", spacing: 0 }, value, HStack({ spacing: 2 }, line, more(13)))) : VStack({ align: "leading", spacing: 0 }, Button({ action: "aim" }, HStack({ spacing: 2 }, value, more(17))), line);
const title2 = (value, line, font, f) => aimed(t(value, font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7 }), t(line, f === "small" ? 13 : 15, "semibold", { color: SOFT }));

// The layout of the set: words at the top left, a scene, the controls, then the week. o: scene(w, h, f), hero(font, f), bar(h, wide, f), week(h, w), facts().
function board(ctx, o) {
  const f = ctx.family, W = ctx.width, H = ctx.height;
  if (f === "small" || f === "medium") return ZStack(rootOf(), o.scene(W, H, f), page(o.hero(28, f), gap(), HStack({ spacing: 0, margin: { horizontal: -4, bottom: -4 }, maxWidth: "infinity" }, gap(), o.bar(36, false, f))));
  if (f === "extraWide") {
    const half = Math.round(W / 2);
    return ZStack(rootOf(), o.scene(half, H, f), HStack({ spacing: 0, ...FULL },
      VStack({ align: "leading", spacing: 0, padding: 20, width: half, maxHeight: "infinity" }, o.hero(48, f), gap(), HStack({ spacing: 0, margin: { horizontal: -4, bottom: -4 }, maxWidth: "infinity" }, o.bar(40, true, f))),
      VStack({ align: "leading", spacing: 0, padding: { top: 20, bottom: 20, trailing: 20, leading: 32 }, ...FULL }, head("Last 7 days"), gap(), o.week(160, 24), gap(), o.facts())));
  }
  const big = f === "extraLarge", base = big ? 272 : 204;
  return ZStack(rootOf(), o.scene(W, base, f), page(o.hero(big ? 48 : 34, f), gap(), HStack({ spacing: 0, margin: { horizontal: -4 } }, o.bar(40, true, f)),
    VStack({ align: "leading", spacing: 12, padding: { top: 20 }, maxWidth: "infinity" }, big ? [head("Last 7 days"), o.week(96, 22), o.facts()] : o.week(34, 14))));
}
const facts = (a, b) => HStack({ spacing: 8 }, t(a, 15, "regular", { ...LEFT, color: SOFT }), t(b, 15, "semibold"));
const week7 = (ctx, test) => Array.from({ length: 7 }, (_, i) => dayNow(ctx) - i).filter(test).length;
const gauge = (value, max, word, label) => Gauge({ value: Math.min(value, max), max, valueLabel: word, label, style: "circularCapacity" });
const lines = (icon, name, line, bar) => VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" }, HStack({ spacing: 4 }, Icon(icon, { font: 14, style: "fill" }), Text(name, { font: 15, weight: "semibold" })), line, bar);
const small15 = (s, o) => Text(s, { font: 15, lineLimit: 1, minScale: 0.6, ...o });

const MAX = 19999;
const eaten = (ctx, day = dayNow(ctx)) => ctx.state.log[day] ?? 0;
const goalOf = ctx => goalNow(ctx, settingsOf(ctx).dailyGoal);
const lastAdds = ctx => (ctx.state.adds.day === dayNow(ctx) ? ctx.state.adds.list : []);
const hat = ({ at, oval, s }) => [oval(0.36, 0.13, 0.24, 0.22, "#F1ECFA"), oval(0.64, 0.13, 0.24, 0.22, "#D9D2EC"), oval(0.5, 0.1, 0.3, 0.2, "#FFFFFF"), RoundedRectangle({ radius: s * 0.03, fill: tube("#FFFFFF", "#D9D2EC"), width: s * 0.42, height: s * 0.13, offset: { x: s * 0.29, y: s * 0.16 } })];

// A tower of 10 pancakes, 1 for each tenth of the goal. The monster sits on top of what is eaten.
function scene(ctx, w, h, f) {
  const [table, th, pw, mid, size] = { small: [103, 4.2, 40, 129, 36], medium: [103, 5, 76, 268, 42], large: [180, 9, 100, 262, 62], extraLarge: [244, 12.5, 124, 250, 82], extraWide: [296, 14, 140, 270, 88] }[f], cx = mid * w / (f === "small" ? 162 : f === "extraWide" ? 371 : 342);
  const n = eaten(ctx), g = goalOf(ctx), k = Math.min(10, Math.floor(n * 10 / g)), top = table - 3 - k * th, wob = i => [0, 2, -2, 1, -1, 2, 0, -2, 1, 0][i] * pw / 80;
  const cake = i => ZStack({ id: "cake" + i, transition: "move:top", align: "topLeading", width: w, height: h, frameAlign: "topLeading" }, Capsule({ fill: "#A8621C", width: pw, height: th + 2, offset: { x: cx - pw / 2 + wob(i), y: table - 3 - (i + 1) * th } }), Capsule({ fill: tube("#FFE2A0", "#F5B04C", "#CF8426"), width: pw, height: th * 0.72, offset: { x: cx - pw / 2 + wob(i), y: table - 3 - (i + 1) * th } }));
  return ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading" }, Rectangle({ fill: down(P("#D98A55", "#7A4526"), P("#A5562A", "#3A1D0D")), width: w, height: h - table, offset: { x: 0, y: table } }), Rectangle({ fill: P("#F2B382", "#A0653F"), width: w, height: 3, offset: { x: 0, y: table } }),
    k < 10 ? ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading", opacity: 0.32 }, Array.from({ length: 10 - k }, (_, i) => Capsule({ fill: P("#C47A45", "#F2C6A4"), width: pw * 0.9, height: Math.max(2, th - 1.5), offset: { x: cx - pw * 0.45, y: table - 3 - (k + i + 1) * th } }))) : null,
    Ellipse({ fill: down("#FFFFFF", "#D6CBE6"), width: pw * 1.24, height: Math.max(8, th * 1.2), offset: { x: cx - pw * 0.62, y: table - Math.max(8, th * 1.2) * 0.55 } }), Group({ accentable: true }, ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading" }, Array.from({ length: k }, (_, i) => cake(i)))),
    shade(cx - size * 0.32, top - size * 0.07, size * 0.64), put(cx - size / 2, top - size + 1, monster(ctx, size, n === 0 ? "curious" : k === 10 ? "party" : "cheerful", { arms: k === 10 ? "up" : "wave", label: "Monster on a pancake tower", gear: hat })));
}

// THE GOAL SCREEN takes the whole widget. A tap on the big number opens it.
const badge = (r, cx, cy) => { const at = (a, k) => [0.5 + Math.cos(a) * k / 2, 0.5 + Math.sin(a) * k / 2], n = 18; return Path({ id: "badge", transition: "scale", d: [...Array.from({ length: n * 2 }, (_, i) => [i ? "L" : "M", ...at(i * Math.PI / n, i % 2 ? 0.84 : 1)]), ["Z"]], width: r * 2, height: r * 2, offset: { x: cx - r, y: cy - r }, fill: down("#FFE27A", "#FFB52E"), opacity: 0.85 }); };
// lines: 3 texts by size. o: mood, party, controls(h) as a row, more under the texts.
function screen(ctx, o) {
  const f = ctx.family, W = ctx.width, H = ctx.height, half = Math.round(W / 2), [s, cx, cy, room, R] = { small: [36, W - 34, 84, 0], medium: [88, 78, 82, 12, 62], large: [124, W / 2, 92, 60, 76], extraLarge: [200, W / 2, 158, 30, 126], extraWide: [220, half / 2 + 8, 180, 44, 150] }[f];
  const mid = f === "large" || f === "extraLarge", x = f === "medium" ? 148 : f === "extraWide" ? half + 24 : 20, y = { small: 20, medium: 20, large: 182, extraLarge: 298, extraWide: 72 }[f], h = f === "small" || f === "medium" ? 36 : 40, words = o.lines(f);
  return ZStack({ containerBackground: { linear: [SKY, GROUND], from: "top", to: "bottom" }, tint: GOAL.tint, color: INK, design: "rounded", fullBleed: true, padding: 0, align: "topLeading", ...FULL, frameAlign: "topLeading" },
    Ellipse({ fill: "#1A0E2E", opacity: 0.22, width: s * 0.7, height: s * 0.13, offset: { x: cx - s * 0.35, y: cy + s * 0.43 } }),
    Group({ offset: { x: cx - s / 2, y: cy - s / 2 }, animation: spring() }, GOAL.mon(ctx, s, o.mood)),
    Group({ offset: { x, y } }, VStack({ align: mid ? "center" : "leading", spacing: 0, width: W - x - 20 }, words, o.more && (f === "extraLarge" || f === "extraWide") ? o.more(f) : null)),
    Group({ offset: { x: x - 4, y: H - h - 16 } }, HStack({ spacing: 8, width: W - x - 12, height: h }, o.controls(h, f))));
}
const press = (action, args, label, h, w, main, kid, hidden) => Button({ action, args, label, hidden }, key(h, w, main, kid));
const mark = (icon, action, args, main) => Icon(icon, { ...bounce(action, args), font: 17, weight: "bold", color: main ? MAIN_INK : INK });
const goalNow = (ctx, base) => { const g = ctx.state.goal; return g && g.from === base ? g.n : base; };   // a goal set here counts until Edit Widget changes it
const aim = ctx => { ctx.state.page = "goal"; }, close = ctx => { ctx.state.page = null; };
const setGoal = (ctx, a) => { const { base, min, max, step } = GOAL.range(ctx); ctx.state.goal = { from: base, n: Math.min(max, Math.max(min, GOAL.of(ctx) + a.by * step)) }; };
const SIZE = { small: [17, 13], medium: [20, 15], large: [34, 17], extraLarge: [34, 17], extraWide: [34, 17] };
function screens(ctx) {
  if (GOAL.of && ctx.state.page === "goal") {
    const n = GOAL.of(ctx), { min, max } = GOAL.range(ctx);
    return screen(ctx, { mood: "keen", lines: f => [t(GOAL.name, f === "small" ? 13 : SIZE[f][1], "semibold", { color: SOFT }), t(GOAL.value(ctx, n), f === "small" || f === "medium" ? 28 : 48, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7 }), t(GOAL.unit, SIZE[f][1], "semibold", { color: SOFT })],
      controls: (h, f) => [press("goal", { by: -1 }, "Lower goal", h, h, false, mark("minus", "goal", { by: -1 }), n <= min), press("goal", { by: 1 }, "Higher goal", h, h, false, mark("plus", "goal", { by: 1 }), n >= max), f === "small" ? Spacer({ minLength: 0 }) : null,
        press("close", undefined, "Close the goal", h, f === "small" ? h : 0, true, f === "small" ? mark("check", "close", undefined, true) : t("Done", 15, "bold", { color: MAIN_INK }))] });
  }
  return null;
}
const GOAL = { tint: TINT, of: goalOf, range: ctx => ({ ...widget.settings.dailyGoal, step: 100, base: settingsOf(ctx).dailyGoal }), value: num, unit: "calories a day", name: "Calorie goal", mon: (ctx, s, mood) => monster(ctx, s, mood, { arms: ARMS_OF(mood), gear: hat }) };

widget = lively({
  layout: 2,
  settings: {
    dailyGoal: { title: "Daily goal", type: "number", min: 1200, max: 6000, step: 50, default: 2000 },
    quickAddAmount: { title: "Quick add amount", type: "number", min: 50, max: 1000, step: 50, default: 250 },
  },
  initialState: { look: 0, page: null, goal: null, log: {}, adds: { day: 0, list: [] } },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    dress, aim, close, goal: setGoal, 
    add(ctx, a) {
      const day = dayNow(ctx), before = eaten(ctx), next = Math.min(MAX, before + Math.round(settingsOf(ctx).quickAddAmount * (a?.part ?? 1)));
      if (next === before) return;
      ctx.state.adds = { day, list: [...lastAdds(ctx), next - before].slice(-40) };
      ctx.state.log[day] = next; prune(ctx.state.log, day);
    },
    undo(ctx) { const list = [...lastAdds(ctx)], day = dayNow(ctx); if (!list.length) return; ctx.state.log[day] = Math.max(0, eaten(ctx) - list.pop()); ctx.state.adds = { day, list }; },
  },
  render(ctx) {
    const n = eaten(ctx), g = goalOf(ctx), q = settingsOf(ctx).quickAddAmount, some = Math.round(q / 5);
    const undo = h => iconKey("undo", undefined, "arrow-bend-up-left", "Undo", h, false, lastAdds(ctx).length === 0);
    return board(ctx, {
      scene: (w, h, f) => scene(ctx, w, h, f),
      hero: (font, f) => title2(num(ctx, n || g), n === 0 ? "calorie goal" : f === "small" ? "calories" : "of " + num(ctx, g) + " calories", font, f),
      bar: (h, wide, f) => HStack({ spacing: 8 }, undo(h), f === "small" ? iconKey("add", { part: 1 }, "plus", "Add " + q + " calories", h, true)
        : [wordKey("add", { part: 0.2 }, "+" + some, "Add " + some + " calories", h, wide ? 92 : 64, false), wordKey("add", { part: 1 }, "+" + num(ctx, q), "Add " + q + " calories", h, wide ? 0 : 84, true)]),
      week: (h, w) => week(ctx, h, w, day => ({ part: eaten(ctx, day) / g, say: num(ctx, eaten(ctx, day)) + " calories" })),
      facts: () => facts("1 pancake is " + num(ctx, Math.round(g / 10)), week7(ctx, day => eaten(ctx, day) > 0) + " of 7 days logged"),
    });
  },
  lockScreen: {
    circular: ctx => gauge(eaten(ctx), goalOf(ctx), String(eaten(ctx)), "Cal"),
    rectangular: ctx => lines("fork-knife", "Calories", small15(num(ctx, eaten(ctx)) + " of " + num(ctx, goalOf(ctx))), Progress({ value: Math.min(eaten(ctx), goalOf(ctx)), total: goalOf(ctx) })),
    inline: ctx => Text(num(ctx, eaten(ctx)) + " calories today"),
  },
  control: ctx => ({ title: "Add calories", value: num(ctx, eaten(ctx)) + " cal", icon: "fork-knife", action: "add", args: { part: 1 } }),
  extraWide: ctx => widget.render(ctx),
});
