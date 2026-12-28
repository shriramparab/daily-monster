// Deep Focus: 1 of a set with the same violet monster.
const P = (light, dark) => ({ light, dark });
const SKY = "#157C86", GROUND = "#08283C", INK = "#FFFFFF", SOFT = "#FFFFFFD8";
const PLATE = "#2F8E98", PLATE_LIP = "#0C4A58", MAIN = "#FFE2A6", MAIN_LIP = "#C98F35", MAIN_INK = "#0B3142", TINT = "#FFD98A";
const BAR = { linear: ["#FFFFFF", "#CFEFF2", "#7FB9C6"], from: "leading", to: "trailing" }, DOT = { linear: ["#3E9AA5", "#12505F"], from: "topLeading", to: "bottomTrailing" }, DOT_NOW = { linear: ["#FFFFFF", "#A9DDE2"], from: "topLeading", to: "bottomTrailing" }, PRIVATE = false;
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

const lengthOf = ctx => settingsOf(ctx).focusLength, goalOf = ctx => goalNow(ctx, settingsOf(ctx).dailyGoal);
const live = ctx => !!ctx.state.run && ctx.now < ctx.state.run.end;
const ended = ctx => !!ctx.state.run && ctx.now >= ctx.state.run.end;
const dives = (ctx, day = dayNow(ctx)) => (ctx.state.log[day] ?? 0) + (ended(ctx) && dayOf(ctx.state.run.end, ctx.timeZone) === day ? 1 : 0);   // a dive that has ended counts at once, and moves into the log at the next tap
const clock = (ctx, ms) => formatOf(ctx.locale, ctx.units.hours === 12 ? { hour: "numeric", minute: "2-digit", hour12: true, timeZone: ctx.timeZone } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ctx.timeZone }).format(new Date(ms));
const helmet = ({ at, oval, s }) => [Circle({ fill: "#D9FBFF", opacity: 0.2, width: s * 0.88, height: s * 0.88, offset: { x: s * 0.06, y: 0 } }), Circle({ stroke: SUN, lineWidth: Math.max(1.2, s * 0.05), width: s * 0.86, height: s * 0.86, offset: { x: s * 0.07, y: s * 0.01 } }),
  at([["M", 0.2, 0.26], ["Q", 0.25, 0.14, 0.36, 0.09]], { stroke: "#FFFFFF", lineWidth: Math.max(1.2, s * 0.05), lineCap: "round" })];
const pearl = (d, on) => Circle({ fill: on ? lit("#FFFFFF", "#F3E3F5", "#B79CCB") : DOT, width: d, height: d, accentable: on });

// The sea: a surface, a rope with a mark at each quarter, the sand. The diver hangs at the share of the time that is gone.
function scene(ctx, w, h, f) {
  const [floor, size, mid] = { small: [102, 38, 135], medium: [102, 46, 270], large: [178, 62, 262], extraLarge: [242, 82, 250], extraWide: [290, 88, 280] }[f], cx = mid * w / (f === "small" ? 162 : f === "extraWide" ? 371 : 342), r = ctx.state.run;
  const gone = r ? Math.min(1, Math.max(0, (ctx.now - r.start) / (r.end - r.start))) : 0, face = gone === 1 ? "party" : live(ctx) ? "keen" : feel(ctx, dives(ctx) / goalOf(ctx)), top = 16, y = top + gone * (floor - size - top + 2), n = 6;
  const wave = (base, fill) => Path({ d: [["M", 0, 0], ["L", 0, base / h], ...Array.from({ length: n }, (_, i) => ["Q", (i + 0.5) / n, (base + 7) / h, (i + 1) / n, base / h]), ["L", 1, 0], ["Z"]], width: w, height: h, fill });
  const sand = (a, b, c, fill) => Path({ d: [["M", 0, a / h], ["Q", 0.6, b / h, 1, c / h], ["L", 1, 1], ["L", 0, 1], ["Z"]], width: w, height: h, fill });
  return ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading" }, wave(8, "#4FB9BF"), wave(4, "#A9ECEA"),
    Path({ d: [["M", cx / w, 12 / h], ["L", cx / w, floor / h]], stroke: "#FFFFFF", opacity: 0.45, lineWidth: 2, dash: [4, 4], width: w, height: h }),
    sand(floor + 6, floor - 14, floor - 6, down("#D9A95C", "#8A6330")), sand(floor + 8, floor - 2, floor + 4, down("#FFDFA0", "#C08B45")), gone === 1 ? shade(cx - size * 0.35, floor - size * 0.06, size * 0.7) : null,
    live(ctx) ? [[0.62, 0.1, 0.13], [0.74, -0.06, 0.09]].map(([x, v, d]) => Circle({ fill: "#FFFFFF", opacity: 0.45, width: size * d, height: size * d, offset: { x: cx - size / 2 - size * (x - 0.5), y: y + size * v + 4 } })) : null,
    put(cx - size / 2, y, monster(ctx, size, face, { arms: ARMS_OF(face), label: gone === 1 ? "Diver on the sea floor" : r ? "Diver on the way down" : "Diver at the surface", gear: helmet })));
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
const GOAL = { tint: TINT, days: true, of: goalOf, range: ctx => ({ ...widget.settings.dailyGoal, base: settingsOf(ctx).dailyGoal }), value: (ctx, n) => count(n, "dive"), unit: "a day", name: "Focus goal", hit: (ctx, day) => dives(ctx, day) >= goalOf(ctx), win: ctx => !live(ctx) && dives(ctx) >= goalOf(ctx), title: "Goal reached", did: ctx => count(dives(ctx), "focus dive"), keep: "Keep going", mon: (ctx, s, mood) => monster(ctx, s, mood, { arms: ARMS_OF(mood), gear: helmet }) };

const more = d => Icon("caret-right", { font: d, weight: "bold", color: SOFT, label: "Change the goal" });
const aimed = (value, line) => TINY ? Button({ action: "aim" }, VStack({ align: "leading", spacing: 0 }, value, HStack({ spacing: 2 }, line, more(13)))) : VStack({ align: "leading", spacing: 0 }, Button({ action: "aim" }, HStack({ spacing: 2 }, value, more(17))), line);

widget = lively({
  layout: 2,
  settings: {
    focusLength: { title: "Focus (minutes)", type: "number", min: 5, max: 60, step: 5, default: 25 },
    dailyGoal: { title: "Daily goal", type: "number", min: 1, max: 8, step: 1, default: 4 },
  },
  initialState: { look: 0, page: null, goal: null, seen: null, log: {}, run: null },
  refreshMinutes: 720,
  relevantNow(ctx) { return live(ctx); },
  timeline(ctx) {
    const r = ctx.state.run, steps = live(ctx) ? [0.2, 0.4, 0.6, 0.8].map(p => r.start + p * (r.end - r.start)).concat(r.end + 500) : [];
    return [...steps.filter(at => at > ctx.now).map(at => ({ at, state: {} })), ...midnights(ctx.now)].sort((a, b) => a.at - b.at);
  },
  actions: {
    dress, aim, close, goal: setGoal, keep, 
    toggle(ctx) {
      const day = dayNow(ctx), running = live(ctx);
      if (ended(ctx)) { const d = dayOf(ctx.state.run.end, ctx.timeZone); ctx.state.log[d] = (ctx.state.log[d] ?? 0) + 1; }
      ctx.state.run = running ? null : { start: ctx.now, end: ctx.now + lengthOf(ctx) * 60000 };
      prune(ctx.state.log, day);
    },
  },
  render(ctx) {
    const on = live(ctx), over = ended(ctx), n = dives(ctx), g = goalOf(ctx);
    return board(ctx, {
      scene: (w, h, f) => scene(ctx, w, h, f),
      hero: (font, f) => {
        const o = { font, weight: "bold", color: INK, lineLimit: 1, minScale: 0.6, accentable: true, width: on ? (f === "small" ? 86 : font * 5) : font * 2.8, height: Math.ceil(font * 1.22), frameAlign: "leading" };
        const both = on ? (...kids) => VStack({ align: "leading", spacing: 0 }, kids) : aimed;
        return VStack({ align: "leading", spacing: 0 }, both(on ? Text({ timerInterval: [ctx.now, ctx.state.run.end], countsDown: true, monospacedDigit: true, ...o }) : Text(over ? "Done" : lengthOf(ctx) + ":00", o),
          t(on ? (f === "small" ? "to " : "focus until ") + clock(ctx, ctx.state.run.end) : f !== "small" ? n + " of " + g + " focus dives" : over || n ? n + " of " + g + " dives" : "focus dive", f === "small" ? 13 : 15, "semibold", { color: SOFT })),
          f === "small" ? null : HStack({ spacing: 5, padding: { top: f === "medium" ? 6 : 12 }, label: n + " of " + g + " focus dives done" }, Array.from({ length: g }, (_, i) => pearl(f === "medium" ? 12 : 16, i < n))));
      },
      bar: (h, wide, f) => wordKey("toggle", undefined, on ? "Stop" : over ? "Dive again" : "Dive", on ? "Stop the focus session" : "Start a focus session", h, wide || f === "small" ? 0 : 130, !on),
      week: (h, w) => week(ctx, h, w, day => ({ part: dives(ctx, day) / g, say: count(dives(ctx, day), "dive") })),
      facts: () => facts("1 pearl is " + lengthOf(ctx) + " minutes", week7(ctx, day => dives(ctx, day) >= g) + " of 7 goal days"),
    });
  },
  lockScreen: {
    circular: ctx => gauge(dives(ctx), goalOf(ctx), dives(ctx) + "/" + goalOf(ctx), "Focus"),
    rectangular: ctx => lines("timer", "Focus", live(ctx) ? Text({ timerInterval: [ctx.now, ctx.state.run.end], countsDown: true, font: 15, lineLimit: 1 }) : small15(dives(ctx) + " of " + goalOf(ctx) + " dives today"), live(ctx) ? Progress({ timerInterval: [ctx.state.run.start, ctx.state.run.end] }) : Progress({ value: Math.min(dives(ctx), goalOf(ctx)), total: goalOf(ctx) })),
    inline: ctx => live(ctx) ? HStack(Text("Focus"), Text({ date: ctx.state.run.end, style: "timer" })) : Text(dives(ctx) + " of " + goalOf(ctx) + " focus dives"),
  },
  control: ctx => ({ title: "Start or stop", value: dives(ctx) + " of " + goalOf(ctx) + " dives", icon: "timer", action: "toggle" }),
  extraWide: ctx => widget.render(ctx),
});
