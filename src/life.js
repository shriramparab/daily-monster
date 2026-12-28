// What the browser adds and iOS cannot do: eyes that follow the pointer, blinks, and a reaction to each tap.
import { move } from "./engine.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)"), PUPIL = "rgb(27, 16, 80)", WHITE = "rgb(255, 255, 255)";
const monsters = root => [...root.querySelectorAll('[data-act="dress"]')].filter(m => !m.closest("[inert]"));
const lives = () => ["fit", "home"].flatMap(id => monsters(document.getElementById(id)));
const body = m => m.firstElementChild;
// An eye is 3 neighbors in the drawing: the white, the pupil and its glint.
const eyes = m => [...m.querySelectorAll("i")].filter(i => getComputedStyle(i).backgroundColor === PUPIL).map(pupil => { const at = pupil.parentElement; return { pupil, white: at.previousElementSibling?.firstElementChild, glint: at.nextElementSibling?.firstElementChild }; });

let pointer = null, asked = false;
function gaze() {
  asked = false;
  for (const m of lives()) for (const { pupil, glint } of eyes(m)) {
    const r = pupil.getBoundingClientRect(), dx = pointer ? pointer.x - r.x - r.width / 2 : 0, dy = pointer ? pointer.y - r.y - r.height / 2 : 0, far = Math.hypot(dx, dy) || 1, d = pupil.offsetWidth * 0.3 * Math.min(1, far / 60);
    const by = pointer ? `${(dx / far * d).toFixed(1)}px ${(dy / far * d).toFixed(1)}px` : "";
    pupil.style.translate = by; if (glint) glint.style.translate = by;
  }
}
const look = p => { pointer = p; if (!asked && !calm.matches) { asked = true; requestAnimationFrame(gaze); } };
addEventListener("pointermove", e => { if (e.pointerType === "mouse") look({ x: e.clientX, y: e.clientY }); });
addEventListener("pointerdown", e => look({ x: e.clientX, y: e.clientY }));
document.documentElement.addEventListener("pointerleave", () => look(null));

function blink() {
  if (!document.hidden) for (const m of lives()) for (const eye of eyes(m)) for (const part of [eye.white, eye.pupil, eye.glint]) if (part) move(part, [{ scale: "1 1" }, { scale: "1 0.08", offset: 0.45 }, { scale: "1 1" }], 170, { easing: "ease-in-out" });
  setTimeout(blink, 2200 + Math.random() * 3200);
}
setTimeout(blink, 1500);

// Small dots that fly out of a place, in the window's own pixels.
function burst(rect, colors, n, reach, fall) {
  if (calm.matches || document.hidden || !rect.width) return;
  for (let i = 0; i < n; i++) {
    const bit = document.createElement("i"), turn = Math.PI * 2 * (i + Math.random() * 0.6) / n, far = reach * (0.6 + Math.random() * 0.6), size = 5 + Math.random() * 6, x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    bit.className = "bit";
    bit.style.cssText = `width:${size}px;height:${fall && i % 2 ? size * 1.8 : size}px;border-radius:${fall && i % 2 ? 2 : 99}px;background:${colors[i % colors.length]}`;
    document.body.append(bit);
    const dx = Math.cos(turn) * far, dy = Math.sin(turn) * far - (fall ? reach * 0.7 : 0);
    const run = bit.animate([{ transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 1 }, { transform: `translate(${x + dx}px, ${y + dy}px) rotate(${turn * 90}deg)`, opacity: 1, offset: 0.45, easing: "ease-in" }, { transform: `translate(${x + dx * 1.25}px, ${y + dy + (fall ? reach * 1.8 : 0)}px) rotate(${turn * 220}deg) scale(0.6)`, opacity: 0 }], { duration: fall ? 1300 + Math.random() * 400 : 520, easing: "cubic-bezier(0.1, 0.7, 0.3, 1)", fill: "forwards" });
    run.onfinish = run.oncancel = () => bit.remove();
  }
}

const HOP = [{ translate: "0 0", scale: "1 1" }, { translate: "0 0", scale: "1.18 0.78", offset: 0.18 }, { translate: "0 -38%", scale: "0.9 1.14", offset: 0.5 }, { translate: "0 0", scale: "1.14 0.84", offset: 0.8 }, { translate: "0 0", scale: "1 1" }];
const SHAKE = [0, -7, 6, -4, 2, 0].map(x => ({ translate: `${x}% 0` }));

// kind: add, back, win or dress. from: the button that was tapped.
export function react(from, kind, fur) {
  const widget = from.closest(".widget"), m = widget && monsters(widget)[0];
  if (kind === "add" || kind === "win") burst(from.getBoundingClientRect(), [fur, "#FFC62E", "#FFFFFF"], 9, 44);
  if (!m) return;
  if (kind === "dress") return burst(m.getBoundingClientRect(), [fur, "#FFC62E", "#FF7F9E"], 12, 70);
  if (kind === "back") return move(body(m), SHAKE, 420, { easing: "ease-in-out" });
  move(body(m), HOP, kind === "win" ? 520 : 480, { easing: "ease-in-out", iterations: kind === "win" ? 3 : 1 });
  if (kind === "win") burst(m.getBoundingClientRect(), [fur, "#FFC62E", "#FF7F9E", "#2E9BEA", "#22B07D"], 34, 130, true);
}
