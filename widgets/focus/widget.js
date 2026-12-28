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
const iconKey = (action, args, icon, label, d, main, hidden) => Button({ action, args, hidden }, key(d, d, main, Icon(icon, { label, font: 17, weight: "bold", color: main ? MAIN_INK : INK })));
const wordKey = (action, args, word, label, h, w, main, hidden) => Button({ action, args, hidden }, key(h, w, main, t(word, 15, "bold", { label, color: main ? MAIN_INK : INK, minScale: 0.7, padding: { horizontal: 8 } })));

// The monster: horns, odd eyes, one tooth, always a smile. All in a box of s x s, feet at the bottom. o: arms, back and gear of this widget.
const FUR = "#7350FA", FUR_HIGH = "#B7A5FF", FUR_LOW = "#4320C4", HORN = "#FFE7BF", SUN = "#FFC62E", SUN_LOW = "#E08A00", MOUTH = "#2A0F5C", ROSE = "#FF7F9E";
const ARMS = { rest: [0.1, 0.74, 0.9, 0.74], up: [0.07, 0.26, 0.93, 0.26], wave: [0.07, 0.72, 0.94, 0.4] };
function monster(s, mood, o = {}) {
  const at = (d, paint) => Path({ d, width: s, height: s, ...paint }), pen = (color, w) => ({ stroke: color, lineWidth: Math.max(1, s * w), lineCap: "round" });
  const oval = (x, y, w, h, fill, more) => Ellipse({ fill, width: s * w, height: s * h, offset: { x: s * (x - w / 2), y: s * (y - h / 2) }, ...more });
  const shut = mood === "asleep", party = mood === "party", open = party || mood === "cheerful", fine = s >= 30, [ax, ay, bx, by] = ARMS[o.arms ?? "rest"];
  const look = mood === "curious" ? 0.16 : mood === "brave" ? -0.1 : 0.02, kit = { at, pen, oval, s };
  const eye = (x, y, d) => shut ? at([["M", x - d * 0.4, y], ["Q", x, y + d * 0.45, x + d * 0.4, y]], pen("#FFFFFF", 0.05))
    : party ? at([["M", x - d * 0.4, y + d * 0.2], ["Q", x, y - d * 0.6, x + d * 0.4, y + d * 0.2]], pen("#FFFFFF", 0.06))
    : [oval(x, y, d, d, "#FFFFFF"), oval(x + d * 0.14, y - d * look, d * 0.56, d * 0.56, "#1B1050"), oval(x + d * 0.24, y - d * (look + 0.12), d * 0.2, d * 0.2, "#FFFFFF"),
      mood === "drowsy" || mood === "brave" ? at([["A", x, y, d * 0.53, 180, 360], ["Z"]], { fill: "#5A35E0" }) : null];
  return ZStack({ align: "topLeading", width: s, height: s, label: o.label ?? "Monster", accentable: true },
    o.back?.(kit), at([["M", 0.2, 0.57], ["L", ax, ay], ["M", 0.8, 0.57], ["L", bx, by]], pen(FUR_LOW, 0.1)),
    at([["M", 0.38, 0.78], ["L", 0.35, 0.94], ["M", 0.62, 0.78], ["L", 0.65, 0.94]], pen(FUR_LOW, 0.11)),
    [0.35, 0.65].map(x => Capsule({ fill: down(SUN, SUN_LOW), width: s * 0.23, height: s * 0.12, offset: { x: s * (x - 0.09), y: s * 0.88 } })),
    at([["M", 0.25, 0.34], ["Q", 0.13, 0.16, 0.17, 0.02], ["Q", 0.35, 0.06, 0.45, 0.2], ["Z"], ["M", 0.75, 0.34], ["Q", 0.87, 0.16, 0.83, 0.02], ["Q", 0.65, 0.06, 0.55, 0.2], ["Z"]], { fill: down(HORN, "#E9A94F") }),
    at([["M", 0.5, 0.13], ["C", 0.74, 0.13, 0.82, 0.32, 0.85, 0.56], ["C", 0.88, 0.8, 0.7, 0.88, 0.5, 0.88], ["C", 0.3, 0.88, 0.12, 0.8, 0.15, 0.56], ["C", 0.18, 0.32, 0.26, 0.13, 0.5, 0.13], ["Z"]], { fill: lit(FUR_HIGH, FUR, FUR_LOW) }),
    fine ? [oval(0.5, 0.79, 0.4, 0.15, "#FFFFFF", { opacity: 0.2 }), oval(0.23, 0.6, 0.11, 0.07, ROSE, { opacity: 0.85 }), oval(0.79, 0.58, 0.1, 0.07, ROSE, { opacity: 0.85 })] : null,
    eye(0.39, 0.42, 0.28), eye(0.65, 0.4, 0.22), mood === "brave" ? oval(0.27, 0.56, 0.06, 0.1, "#9FE0FF") : null,
    open ? [at([["M", 0.35, 0.6], ["Q", 0.52, 0.65, 0.69, 0.58], ["Q", 0.67, 0.81, 0.52, 0.81], ["Q", 0.38, 0.81, 0.35, 0.6], ["Z"]], { fill: MOUTH }), oval(0.53, 0.755, 0.18, 0.08, ROSE)]
      : at([["M", 0.36, 0.6], ["Q", 0.53, 0.8, 0.7, 0.58]], pen(MOUTH, 0.055)),
    at(open ? [["M", 0.43, 0.615], ["L", 0.53, 0.625], ["L", 0.485, 0.715], ["Z"]] : [["M", 0.43, 0.665], ["L", 0.53, 0.69], ["L", 0.475, 0.765], ["Z"]], { fill: "#FFFFFF" }), o.gear?.(kit));
}
const put = (x, y, node) => Group({ offset: { x, y } }, node);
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

const lengthOf = ctx => settingsOf(ctx).focusLength, goalOf = ctx => settingsOf(ctx).dailyGoal;
const live = ctx => !!ctx.state.run && ctx.now < ctx.state.run.end;
const ended = ctx => !!ctx.state.run && ctx.now >= ctx.state.run.end;
const dives = (ctx, day = dayNow(ctx)) => (ctx.state.log[day] ?? 0) + (ended(ctx) && dayOf(ctx.state.run.end, ctx.timeZone) === day ? 1 : 0);   // a dive that has ended counts at once, and moves into the log at the next tap
const clock = (ctx, ms) => formatOf(ctx.locale, ctx.units.hours === 12 ? { hour: "numeric", minute: "2-digit", hour12: true, timeZone: ctx.timeZone } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ctx.timeZone }).format(new Date(ms));
const helmet = ({ at, oval, s }) => [Circle({ fill: "#D9FBFF", opacity: 0.2, width: s * 0.88, height: s * 0.88, offset: { x: s * 0.06, y: 0 } }), Circle({ stroke: SUN, lineWidth: Math.max(1.2, s * 0.05), width: s * 0.86, height: s * 0.86, offset: { x: s * 0.07, y: s * 0.01 } }),
  at([["M", 0.2, 0.26], ["Q", 0.25, 0.14, 0.36, 0.09]], { stroke: "#FFFFFF", lineWidth: Math.max(1.2, s * 0.05), lineCap: "round" })];
const pearl = (d, on) => Circle({ fill: on ? lit("#FFFFFF", "#F3E3F5", "#B79CCB") : DOT, width: d, height: d, accentable: on });

// The sea: a surface, a rope with a mark at each quarter, the sand. The diver hangs at the share of the time that is gone.
function scene(ctx, w, h, f) {
  const [floor, size, mid] = { small: [102, 38, 128], medium: [102, 46, 270], large: [178, 62, 262], extraLarge: [242, 82, 250], extraWide: [290, 88, 280] }[f], cx = mid * w / (f === "small" ? 162 : f === "extraWide" ? 371 : 342), r = ctx.state.run;
  const gone = r ? Math.min(1, Math.max(0, (ctx.now - r.start) / (r.end - r.start))) : 0, top = 14, y = top + gone * (floor - size - top + 2), n = 6;
  const wave = (base, fill) => Path({ d: [["M", 0, 0], ["L", 0, base / h], ...Array.from({ length: n }, (_, i) => ["Q", (i + 0.5) / n, (base + 7) / h, (i + 1) / n, base / h]), ["L", 1, 0], ["Z"]], width: w, height: h, fill });
  const sand = (a, b, c, fill) => Path({ d: [["M", 0, a / h], ["Q", 0.6, b / h, 1, c / h], ["L", 1, 1], ["L", 0, 1], ["Z"]], width: w, height: h, fill });
  return ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading" }, wave(8, "#4FB9BF"), wave(4, "#A9ECEA"),
    Path({ d: [["M", cx / w, 12 / h], ["L", cx / w, floor / h]], stroke: "#FFFFFF", opacity: 0.45, lineWidth: 2, dash: [4, 4], width: w, height: h }),
    sand(floor + 6, floor - 14, floor - 6, down("#D9A95C", "#8A6330")), sand(floor + 8, floor - 2, floor + 4, down("#FFDFA0", "#C08B45")), gone === 1 ? shade(cx - size * 0.35, floor - size * 0.06, size * 0.7) : null,
    live(ctx) ? [[0.62, 0.1, 0.13], [0.74, -0.06, 0.09]].map(([x, v, d]) => Circle({ fill: "#FFFFFF", opacity: 0.45, width: size * d, height: size * d, offset: { x: cx - size / 2 - size * (x - 0.5), y: y + size * v + 4 } })) : null,
    put(cx - size / 2, y, monster(size, gone === 1 ? "party" : r ? "cheerful" : "curious", { arms: gone === 1 ? "up" : "wave", label: gone === 1 ? "Diver on the sea floor" : r ? "Diver on the way down" : "Diver at the surface", gear: helmet })));
}

widget = {
  layout: 2,
  settings: {
    focusLength: { title: "Focus (minutes)", type: "number", min: 5, max: 60, step: 5, default: 25 },
    dailyGoal: { title: "Daily goal", type: "number", min: 1, max: 8, step: 1, default: 4 },
  },
  initialState: { log: {}, run: null },
  refreshMinutes: 720,
  relevantNow(ctx) { return live(ctx); },
  timeline(ctx) {
    const r = ctx.state.run, steps = live(ctx) ? [0.2, 0.4, 0.6, 0.8].map(p => r.start + p * (r.end - r.start)).concat(r.end + 500) : [];
    return [...steps.filter(at => at > ctx.now).map(at => ({ at, state: {} })), ...midnights(ctx.now)].sort((a, b) => a.at - b.at);
  },
  actions: {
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
        const o = { font, weight: "bold", color: INK, lineLimit: 1, minScale: 0.6, accentable: true, width: f === "small" ? 86 : font * 5, height: Math.ceil(font * 1.22), frameAlign: "leading" };
        return VStack({ align: "leading", spacing: 0 }, on ? Text({ timerInterval: [ctx.now, ctx.state.run.end], countsDown: true, monospacedDigit: true, ...o }) : Text(over ? "Done" : lengthOf(ctx) + ":00", o),
          t(on ? (f === "small" ? "to " : "focus until ") + clock(ctx, ctx.state.run.end) : f !== "small" ? n + " of " + g + " focus dives" : over || n ? n + " of " + g + " dives" : "focus dive", f === "small" ? 13 : 15, "semibold", { color: SOFT }),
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
};
