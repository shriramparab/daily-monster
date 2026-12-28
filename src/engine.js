// A small stand-in for WidgetKit: it takes the tree that a widget's render() returns, lays it out by SwiftUI's rules
// (a parent proposes a size, the child picks one), and patches the DOM so that changes can animate.
import icons from "./icons.js";

const TYPES = "VStack HStack ZStack Group Spacer Text Icon Path Rectangle RoundedRectangle Circle Ellipse Capsule Button List Header Gauge Progress".split(" ");
const SHAPES = new Set(["Path", "Rectangle", "RoundedRectangle", "Circle", "Ellipse", "Capsule"]);
const isNode = x => x && typeof x === "object" && x.$ === 1;
const flat = (list, path, out) => {
  list.forEach((kid, i) => {
    const key = path + i;
    if (Array.isArray(kid)) flat(kid, key + ".", out);
    else if (isNode(kid)) { kid.key ??= kid.props.id ?? key; out.push(kid); }
    else if (typeof kid === "string" || typeof kid === "number") out.push({ $: 1, type: "Text", props: {}, kids: [], text: String(kid), key });
  });
  return out;
};
const make = type => (...args) => {
  let props = {}, rest = [];
  for (const a of args) if (a && typeof a === "object" && !Array.isArray(a) && !isNode(a)) props = { ...props, ...a }; else rest.push(a);
  const node = { $: 1, type, props, kids: [] };
  if (type === "Text" || type === "Icon") node.text = rest.filter(x => x != null && x !== false).join("");
  else node.kids = flat(rest, "", []);
  return node;
};
export const nodes = Object.fromEntries(TYPES.map(type => [type, make(type)]));

// Fonts and colors
const FAMILY = { rounded: 'ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif', monospaced: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' };
const WEIGHT = { regular: 400, medium: 500, semibold: 600, bold: 700 };
const pen = document.createElement("canvas").getContext("2d");
const fontOf = (p, env, size) => `${WEIGHT[p.weight ?? "regular"] ?? 400} ${size}px ${FAMILY[p.design ?? env.design] ?? FAMILY.rounded}`;
const widths = new Map();
const widthOf = (text, font) => { const id = font + "|" + text; if (!widths.has(id)) { pen.font = font; widths.set(id, pen.measureText(text).width); } return widths.get(id); };
export const forgetFonts = () => widths.clear();
const NAMED = { primary: { light: "#000000", dark: "#FFFFFF" } };
const tone = (c, env) => { if (typeof c === "string") return NAMED[c] ? tone(NAMED[c], env) : c; if (c?.light !== undefined) return tone(c[env.mode], env); return "currentColor"; };
const POINT = { top: [0.5, 0], bottom: [0.5, 1], leading: [0, 0.5], trailing: [1, 0.5], topLeading: [0, 0], bottomTrailing: [1, 1], topTrailing: [1, 0], bottomLeading: [0, 1], center: [0.5, 0.5] };
const SIDE = { top: "to top", bottom: "to bottom", leading: "to left", trailing: "to right", topLeading: "to top left", bottomTrailing: "to bottom right" };
const css = (fill, env) => (fill?.linear ? `linear-gradient(${SIDE[fill.to ?? "bottom"]}, ${fill.linear.map(c => tone(c, env)).join(", ")})` : tone(fill, env));

// Size: what a node takes when it is offered w x h. null is "as large as you like to be".
const edge = (p, side) => { if (p == null) return 0; if (typeof p === "number") return p; return p[side] ?? p[side === "top" || side === "bottom" ? "vertical" : "horizontal"] ?? 0; };
const box = p => ({ t: edge(p, "top"), b: edge(p, "bottom"), l: edge(p, "leading"), r: edge(p, "trailing") });
const less = (n, by) => (n == null ? null : Math.max(0, n - by));
const FULL = "infinity";

function size(node, w, h, env) {
  const id = w + "|" + h;
  node.sizes ??= new Map();
  if (!node.sizes.has(id)) node.sizes.set(id, outer(node, w, h, env));
  return node.sizes.get(id);
}
// The order of SwiftUI's modifiers: padding, frame, margin.
function outer(node, w, h, env) {
  const p = node.props, m = box(p.margin), s = framed(node, less(w, m.l + m.r), less(h, m.t + m.b), env);
  return { w: Math.max(0, s.w + m.l + m.r), h: Math.max(0, s.h + m.t + m.b) };
}
function offer(p, w, h) {
  const cap = (fixed, max, n) => (fixed != null ? fixed : typeof max === "number" ? Math.min(max, n ?? max) : n);
  return [cap(p.width, p.maxWidth, w), cap(p.height, p.maxHeight, h)];
}
function framed(node, w, h, env) {
  const p = node.props, pad = box(p.padding), [iw, ih] = offer(p, w, h);
  const s = content(node, less(iw, pad.l + pad.r), less(ih, pad.t + pad.b), env), sw = s.w + pad.l + pad.r, sh = s.h + pad.t + pad.b;
  const fit = (fixed, min, max, own, n) => { if (fixed != null) return fixed; let v = own; if (max === FULL) v = Math.max(own, n ?? own); if (min != null) v = Math.max(min, v); return v; };
  return { w: fit(p.width, p.minWidth, p.maxWidth, sw, w), h: fit(p.height, p.minHeight, p.maxHeight, sh, h) };
}
const fontSize = p => (typeof p.font === "number" ? p.font : 17);
function textOf(node, env) {
  const p = node.props;
  if (p.timerInterval) {
    const s = Math.max(0, Math.ceil((p.timerInterval[1] - env.now) / 1000));
    env.live = true;
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  if (p.date != null) { env.live = true; const s = Math.max(0, Math.ceil((p.date - env.now) / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  return node.text;
}
function content(node, w, h, env) {
  const p = node.props, kids = node.kids;
  if (SHAPES.has(node.type)) return { w: w ?? 10, h: h ?? 10 };
  switch (node.type) {
    case "Text": { const f = fontSize(p), n = Math.ceil(widthOf(textOf(node, env), fontOf(p, env, f)) + 0.5); return { w: w == null ? n : Math.min(n, w), h: Math.ceil(f * 1.193) }; }
    case "Icon": { const f = fontSize(p) * 1.12; return { w: f, h: f }; }
    case "Spacer": return { w: w ?? p.minLength ?? 8, h: h ?? p.minLength ?? 8 };
    case "Gauge": return { w: 58, h: 58 };
    case "Progress": return { w: w ?? 100, h: 5 };
    case "HStack": case "Header": return line(node, w, h, env, "w", "h").own;
    case "VStack": return line(node, w, h, env, "h", "w").own;
    case "List": return { w: w ?? 100, h: h ?? 100 };
    default: { let s = { w: 0, h: 0 }; for (const kid of kids) { const k = size(kid, w, h, env); s = { w: Math.max(s.w, k.w), h: Math.max(s.h, k.h) }; } return s; }
  }
}
// A stack gives its least flexible children their room first, and shares what is left among the others.
function line(node, w, h, env, main, cross) {
  const along = main === "w", total = along ? w : h, other = along ? h : w, kids = node.kids, gap = node.props.spacing ?? 8;
  const ask = (kid, n) => {
    if (kid.type === "Spacer") return { [main]: n == null ? kid.props.minLength ?? 8 : Math.max(kid.props.minLength ?? 8, n), [cross]: 0 };
    return along ? size(kid, n, other, env) : size(kid, other, n, env);
  };
  const got = new Map(), space = gap * Math.max(0, kids.length - 1);
  if (total == null) for (const kid of kids) got.set(kid, ask(kid, null));
  else {
    const info = kids.map(kid => { const lo = ask(kid, 0)[main], hi = ask(kid, 1e5)[main]; return { kid, lo, flex: hi - lo, rank: kid.type === "Spacer" ? -1 : kid.props.layoutPriority ?? 0 }; });
    let left = total - space;
    for (const rank of [...new Set(info.map(i => i.rank))].sort((a, b) => b - a)) {
      const now = info.filter(i => i.rank === rank).sort((a, b) => a.flex - b.flex), later = info.filter(i => i.rank < rank).reduce((sum, i) => sum + i.lo, 0);
      let room = left - later;
      now.forEach((i, n) => { const s = ask(i.kid, Math.max(0, room / (now.length - n))); got.set(i.kid, s); room -= s[main]; left -= s[main]; });
    }
  }
  const sum = kids.reduce((n, kid) => n + got.get(kid)[main], 0) + space, wide = kids.reduce((n, kid) => Math.max(n, got.get(kid)[cross]), 0);
  return { got, gap, own: { [main]: sum, [cross]: wide } };
}

// Paint: a node at x, y in its parent becomes a plain description of a DOM element.
const share = (align = "center") => POINT[align] ?? [0.5, 0.5];
const px = n => Math.round(n * 100) / 100 + "px";
let marks = 0, drops = 0;
function paint(node, x, y, w, h, env, key) {
  const p = node.props, m = box(p.margin), s = framed(node, less(w, m.l + m.r), less(h, m.t + m.b), env), pad = box(p.padding);
  const left = x + m.l, top = y + m.t, inherit = p.color || p.design ? { ...env, color: p.color ?? env.color, design: p.design ?? env.design } : env;
  const style = { left: px(left), top: px(top), width: px(s.w), height: px(s.h) }, el = { tag: "div", key, style, attrs: {}, kids: [] };
  if (p.offset || p.rotation) style.transform = `translate(${px(p.offset?.x ?? 0)}, ${px(p.offset?.y ?? 0)}) rotate(${p.rotation ?? 0}deg)`;
  if (p.transition) el.enter = p.transition;
  if (p.effect) el.beat = p.effect.value;
  if (p.opacity != null) style.opacity = p.opacity;
  if (p.background) style.background = css(p.background, env);
  if (p.clip) style.borderRadius = "999px";
  if (p.cornerRadius) style.borderRadius = px(p.cornerRadius);
  if (p.border) style.boxShadow = `inset 0 0 0 ${p.border.width ?? 1}px ${tone(p.border.color, env)}`;
  if (p.label && node.type !== "Button") { el.attrs.role = "img"; el.attrs["aria-label"] = p.label; if (/^(Monster|Diver)\b/.test(p.label)) el.attrs["data-mon"] = ""; }
  // The frame offers this much to what is inside, and centers what is smaller.
  const [iw, ih] = offer(p, less(w, m.l + m.r), less(h, m.t + m.b)), cw = less(iw, pad.l + pad.r), ch = less(ih, pad.t + pad.b), c = content(node, cw, ch, inherit);
  const [ax, ay] = share(p.frameAlign ?? (node.type === "VStack" ? p.align : undefined)), ox = pad.l + (s.w - pad.l - pad.r - c.w) * ax, oy = pad.t + (s.h - pad.t - pad.b - c.h) * ay;
  const add = (kid, kx, ky, kw, kh) => el.kids.push(paint(kid, kx, ky, kw, kh, inherit, kid.key));
  if (SHAPES.has(node.type)) return shape(node, el, c, ox, oy, env);
  switch (node.type) {
    case "Text": {
      const f = fontSize(p), text = textOf(node, env), n = widthOf(text, fontOf(p, inherit, f)), k = n > c.w + 0.6 ? Math.max(p.minScale ?? 1, c.w / n) : 1;
      el.kids.push({ tag: "span", key: "t", text, roll: p.contentTransition === "numericText", attrs: {}, kids: [], style: { left: px(ox), top: px(oy), width: px(c.w + 1), height: px(c.h), lineHeight: px(c.h), font: `${WEIGHT[p.weight ?? "regular"]} ${px(f * k)}/${px(c.h)} ${FAMILY[p.design ?? inherit.design] ?? FAMILY.rounded}`, color: tone(p.color ?? env.color, env), fontVariantNumeric: p.monospacedDigit ? "tabular-nums" : "" } });
      if (n * k > c.w + 1.5) el.kids[0].style.textOverflow = "ellipsis";
      break;
    }
    case "Icon": el.kids.push({ tag: "svg", key: "i", attrs: { viewBox: "0 0 256 256", "aria-hidden": "true" }, style: { left: px(ox), top: px(oy), width: px(c.w), height: px(c.h) }, kids: [{ tag: "path", key: "p", attrs: { d: icons[`${node.text}/${p.style === "fill" ? "fill" : "bold"}`] ?? "", fill: tone(p.color ?? env.color, env) }, style: {}, kids: [] }] }); break;
    case "HStack": case "Header": case "VStack": {
      const along = node.type !== "VStack", l = line(node, cw, ch, inherit, along ? "w" : "h", along ? "h" : "w"), [kx, ky] = share(p.align);
      let at = 0;
      for (const kid of node.kids) {
        const k = l.got.get(kid);
        if (kid.type !== "Spacer") along ? add(kid, ox + at, oy + (c.h - k.h) * ky, k.w, ch == null ? k.h : Math.max(k.h, kid.props.maxHeight ? ch : k.h)) : add(kid, ox + (c.w - k.w) * kx, oy + at, kid.props.maxWidth ? cw : k.w, k.h);
        at += (along ? k.w : k.h) + l.gap;
      }
      break;
    }
    case "List": {
      const gap = p.spacing ?? 6, rh = size(node.kids[0], c.w, null, inherit).h, whole = Math.floor((c.h + gap) / (rh + gap) + 0.001), n = node.kids.length;
      const per = Math.max(1, n <= whole ? n : Math.floor((c.h - 24 + gap) / (rh + gap) + 0.001)), pages = Math.ceil(n / per), page = Math.min(env.pages[p.id] ?? 0, pages - 1);
      node.kids.slice(page * per, page * per + per).forEach((kid, i) => add(kid, ox, oy + i * (rh + gap), c.w, rh));
      if (pages > 1) [-1, 1].forEach(by => {
        const off = page + by < 0 || page + by >= pages;
        el.kids.push({ tag: "button", key: "page" + by, attrs: { type: "button", class: "press", "aria-label": by < 0 ? "Previous page" : "Next page", disabled: off }, on: () => env.turn(p.id, page + by), style: { left: px(ox + c.w / 2 + (by < 0 ? -36 : 4)), top: px(oy + c.h - 28), width: "32px", height: "28px", opacity: off ? 0.4 : 1 },
          kids: [{ tag: "svg", key: "i", attrs: { viewBox: "0 0 256 256", "aria-hidden": "true" }, style: { left: "8px", top: "6px", width: "16px", height: "16px" }, kids: [{ tag: "path", key: "p", attrs: { d: icons[by < 0 ? "caret-left/bold" : "caret-right/bold"], fill: tone(env.color, env) }, style: {}, kids: [] }] }] });
      });
      break;
    }
    case "Gauge": case "Progress": meter(node, el, c, ox, oy, env); break;
    default: { const [kx, ky] = share(p.align); for (const kid of node.kids) { const k = size(kid, cw, ch, inherit); add(kid, ox + (c.w - k.w) * kx, oy + (c.h - k.h) * ky, cw, ch); } }
  }
  if (node.type === "Button") {
    el.tag = "button";
    const words = [], read = n => { if (n.props.label) words.push(n.props.label); else if (n.type === "Text") words.push(n.text); else n.kids.forEach(read); };
    node.kids.forEach(read);
    Object.assign(el.attrs, { type: "button", class: "press", "data-act": p.action, "aria-label": p.label ?? words.join(", "), disabled: !!p.hidden });
    if (p.hidden) style.opacity = 0.35;
    el.on = e => env.act(p.action, p.args, e.currentTarget);
  }
  return el;
}

// Shapes
const n2 = n => Math.round(n * 100) / 100;
function outline(d, w, h) {
  const r = Math.min(w, h);
  let out = "", open = false;
  for (const [c, ...a] of d) {
    if (c === "Z") { out += "Z"; continue; }
    if (c === "A") {
      const [cx, cy, share, from, to] = a, R = share * r, at = deg => [cx * w + Math.cos(deg * Math.PI / 180) * R, cy * h + Math.sin(deg * Math.PI / 180) * R], full = Math.abs(to - from) >= 360, end = full ? from + 180 : to, [x0, y0] = at(from), [x1, y1] = at(end);
      out += `${open ? "L" : "M"}${n2(x0)} ${n2(y0)}A${n2(R)} ${n2(R)} 0 ${!full && Math.abs(end - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${n2(x1)} ${n2(y1)}`;
      if (full) out += `A${n2(R)} ${n2(R)} 0 0 1 ${n2(x0)} ${n2(y0)}`;
    } else out += c + a.map((n, i) => n2(n * (i % 2 ? h : w))).join(" ");
    open = true;
  }
  return out;
}
function shape(node, el, c, ox, oy, env) {
  const p = node.props, drawn = node.type === "Path" || p.stroke !== undefined;
  let { w, h } = c;
  if (node.type === "Circle") { const d = Math.min(w, h); ox += (w - d) / 2; oy += (h - d) / 2; w = h = d; }
  if (!drawn) {
    el.kids.push({ tag: "i", key: "s", attrs: {}, kids: [], style: { left: px(ox), top: px(oy), width: px(w), height: px(h), background: css(p.fill ?? env.color, env), borderRadius: node.type === "Rectangle" ? "0" : node.type === "RoundedRectangle" ? px(p.radius ?? 0) : node.type === "Capsule" ? px(Math.min(w, h) / 2) : "50%" } });
    return el;
  }
  const attrs = { fill: "none" }, defs = [], ink = fill => {
    if (!fill?.linear) return tone(fill, env);
    const id = "g" + ++marks, [x1, y1] = POINT[fill.from ?? "top"], [x2, y2] = POINT[fill.to ?? "bottom"];
    defs.push({ tag: "linearGradient", key: "g", style: {}, attrs: { id, gradientUnits: "userSpaceOnUse", x1: x1 * w, y1: y1 * h, x2: x2 * w, y2: y2 * h }, kids: fill.linear.map((col, i) => ({ tag: "stop", key: "c" + i, style: {}, kids: [], attrs: { offset: i / (fill.linear.length - 1), "stop-color": tone(col, env) } })) });
    return `url(#${id})`;
  };
  if (p.stroke !== undefined) Object.assign(attrs, { stroke: ink(p.stroke), "stroke-width": p.lineWidth ?? 1, "stroke-linecap": p.lineCap ?? "butt", "stroke-linejoin": "round", ...(p.dash ? { "stroke-dasharray": p.dash.join(" ") } : {}) });
  else attrs.fill = ink(p.fill ?? env.color);
  let mark = { tag: "path", key: "p", style: {}, kids: [], attrs };
  if (node.type === "Path") attrs.d = outline(p.d, w, h);
  else if (node.type === "Circle" || node.type === "Ellipse") mark = { ...mark, tag: "ellipse", attrs: { ...attrs, cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2 } };
  else mark = { ...mark, tag: "rect", attrs: { ...attrs, width: w, height: h, rx: node.type === "Capsule" ? Math.min(w, h) / 2 : p.radius ?? 0 } };
  el.kids.push({ tag: "svg", key: "v", attrs: { "aria-hidden": "true" }, style: { left: px(ox), top: px(oy), width: px(w), height: px(h) }, kids: [...defs, mark] });
  return el;
}
function meter(node, el, c, ox, oy, env) {
  const p = node.props, live = p.timerInterval, part = live ? (env.now - live[0]) / (live[1] - live[0]) : (p.value ?? 0) / (p.max ?? p.total ?? 1), k = Math.max(0, Math.min(1, part)), ink = tone(env.color, env);
  if (live) env.live = true;
  if (node.type === "Progress") {
    const bar = (key, w, o) => ({ tag: "i", key, attrs: {}, kids: [], style: { left: px(ox), top: px(oy), width: px(w), height: px(c.h), background: ink, opacity: o, borderRadius: "9px" } });
    el.kids.push(bar("a", c.w, 0.25), bar("b", c.w * k, 1));
    return;
  }
  const arc = (key, share, o) => ({ tag: "circle", key, style: {}, kids: [], attrs: { cx: 29, cy: 29, r: 26, fill: "none", stroke: ink, "stroke-width": 5, "stroke-linecap": "round", opacity: o, "stroke-dasharray": `${n2(163.4 * share)} 200`, transform: "rotate(-90 29 29)" } });
  const word = (key, text, top, f, wt) => ({ tag: "span", key, text, attrs: {}, kids: [], style: { left: "8px", top: px(top), width: "42px", height: px(f * 1.2), textAlign: "center", color: ink, font: `${wt} ${f}px/1.2 ${FAMILY.rounded}` } });
  el.kids.push({ tag: "svg", key: "v", attrs: { "aria-hidden": "true" }, style: { left: px(ox), top: px(oy), width: "58px", height: "58px" }, kids: [arc("a", 1, 0.25), ...(k ? [arc("b", k, 1)] : [])] }, word("n", p.valueLabel ?? "", 16, 14, 700), word("l", p.label ?? "", 33, 9, 600));
}

// iOS plays these at a change: a number rolls, a tapped icon bounces, a new part pops or drops in. No motion for those who asked for less.
const still = matchMedia("(prefers-reduced-motion: reduce)");
export const move = (el, frames, duration, more) => (still.matches || !el.animate || document.hidden || el.closest?.("[inert]") ? null : el.animate(frames, { duration, easing: "cubic-bezier(0.3, 1.35, 0.5, 1)", ...more }));

// DOM: keep each element that has the same key and tag, so that CSS can move it to its new place.
const SVG = new Set(["svg", "path", "ellipse", "rect", "circle", "linearGradient", "stop"]);
function patch(el, spec) {
  const old = el.$spec ?? { style: {}, attrs: {} };
  for (const k of Object.keys(old.style)) if (!(k in spec.style)) el.style[k] = "";
  for (const [k, v] of Object.entries(spec.style)) if (old.style[k] !== v) el.style[k] = v;
  for (const k of Object.keys(old.attrs)) if (!(k in spec.attrs)) el.removeAttribute(k);
  for (const [k, v] of Object.entries(spec.attrs)) if (old.attrs[k] !== v) v === false ? el.removeAttribute(k) : el.setAttribute(k, v === true ? "" : v);
  if (spec.text !== undefined && old.text !== spec.text) {
    el.textContent = spec.text;
    if (spec.roll && el.$spec) { const n = s => parseFloat(s.replace(/,/g, "")), up = !(n(spec.text) < n(old.text)); move(el, [{ transform: `translateY(${up ? 45 : -45}%)`, opacity: 0, filter: "blur(3px)" }, { transform: "none", opacity: 1, filter: "none" }], 320); }
  }
  if (spec.beat !== undefined && el.$spec && old.beat !== spec.beat && spec.beat) move(el, [{ scale: 1 }, { scale: 1.35, rotate: "-8deg", offset: 0.35 }, { scale: 0.92, offset: 0.7 }, { scale: 1 }], 420);
  el.onclick = spec.on ?? null;
  el.$spec = spec;
  if (spec.text === undefined) children(el, spec.kids);
}
function children(el, kids) {
  const had = new Map([...el.children].map(c => [c.$spec.key + c.$spec.tag, c]));
  let after = null;
  for (const kid of kids) {
    const id = kid.key + kid.tag;
    let c = had.get(id);
    const fresh = !c;
    if (c) had.delete(id); else c = SVG.has(kid.tag) ? document.createElementNS("http://www.w3.org/2000/svg", kid.tag) : document.createElement(kid.tag);
    patch(c, kid);
    const next = after ? after.nextSibling : el.firstChild;
    if (next !== c) el.insertBefore(c, next);
    if (kid.enter && fresh && el.$drawn) move(c, kid.enter.startsWith("move") ? [{ translate: "0 -46px", opacity: 0 }, { translate: "0 0", opacity: 1 }] : [{ scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1 }], 460, { delay: 40 * drops++, fill: "backwards" });
    after = c;
  }
  for (const c of had.values()) c.remove();
  el.$drawn = true;
}

// Draws a tree into el at w x h. Returns whether it has a clock in it, so that the host knows to draw it again each second.
export function draw(el, tree, w, h, { mode = "light", now = Date.now(), color = "primary", pages = {}, act = () => {}, turn = () => {} } = {}) {
  const p = tree.props, env = { mode, now, pages, act, turn, color: p.color ?? color, design: p.design ?? "rounded", live: false }, root = paint(tree, 0, 0, w, h, env, "root");
  el.style.background = p.containerBackground ? css(p.containerBackground, env) : "";
  drops = 0;
  children(el, [root]);
  return env.live;
}
