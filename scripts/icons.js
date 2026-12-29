const fs = require("fs"), path = require("path");
const names = `house music cloud-sun clipboard bot monitor layout-grid newspaper sparkles settings chevron-up chevron-down chevron-right chevron-left x play pause skip-back skip-forward volume-2 volume-x sun moon cloud cloud-moon cloud-fog cloud-drizzle cloud-rain cloud-snow cloud-lightning wifi bluetooth shield moon-star mic mic-off power clock crop maximize scan-text video smartphone pipette captions radio search copy trash-2 pin pin-off plus check send square refresh-cw lock log-out rotate-ccw droplet wind gauge sunrise sunset thermometer cpu memory-stick hard-drive folder file languages wand-sparkles keyboard image external-link list-todo sticky-note timer calculator history download upload user palette party-popper paw-print audio-lines zap mouse-pointer-2 globe app-window minimize-2 battery-charging battery-medium camera eye eye-off move type case-sensitive arrow-left-right list-music disc-3 message-square pencil star snowflake sliders-horizontal info corner-down-left square-pen layers umbrella locate-fixed circle-stop link bell-off activity`.split(" ");
const out = {};
for (const n of names) {
  const f = path.join(__dirname, "..", "node_modules", "lucide-static", "icons", n + ".svg");
  if (!fs.existsSync(f)) { console.log("missing", n); continue; }
  out[n] = fs.readFileSync(f, "utf8").replace(/<!--.*?-->/s, "").replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/\s+/g, " ").trim();
}
fs.writeFileSync(path.join(__dirname, "..", "renderer", "icons.js"), "/* Lucide icons, ISC license */\nwindow.ICONS=" + JSON.stringify(out) + ";\n");
