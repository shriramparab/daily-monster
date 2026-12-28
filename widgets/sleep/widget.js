// Star Sleep: 1 of a set with the same violet monster.
const P = (light, dark) => ({ light, dark });
const SKY = "#4A47A8", GROUND = "#17153F", INK = "#FFFFFF", SOFT = "#FFFFFFD0";
const PLATE = "#6A67CC", PLATE_LIP = "#35328A", MAIN = "#FFE9A8", MAIN_LIP = "#D9A93A", MAIN_INK = "#2A1F5C", TINT = "#FFD45E";
const BAR = { linear: ["#FFEFB0", "#FFD04A", "#D99A1C"], from: "leading", to: "trailing" }, DOT = { linear: ["#6F6CCB", "#3A3790"], from: "topLeading", to: "bottomTrailing" }, DOT_NOW = { linear: ["#FFFFFF", "#B9B5F5"], from: "topLeading", to: "bottomTrailing" }, PRIVATE = false;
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
const touch = (s, art) => { if (TINY) return ZStack({ width: s, height: s, rotation: BEAT % 2 ? 3 : 0, animation: spring() }, art); const d = Math.max(36, s); return Button({ action: "dress", label: "Change the monster", width: d, height: d, offset: { x: (s - d) / 2, y: (s - d) / 2 } }, ZStack({ width: d, height: d, rotation: BEAT % 2 ? 3 : 0, animation: spring() }, art)); };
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

// Hours are kept by day, in halves.
const slept = (ctx, day = dayNow(ctx)) => ctx.state.log[day] ?? 0;
const goalOf = ctx => goalNow(ctx, settingsOf(ctx).dailyGoal);
const say = h => (h % 1 ? Math.floor(h) + "h 30m" : h + (h === 1 ? " hour" : " hours"));
const cap = ({ at, pen, oval, s }) => [at([["M", 0.22, 0.31], ["Q", 0.28, 0.03, 0.6, 0.03], ["Q", 0.93, 0.04, 0.95, 0.34], ["Q", 0.86, 0.2, 0.78, 0.31], ["Q", 0.5, 0.2, 0.22, 0.31], ["Z"]], { fill: lit("#8FD0FF", "#3D7DE0") }),
  at([["M", 0.22, 0.31], ["Q", 0.5, 0.2, 0.78, 0.31]], pen("#FFFFFF", 0.08)), oval(0.93, 0.37, 0.14, 0.14, "#FFFFFF")];
const snore = ({ at, pen }) => at([["M", 0.02, 0.14], ["L", 0.13, 0.14], ["L", 0.02, 0.27], ["L", 0.13, 0.27]], pen("#FFD45E", 0.04));
const puff = ({ oval }) => [oval(0.5, 0.94, 0.98, 0.12, "#A9A4E8"), oval(0.22, 0.89, 0.42, 0.2, "#E4E1FF"), oval(0.79, 0.89, 0.4, 0.2, "#D2CEFA"), oval(0.5, 0.9, 0.6, 0.2, "#FFFFFF")];
const starAt = (cx, cy, r, w, h) => [...Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.5 : r; return [i ? "L" : "M", (cx + Math.cos(a) * k) / w, (cy + Math.sin(a) * k) / h]; }), ["Z"]];

// A bank of clouds that rises to the right. Each puff holds 1 star, for 1 hour.
function scene(ctx, w, h, f) {
  const [first, slope, size] = { small: [113, 24, 30], medium: [116, 40, 36], large: [172, 74, 50], extraLarge: [236, 120, 66], extraWide: [262, 100, 70] }[f];
  const g = goalOf(ctx), n = slept(ctx), k = Math.min(g, Math.floor(n)), part = Math.min(1, n / g), sw = w / g, amp = Math.min(size * 0.2, sw * 0.24), r = Math.min(sw * 0.3, size * 0.2);
  const y = i => first - slope * i / g, bank = (lift, m) => [["M", 0, 1], ["L", 0, (y(0) - lift) / h], ...Array.from({ length: m }, (_, j) => { const c = g / m; return ["Q", (j + 0.5) / m, (y((j + 0.5) * c) - lift - 2 * amp) / h, (j + 1) / m, (y((j + 1) * c) - lift) / h]; }), ["L", 1, 1], ["Z"]];
  const stars = (a, b, o) => (b > a ? Path({ d: Array.from({ length: b - a }, (_, j) => starAt((a + j + 0.5) * sw, y(a + j + 0.5) + r * 1.1, r, w, h)).flat(), width: w, height: h, ...o }) : null);
  const spot = Math.min(g - 1, Math.max(0, Math.ceil(n) - 1)), x = Math.min(w - size - 14, Math.max(14, (spot + 0.5) * sw - size / 2)), top = y(spot + 0.5) - amp * 0.9;
  return ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading" },
    Path({ d: bank(amp * 1.5, Math.max(2, Math.ceil(g / 2))), width: w, height: h, fill: down("#6D69CF", "#3B388F") }), Path({ d: bank(0, g), width: w, height: h, fill: down("#5250B4", "#25236A") }),
    stars(k + (n % 1 && k < g ? 1 : 0), g, { fill: "#FFFFFF", opacity: 0.22 }), n % 1 && k < g ? stars(k, k + 1, { fill: "#FFD04A", opacity: 0.6 }) : null, stars(0, k, { fill: down("#FFF0B0", "#FFC02E"), accentable: true }),
    put(x, top - size, monster(ctx, size, n === 0 ? "curious" : part < 0.5 ? "sad" : part < 0.75 ? "drowsy" : "asleep", { arms: n ? "rest" : "wave", label: "Monster on a cloud", gear: kit => [cap(kit), puff(kit), part >= 0.75 ? snore(kit) : null] })));
}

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
const mark = (icon, action, args, main) => Icon(icon, { ...bounce(action, args), font: 17, weight: "bold", color: main ? MAIN_INK : INK });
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
        press("close", undefined, "Close the goal", h, f === "small" ? h : 0, true, f === "small" ? mark("check", "close", undefined, true) : t("Done", 15, "bold", { color: MAIN_INK }))] });
  }
  if (GOAL.win && GOAL.win(ctx) && ctx.state.seen !== dayNow(ctx)) {
    const run = GOAL.days ? streak(ctx) : 0, days = run + "-day streak";
    return screen(ctx, { party: true, mood: "star", lines: f => [t(GOAL.title, SIZE[f][0], "bold", { accentable: true, minScale: 0.7 }), t(f === "small" && run > 1 ? days : GOAL.did(ctx), SIZE[f][1], "semibold", { color: SOFT, minScale: 0.7 }), f !== "small" && run ? t(days, SIZE[f][1], "semibold", {}) : null],
      more: GOAL.days ? () => seven(ctx) : null, controls: h => press("keep", undefined, undefined, h, 0, true, t(GOAL.keep, 15, "bold", { color: MAIN_INK })) });
  }
  return null;
}
const GOAL = { tint: TINT, days: true, of: goalOf, range: ctx => ({ ...widget.settings.dailyGoal, base: settingsOf(ctx).dailyGoal }), value: (ctx, n) => say(n), unit: "a night", name: "Sleep goal", hit: (ctx, day) => slept(ctx, day) >= goalOf(ctx), win: ctx => slept(ctx) >= goalOf(ctx), title: "Well slept", did: ctx => say(slept(ctx)), keep: "See the night", mon: (ctx, s, mood) => monster(ctx, s, mood, { arms: ARMS_OF(mood), gear: cap }) };

widget = lively({
  layout: 2,
  settings: { dailyGoal: { title: "Daily goal", type: "number", min: 4, max: 12, step: 1, default: 8 } },
  initialState: { look: 0, page: null, goal: null, seen: null, log: {} },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    dress, aim, close, goal: setGoal, keep, 
    // The first tap of a day logs the goal, then each tap moves it by half an hour.
    more(ctx) { const day = dayNow(ctx), n = slept(ctx); ctx.state.log[day] = n ? Math.min(16, n + 0.5) : goalOf(ctx); prune(ctx.state.log, day); },
    less(ctx) { const day = dayNow(ctx), n = slept(ctx); if (n > 0) ctx.state.log[day] = n - 0.5; },
  },
  render(ctx) {
    const n = slept(ctx), g = goalOf(ctx);
    return board(ctx, {
      scene: (w, h, f) => scene(ctx, w, h, f),
      hero: (font, f) => title2(say(n || g), n === 0 ? "sleep goal" : n >= g ? (f === "small" ? "goal met" : "slept, goal met") : f === "small" ? "slept" : "last night", font, f),
      bar: (h, wide, f) => HStack({ spacing: 8 }, iconKey("less", undefined, "minus", "30 minutes less", h, false, n === 0), f === "small" ? iconKey("more", undefined, "plus", n ? "30 minutes more" : "Log " + say(g), h, true)
        : wordKey("more", undefined, n ? "+ 30 min" : "Log " + g + " h", n ? "30 minutes more" : "Log " + say(g), h, wide ? 0 : 108, true)),
      week: (h, w) => week(ctx, h, w, day => ({ part: slept(ctx, day) / g, say: say(slept(ctx, day)) })),
      facts: () => facts("1 star is 1 hour", week7(ctx, day => slept(ctx, day) >= g) + " of 7 goal nights"),
    });
  },
  lockScreen: {
    circular: ctx => gauge(slept(ctx), goalOf(ctx), slept(ctx) + "h", "Sleep"),
    rectangular: ctx => lines("moon", "Sleep", small15(slept(ctx) ? say(slept(ctx)) + " last night" : "Not logged yet"), Progress({ value: Math.min(slept(ctx), goalOf(ctx)), total: goalOf(ctx) })),
    inline: ctx => Text(slept(ctx) ? "Slept " + say(slept(ctx)) : "Sleep not logged"),
  },
  extraWide: ctx => widget.render(ctx),
});
