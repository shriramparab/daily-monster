// Mood Monster: 1 of a set with the same violet monster.
const P = (light, dark) => ({ light, dark });
const SKY = P("#FFF6D8", "#5A430F"), GROUND = P("#FFD97F", "#211804"), INK = P("#4A2C08", "#FFF6DC"), SOFT = P("#4A2C08E0", "#FFF6DCC8");
const PLATE = P("#FFFFFF", "#7A5C1E"), PLATE_LIP = P("#D9A94A", "#3F2E0A"), MAIN = P("#5A360C", "#FFF3CC"), MAIN_LIP = P("#2A1703", "#C9A24E"), MAIN_INK = P("#FFE9AE", "#3A2606"), TINT = "#FF9F2E";
const BAR = { linear: ["#FFD27A", "#FF9F2E", "#CC6E0C"], from: "leading", to: "trailing" }, DOT = { linear: [P("#FFF3CF", "#7A6026"), P("#EBBE5C", "#3F2F0C")], from: "topLeading", to: "bottomTrailing" }, DOT_NOW = { linear: [P("#8A5A1E", "#FFFFFF"), P("#3A2005", "#E0C684")], from: "topLeading", to: "bottomTrailing" }, PRIVATE = true;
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
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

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
  for (const [name, run] of Object.entries(actions)) actions[name] = (ctx, a) => { const taps = ctx.state.taps ?? {}, id = tapOf(name, a); ctx.state.beat = ((ctx.state.beat ?? 0) + 1) % 1000; ctx.state.taps = { ...taps, [id]: ((taps[id] ?? 0) + 1) % 1000 }; return run(ctx, a); };
  widget.render = ctx => { BEAT = ctx.state.beat ?? 0; TAPS = ctx.state.taps ?? {}; return render(ctx); };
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
const SAYS = { asleep: "asleep", curious: "ready", cheerful: "cheerful", thrilled: "thrilled", keen: "determined", worried: "worried", sad: "sad", drowsy: "tired", party: "cheering", star: "starry-eyed" };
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
const touch = (s, art) => { const d = Math.max(36, s); return Button({ action: "dress", label: "Change the monster", width: d, height: d, offset: { x: (s - d) / 2, y: (s - d) / 2 } }, ZStack({ width: d, height: d, rotation: BEAT ? (BEAT % 2 ? 5 : -5) : 0, animation: spring() }, art)); };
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
const title2 = (value, line, font, f) => VStack({ align: "leading", spacing: 0 }, t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...(PRIVATE ? { privacy: true } : {}) }), t(line, f === "small" ? 13 : 15, "semibold", { color: SOFT }));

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

const MOODS = [null, { name: "Rough", light: "#A9B6FF", dark: "#5F6FD6" }, { name: "Low", light: "#A6DBFF", dark: "#3F94DB" }, { name: "Okay", light: "#A9F0CF", dark: "#36B585" }, { name: "Good", light: "#FFE58A", dark: "#F5AE1E" }, { name: "Great", light: "#FFB9A3", dark: "#F5694A" }];
const FACE = "#2B1A4A", LOOKS = ["curious", "sad", "worried", "curious", "cheerful", "star"];
const moodOf = (ctx, day = dayNow(ctx)) => ctx.state.log[day] ?? 0;
const bow = ({ at, oval }) => [at([["M", 0.5, 0.885], ["L", 0.36, 0.81], ["L", 0.36, 0.95], ["Z"], ["M", 0.5, 0.885], ["L", 0.64, 0.81], ["L", 0.64, 0.95], ["Z"]], { fill: down("#FF8E7A", "#D8402F") }), oval(0.5, 0.885, 0.08, 0.08, "#A92F22")];

// The weather of a mood, in a box of s x s.
function weather(m, s) {
  const at = (d, paint) => Path({ d, width: s, height: s, ...paint }), dot = (x, y, d, fill) => Circle({ fill, width: s * d, height: s * d, offset: { x: s * (x - d / 2), y: s * (y - d / 2) } });
  const cloud = (y, fill) => at([["M", 0.2, y + 0.24], ["C", 0.02, y + 0.24, 0.02, y, 0.2, y], ["C", 0.22, y - 0.2, 0.52, y - 0.24, 0.6, y - 0.06], ["C", 0.78, y - 0.14, 0.98, y + 0.24, 0.76, y + 0.24], ["Z"]], { fill });
  const drops = xs => at(xs.flatMap(x => [["M", x, 0.7], ["L", x - 0.05, 0.86]]), { stroke: "#3F94DB", lineWidth: s * 0.06, lineCap: "round" });
  const sun = (x, y, d, rays) => [rays ? at(Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return [["M", x + Math.cos(a) * d * 0.68, y + Math.sin(a) * d * 0.68], ["L", x + Math.cos(a) * d * 0.88, y + Math.sin(a) * d * 0.88]]; }).flat(), { stroke: "#FF9A1F", lineWidth: s * 0.07, lineCap: "round" }) : null, dot(x, y, d, lit("#FFE27A", "#FF9A1F"))];
  const kids = [[cloud(0.4, down("#FFFFFF", "#E9D6A8"))], [cloud(0.32, down("#8C93B8", "#4B5080")), drops([0.24, 0.8]), at([["M", 0.52, 0.56], ["L", 0.38, 0.78], ["L", 0.5, 0.78], ["L", 0.42, 0.98], ["L", 0.66, 0.7], ["L", 0.53, 0.7], ["L", 0.62, 0.56], ["Z"]], { fill: "#FFB81F" })], [cloud(0.32, down("#D5DEEE", "#8FA3C4")), drops([0.28, 0.5, 0.72])],
    [cloud(0.4, down("#FFFFFF", "#C9D3E6"))], [sun(0.62, 0.32, 0.46), cloud(0.56, down("#FFFFFF", "#D8DEEA"))], [sun(0.5, 0.5, 0.52, true)]][m];
  return ZStack({ align: "topLeading", width: s, height: s, privacy: true, opacity: m ? 1 : 0.55 }, kids);
}
// 1 of the 5 faces: a ball in the color of its mood. The chosen one has a ring.
function face(m, d, on) {
  const s = d - 4, mouth = [null, [["M", 0.3, 0.74], ["Q", 0.5, 0.52, 0.7, 0.74]], [["M", 0.32, 0.7], ["Q", 0.5, 0.6, 0.68, 0.7]], [["M", 0.32, 0.67], ["L", 0.68, 0.67]], [["M", 0.3, 0.6], ["Q", 0.5, 0.8, 0.7, 0.6]], [["M", 0.27, 0.56], ["L", 0.73, 0.56], ["Q", 0.7, 0.86, 0.5, 0.86], ["Q", 0.3, 0.86, 0.27, 0.56], ["Z"]]][m];
  const eye = x => Circle({ fill: FACE, width: s * 0.13, height: s * 0.13, offset: { x: s * (x - 0.065), y: s * 0.33 } });
  return ZStack({ align: "topLeading", width: d, height: d, label: on ? MOODS[m].name + ", chosen" : MOODS[m].name }, Circle({ fill: on ? INK : P("#B07A1E", "#1A1202"), width: d, height: d }),
    ZStack({ align: "topLeading", width: s, height: s, offset: { x: 2, y: on ? 2 : 0 } }, Circle({ fill: lit(MOODS[m].light, MOODS[m].dark), width: s, height: s }), eye(0.34), eye(0.66), Path({ d: mouth, width: s, height: s, ...(m === 5 ? { fill: FACE } : { stroke: FACE, lineWidth: Math.max(1.8, s * 0.07), lineCap: "round" }) })));
}
function scene(ctx, w, h, f) {
  const m = moodOf(ctx), [hill, size, x, ws, wx, wy] = { small: [101, 44, 101, 34, 114, 16], medium: [101, 62, 196, 58, 266, 16], large: [170, 96, 146, 80, 242, 22], extraLarge: [232, 124, 116, 104, 222, 26], extraWide: [282, 140, 136, 100, 254, 26] }[f], k = w / (f === "small" ? 162 : f === "extraWide" ? 371 : 342);
  const land = (a, b, c, fill) => Path({ d: [["M", 0, a / h], ["Q", 0.55, b / h, 1, c / h], ["L", 1, 1], ["L", 0, 1], ["Z"]], width: w, height: h, fill });
  return ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading" }, put(wx * k, wy, weather(m, ws)), land(hill + 2, hill - 14, hill - 8, down(P("#FFC765", "#8A6420"), P("#E8A03A", "#4F380E"))),
    land(hill + 5, hill - 4, hill + 4, down(P("#F5A93C", "#6E4E16"), P("#CF7414", "#35240A"))), shade(x * k + size * 0.18, hill - size * 0.04, size * 0.66),
    put(x * k, hill - size + size * 0.06, Group({ privacy: true }, monster(ctx, size, LOOKS[m], { arms: m === 5 ? "up" : m === 1 ? "rest" : "wave", gear: bow }))));
}

widget = lively({
  layout: 2,
  initialState: { look: 0, log: {} },
  refreshMinutes: 720,
  leftOut: { small: ["pick"], medium: ["step"], large: ["step"], extraLarge: ["step"] },   // small steps through the moods, the others have all 5 faces
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    dress,
    pick(ctx, a) { const day = dayNow(ctx); if (moodOf(ctx) === a.mood) delete ctx.state.log[day]; else ctx.state.log[day] = a.mood; prune(ctx.state.log, day); },
    step(ctx, a) { const day = dayNow(ctx), m = moodOf(ctx); ctx.state.log[day] = m ? Math.max(1, Math.min(5, m + a.by)) : 3 + a.by; prune(ctx.state.log, day); },
  },
  render(ctx) {
    const m = moodOf(ctx);
    return board(ctx, {
      scene: (w, h, f) => scene(ctx, w, h, f),
      hero: (font, f) => VStack({ align: "leading", spacing: 6 }, title2(m ? MOODS[m].name : "Mood", m ? "mood today" : "still open", font, f),
        f === "medium" ? HStack({ spacing: 5 }, Array.from({ length: 7 }, (_, i) => { const d = moodOf(ctx, dayNow(ctx) - 6 + i); return Circle({ fill: d ? lit(MOODS[d].light, MOODS[d].dark) : DOT, width: 11, height: 11, privacy: true }); }), t("7 days", 13, "regular", { color: SOFT, padding: { leading: 3 } })) : null),
      bar: (h, wide, f) => f === "small" ? HStack({ spacing: 8 }, iconKey("step", { by: -1 }, "caret-down", "Lower mood", h, false, m === 1), iconKey("step", { by: 1 }, "caret-up", "Brighter mood", h, true, m === 5))
        : HStack({ spacing: wide ? 0 : 8, ...(wide ? { maxWidth: "infinity" } : {}) }, [1, 2, 3, 4, 5].map(i => [wide && i > 1 ? gap() : null, Button({ action: "pick", args: { mood: i } }, face(i, h, m === i))])),
      week: (h, w) => week(ctx, h, w, day => { const d = moodOf(ctx, day); return { part: d / 5, fill: d ? tube(MOODS[d].light, MOODS[d].dark) : undefined }; }),
      facts: () => facts("Taller is brighter", week7(ctx, day => moodOf(ctx, day) > 0) + " of 7 days logged"),
    });
  },
  lockScreen: {
    circular: ctx => VStack({ spacing: 1 }, Icon("smiley", { font: 20, style: "fill" }), small15(moodOf(ctx) ? MOODS[moodOf(ctx)].name : "Mood", { font: 13, weight: "semibold", privacy: true })),
    rectangular: ctx => lines("smiley", "Mood", small15(moodOf(ctx) ? MOODS[moodOf(ctx)].name + " today" : "Still open today", { privacy: true }), null),
    inline: ctx => Text(moodOf(ctx) ? "Mood: " + MOODS[moodOf(ctx)].name : "Mood still open", { privacy: true }),
  },
  extraWide: ctx => widget.render(ctx),
});
