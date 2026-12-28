// Builds dist/: wraps each widget.js as a module, and collects the icons and the font that the widgets use.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
const root = new URL("..", import.meta.url).pathname.replace(/%20/g, " ");
const dist = root + "dist/";
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist + "widgets", { recursive: true });
cpSync(root + "src", dist, { recursive: true });

const NODES = "VStack HStack ZStack Group Spacer Text Icon Path Rectangle RoundedRectangle Circle Ellipse Capsule Button List Header Gauge Progress".split(" ");
const names = readdirSync(root + "widgets").filter(n => !n.startsWith("."));
const icons = new Set(["caret-left", "caret-right"]);
for (const name of names) {
  const code = readFileSync(`${root}widgets/${name}/widget.js`, "utf8");
  for (const [, icon] of code.matchAll(/"([a-z]+(?:-[a-z]+)*)"/g)) icons.add(icon);
  writeFileSync(`${dist}widgets/${name}.js`, `export default ({ ${NODES.join(", ")} }) => {\nlet widget;\n${code}\nreturn widget;\n};\n`);
}
const found = {};
for (const icon of icons) for (const style of ["bold", "fill"]) {
  try { found[`${icon}/${style}`] = readFileSync(`${root}node_modules/@phosphor-icons/core/assets/${style}/${icon}-${style}.svg`, "utf8").match(/ d="([^"]+)"/)[1]; } catch { /* a string that is no icon */ }
}
writeFileSync(dist + "icons.js", "// Phosphor Icons, MIT\nexport default " + JSON.stringify(found) + ";\n");
cpSync(root + "node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2", dist + "nunito.woff2");
console.log(`dist: ${names.length} widgets, ${Object.keys(found).length} icons`);
