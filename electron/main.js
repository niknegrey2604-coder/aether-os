const { app, BrowserWindow, ipcMain, clipboard, shell, Tray, Menu, nativeImage, globalShortcut, screen, dialog, session, desktopCapturer, safeStorage, net } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawn, execFile } = require("child_process");
const C = require("../renderer/core.js");
const native = require("./native.js");
const speech = require("./speech.js");
const createAgent = require("./agent.js");

const ROOT = path.join(__dirname, "..");
const DATA = app.getPath("userData");
const STORE = path.join(DATA, "state.json");
const CLIPS = path.join(DATA, "clips");
const MODEL = app.isPackaged ? path.join(process.resourcesPath, "asr") : path.join(ROOT, "models", "asr");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function logLine(t) { try { fs.mkdirSync(DATA, { recursive: true }); fs.appendFileSync(path.join(DATA, "aether.log"), new Date().toISOString() + " " + t + "\n"); } catch {} }
process.on("uncaughtException", (e) => logLine("uncaught " + (e && e.stack || e)));
process.on("unhandledRejection", (e) => logLine("rejection " + (e && e.stack || e)));

if (!app.requestSingleInstanceLock()) { app.exit(0); }

let win, tray, sys, media, agent, state;
let rects = [], ignoring = true, hold = false, away = false, expanded = false;
let skipClip = 0, lastHash = "";
let apps = null, curMedia = {}, art = "";

const DEF = { v: 2, clipboard: [], shelf: [], notes: "", todos: [], widgets: {}, chats: [], settings: { character: "eyes", pet: "none", holiday: "dates", snow: 0, t9: true, city: "Москва", lat: 55.7558, lon: 37.6173, model: "cloud", assistantName: "Альтрон", theme: "midnight", voice: "altron", speak: true, wake: false, control: true, glass: true, opacity: 70, dnd: false, autoCollapse: true } };

function loadState() {
  let s = {};
  try { s = JSON.parse(fs.readFileSync(STORE, "utf8")); } catch {}
  if (s.settings && s.settings.city === "Лос-Анджелес") {
    s.settings.city = "Москва"; s.settings.lat = 55.7558; s.settings.lon = 37.6173; s.settings.located = true; s.settings.cityFixed = true;
  }
  if (s.v !== 2) {
    const o = s.settings || {};
    s = { notes: s.notes || "", todos: s.todos || [], clipboard: (s.clipboard || []).filter((c) => c.type === "text").slice(0, 50), settings: o.city ? { city: o.city, lat: o.lat, lon: o.lon } : {} };
  }
  return { ...DEF, ...s, settings: { ...DEF.settings, ...(s.settings || {}) } };
}
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(flush, 300); }
function flush() { if (!state) return; fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(STORE + ".tmp", JSON.stringify(state)); fs.renameSync(STORE + ".tmp", STORE); }
const send = (ch, d) => { if (win && !win.isDestroyed()) win.webContents.send(ch, d); };

/* ---------- сеть ---------- */
async function http(url, o = {}) {
  const sig = AbortSignal.timeout(o.timeout || 20000);
  const r = await fetch(url, { method: o.method || "GET", headers: o.headers, body: o.body, signal: o.signal ? AbortSignal.any([sig, o.signal]) : sig });
  return { status: r.status, text: await r.text() };
}
C.setHttp(http);

async function ollamaModels() {
  try { const d = await C.json("http://127.0.0.1:11434/api/tags", { timeout: 1500 }); return [...new Map((d.models || []).filter((m) => !/embed/.test(m.name)).reverse().map((m) => [m.digest, m])).values()].reverse(); } catch { return []; }
}
function apiKey() { try { return state.secret ? safeStorage.decryptString(Buffer.from(state.secret, "base64")) : ""; } catch { return ""; } }
const cfg = () => ({ model: state.settings.model, apiUrl: state.settings.apiUrl, apiModel: state.settings.apiModel, apiKey: apiKey() });
async function bestLocal() {
  const ms = (await ollamaModels()).filter((m) => !/llava|moondream/.test(m.name));
  const pref = ["qwen3", "qwen2.5:7b", "qwen2.5", "llama3", "gemma"];
  for (const p of pref) { const m = ms.find((x) => x.name.startsWith(p)); if (m) return m.name; }
  return ms[0] && ms[0].name;
}
async function chat(c, messages, opt) {
  const local = c.model === "cloud" ? await bestLocal() : null;
  try { return await C.chat(c, messages, local ? { ...opt, quick: true } : opt); }
  catch (e) {
    if (opt && opt.signal && opt.signal.aborted) throw e;
    logLine("chat fail " + c.model + " " + e.message);
    if (c.model === "cloud") { if (local) return C.chat({ model: local }, messages, opt); }
    else if (c.model !== "custom") return C.chat({ model: "cloud" }, messages, opt);
    throw e;
  }
}
async function screenCfg() {
  const c = cfg();
  if (c.model !== "cloud") return c;
  const l = await bestLocal();
  return l ? { model: l } : c;
}

async function youtube(q) {
  const html = await C.get("https://www.youtube.com/results?hl=ru&search_query=" + encodeURIComponent(q), { headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36", "accept-language": "ru-RU,ru", cookie: "SOCS=CAI" } });
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  const out = [];
  const walk = (o) => {
    if (!o || typeof o !== "object" || out.length >= 15) return;
    if (o.videoRenderer) {
      const v = o.videoRenderer, txt = (x) => (x && (x.simpleText || (x.runs || []).map((r) => r.text).join(""))) || "";
      out.push({ title: txt(v.title), artist: txt(v.ownerText), len: txt(v.lengthText), art: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`, url: "https://www.youtube.com/watch?v=" + v.videoId, kind: "yt" });
      return;
    }
    for (const k in o) walk(o[k]);
  };
  if (m) walk(JSON.parse(m[1]));
  return out;
}

/* ---------- приложения ---------- */
const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []);
async function getApps() {
  if (!apps) apps = arr(await media.call("apps", {}, 20000).catch(() => [])).filter((a) => !/uninstall|деинстал|удал|readme|help|справк|documentation|website|manual/i.test(a.n) && !/^https?:/.test(a.id));
  return apps;
}
async function findApp(q) {
  const list = await getApps();
  const k = C.findApp(q);
  if (k) {
    if (k.match === "browser") return null;
    const re = new RegExp("^(" + k.match + ")( desktop)?$", "i");
    const hit = list.find((a) => re.test(a.n)) || list.find((a) => new RegExp("^(" + k.match + ")", "i").test(a.n));
    if (hit) return hit;
    const fb = { "Блокнот": "notepad.exe", "Калькулятор": "calc.exe", "Проводник": "explorer.exe", "Paint": "mspaint.exe", "Диспетчер задач": "taskmgr.exe", "Параметры": "ms-settings:" }[k.name];
    return fb ? { n: k.name, exe: fb } : null;
  }
  const r = createAgent.rank(q, list);
  return r[0] && r[0].s >= 0.7 ? r[0] : null;
}
function launch(a) {
  if (a.exe) { if (a.exe.startsWith("ms-")) return shell.openExternal(a.exe); spawn(a.exe, [], { detached: true, stdio: "ignore" }).on("error", () => {}).unref(); return; }
  spawn("explorer.exe", ["shell:AppsFolder\\" + a.id], { detached: true, stdio: "ignore" }).unref();
}
async function open(url) {
  if (!/^(https?|mailto|tg|spotify|ms-settings|ms-screenclip|ms-phone):/i.test(url)) throw new Error("Недопустимая ссылка");
  await shell.openExternal(url);
}

/* ---------- система ---------- */
async function withHidden(fn) {
  const was = win && win.isVisible();
  if (was) { win.setOpacity(0); await sleep(180); }
  try { return await fn(); } finally { if (was && win) win.setOpacity(1); }
}
const grab = (o) => withHidden(() => sys.call("shot", o));
async function ocrFile(f) { return arr(await media.call("ocr", { f }, 20000)); }
async function ocr() { const f = await grab({ png: true }); try { return await ocrFile(f); } finally { fs.unlink(f, () => {}); } }
function saveShot(img) {
  const dir = path.join(app.getPath("pictures"), "Aether"); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "Aether " + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".png");
  fs.writeFileSync(file, img.toPNG()); clipboard.writeImage(img); return file;
}
async function screenshot() { const f = await grab({ png: true }); const img = nativeImage.createFromPath(f); fs.unlink(f, () => {}); return saveShot(img); }
async function makeVideo(q) {
  const url = state.settings.videoUrl;
  if (!url) return { error: "no video model" };
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...(state.settings.apiKey ? { Authorization: "Bearer " + state.settings.apiKey } : {}) }, body: JSON.stringify({ prompt: q, model: state.settings.videoModel || undefined }), signal: AbortSignal.timeout(120000) });
  if (!r.ok) return { error: "HTTP " + r.status };
  const d = await r.json().catch(() => ({}));
  const out = d.url || d.video || (d.data && d.data[0] && (d.data[0].url || d.data[0].video));
  return out ? { url: out } : { error: "empty" };
}
function power(a) {
  const sd = (args) => new Promise((r) => execFile("shutdown.exe", args, { windowsHide: true }, () => r(true)));
  if (a === "lock") return sys.call("lock");
  if (a === "sleep") return sys.call("sleep", {}, 600000).catch(() => {});
  if (a === "reboot") return sd(["/r", "/t", "15"]);
  if (a === "shutdown") return sd(["/s", "/t", "15"]);
  if (a === "cancel") return sd(["/a"]);
}
let confirmRes = null;
function confirm(text) { send("confirm", text); setIgnore(false); return new Promise((r) => { confirmRes = r; setTimeout(() => { if (confirmRes === r) { confirmRes = null; r(false); } }, 30000); }); }
let localPlayer = false;
async function mediaCmd(c, t) {
  if (localPlayer) { send("player", c); return true; }
  return media.call("mcmd", { c, t }).catch(() => false);
}

/* ---------- буфер ---------- */
function addClip(item) {
  state.clipboard = [item, ...state.clipboard.filter((c) => c.pin || !(c.type === "text" && item.type === "text" && c.text === item.text))];
  const keep = [], drop = [];
  state.clipboard.forEach((c, i) => (i < 80 || c.pin ? keep : drop).push(c));
  drop.forEach(dropClip); state.clipboard = keep; save();
  send("clip", { item, list: state.clipboard });
}
function dropClip(c) { if (c.file) fs.unlink(path.join(CLIPS, c.file), () => {}); }
function onClip() {
  if (Date.now() < skipClip) return;
  const formats = clipboard.availableFormats();
  if (formats.some((f) => /ExcludeClipboardContentFromMonitorProcessing/i.test(f))) return;
  const text = clipboard.readText();
  if (text.trim()) {
    if (lastHash === text) return; lastHash = text;
    return addClip({ id: Date.now(), type: "text", text: text.slice(0, 20000), at: Date.now() });
  }
  const img = clipboard.readImage();
  if (img.isEmpty()) return;
  const png = img.toPNG(); const h = require("crypto").createHash("md5").update(png).digest("hex");
  if (h === lastHash) return; lastHash = h;
  fs.mkdirSync(CLIPS, { recursive: true });
  const id = Date.now(), file = id + ".png", sz = img.getSize();
  fs.writeFileSync(path.join(CLIPS, file), png);
  const th = img.resize({ width: Math.min(360, sz.width) });
  addClip({ id, type: "image", text: `Изображение ${sz.width}×${sz.height}`, file, thumb: "data:image/jpeg;base64," + th.toJPEG(75).toString("base64"), at: id });
}
function copyClip(c) {
  skipClip = Date.now() + 800;
  if (c.type === "image") clipboard.writeImage(nativeImage.createFromPath(path.join(CLIPS, c.file)));
  else { clipboard.writeText(c.text); lastHash = c.text; }
}
async function pasteBack() { await sleep(100); await sys.call("win", { op: "focus" }); await sleep(100); await sys.call("keys", { k: "ctrl+v" }); }

/* ---------- окно ---------- */
function setIgnore(v) { if (!win || ignoring === v) return; ignoring = v; win.setIgnoreMouseEvents(v, { forward: true }); }
function bounds() { const b = screen.getPrimaryDisplay().bounds; return { x: b.x, y: b.y, width: b.width, height: b.height - 1 }; }
function createWindow() {
  win = new BrowserWindow({
    ...bounds(), frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    alwaysOnTop: true, skipTaskbar: true, hasShadow: false, thickFrame: false, backgroundColor: "#00000000", show: false, title: "Aether OS",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required" }
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.setWindowOpenHandler(({ url }) => { open(url).catch(() => {}); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.on("console-message", (e) => { if (e.level === "error" || e.level === 3) logLine("ui: " + e.message + " @" + e.lineNumber); });
  win.webContents.on("render-process-gone", (_e, d) => { logLine("gone " + d.reason); if (d.reason !== "clean-exit") win.reload(); });
  win.once("ready-to-show", () => { win.setBounds(bounds()); win.showInactive(); });
  win.on("blur", () => send("blur"));
  win.on("closed", () => { win = null; });
  win.loadFile(path.join(ROOT, "renderer", "index.html"));
  screen.on("display-metrics-changed", () => win && win.setBounds(bounds()));
}

let prevCpu = null;
function stats() {
  let idle = 0, all = 0;
  for (const c of os.cpus()) { idle += c.times.idle; for (const k in c.times) all += c.times[k]; }
  const cpu = prevCpu ? Math.round(100 * (1 - (idle - prevCpu.idle) / Math.max(1, all - prevCpu.all))) : 0;
  prevCpu = { idle, all };
  let disk = null; try { const s = fs.statfsSync("C:\\"); disk = { total: s.blocks * s.bsize / 2 ** 30, free: s.bavail * s.bsize / 2 ** 30 }; } catch {}
  return { cpu, memUsed: (os.totalmem() - os.freemem()) / 2 ** 30, memTotal: os.totalmem() / 2 ** 30, disk, uptime: os.uptime(), host: os.hostname(), cpuName: os.cpus()[0].model.trim() };
}

const VOICES = { altron: ["ru-RU-DmitryNeural", { rate: "+4%", pitch: "-12Hz" }], dmitry: ["ru-RU-DmitryNeural", {}], svetlana: ["ru-RU-SvetlanaNeural", {}], andrew: ["en-US-AndrewMultilingualNeural", {}], ava: ["en-US-AvaMultilingualNeural", {}] };

const H = {
  "init": () => { const d = screen.getPrimaryDisplay(); const { secret, ...pub } = state; return { state: pub, hasKey: !!secret, work: d.workArea, bounds: d.bounds, version: app.getVersion(), autostart: app.getLoginItemSettings().openAtLogin }; },
  "save": (p) => { const { clipboard: _c, secret: _s, ...rest } = p; state = { ...state, ...rest, settings: { ...state.settings, ...(rest.settings || {}) } }; save(); return true; },
  "http": ({ url, opt }) => { if (!/^(https:\/\/|http:\/\/127\.0\.0\.1:11434\/)/.test(url)) throw new Error("bad url"); return http(url, opt); },
  "open": (u) => open(u),
  "quit": () => app.quit(),
  "autostart": (v) => { app.setLoginItemSettings({ openAtLogin: !!v }); return !!v; },
  "backdrop": async () => { const f = await sys.call("shot", { scale: 4 }); const b = fs.readFileSync(f); fs.unlink(f, () => {}); return "data:image/jpeg;base64," + b.toString("base64"); },
  "status": async () => { const [s, v, mic, radios] = await Promise.all([sys.call("status"), sys.call("vol").catch(() => null), sys.call("vol", { flow: 1 }).catch(() => null), media.call("radios").catch(() => ({}))]); return { ...s, vol: v, micVol: mic, radios: radios || {} }; },
  "vol": (a) => sys.call("vol", a || {}),
  "bright": (v) => sys.call("bright", v == null ? {} : { v }),
  "radio": (k) => media.call("radio", { k }),
  "theme": () => sys.call("theme"),
  "media": ({ c, t }) => media.call("mcmd", { c, t }),
  "stats": () => stats(),
  "power": (a) => power(a),
  "confirmed": (v) => { if (confirmRes) { confirmRes(!!v); confirmRes = null; } },
  "shot": () => screenshot(),
  "grab": async () => { const f = await grab({ png: true }); shotFile = f; return "data:image/png;base64," + fs.readFileSync(f).toString("base64"); },
  "crop": async ({ x, y, w, h, mode }) => {
    const k = screen.getPrimaryDisplay().scaleFactor;
    const img = nativeImage.createFromPath(shotFile).crop({ x: Math.round(x * k), y: Math.round(y * k), width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) });
    fs.unlink(shotFile, () => {});
    if (mode === "ocr") { const f = path.join(os.tmpdir(), "aether-ocr.png"); fs.writeFileSync(f, img.toPNG()); const l = await ocrFile(f); fs.unlink(f, () => {}); const t = l.map((i) => i.n).join("\n"); if (t) clipboard.writeText(t); return t; }
    return saveShot(img);
  },
  "reveal": (f) => shell.showItemInFolder(f),
  "rec:save": (buf) => { const dir = path.join(app.getPath("videos"), "Aether"); fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, "Aether " + Date.now() + ".webm"); fs.writeFileSync(f, Buffer.from(buf)); return f; },
  "copy": (t) => { skipClip = Date.now() + 800; lastHash = String(t); clipboard.writeText(String(t)); return true; },
  "paste": () => clipboard.readText(),
  "clip:use": async ({ id, paste }) => { const c = state.clipboard.find((x) => x.id === id); if (!c) return false; copyClip(c); if (paste) await pasteBack(); return true; },
  "clip:del": (id) => { state.clipboard.filter((c) => c.id === id).forEach(dropClip); state.clipboard = state.clipboard.filter((c) => c.id !== id); save(); return state.clipboard; },
  "clip:pin": (id) => { const c = state.clipboard.find((x) => x.id === id); if (c) c.pin = !c.pin; save(); return state.clipboard; },
  "clip:clear": () => { state.clipboard.filter((c) => !c.pin).forEach(dropClip); state.clipboard = state.clipboard.filter((c) => c.pin); save(); return state.clipboard; },
  "clip:ocr": async (id) => { const c = state.clipboard.find((x) => x.id === id); return c && c.file ? (await ocrFile(path.join(CLIPS, c.file))).map((i) => i.n).join("\n") : ""; },
  "file:open": (f) => shell.openPath(f),
  "file:pick": async () => { const r = await dialog.showOpenDialog({ properties: ["openFile", "multiSelections"] }); return r.filePaths; },
  "apps": () => getApps(),
  "launch": (a) => { launch(a); return true; },
  "service": async ({ id, q }) => {
    const s = C.SERVICES.find((x) => x.id === id);
    if (s.app) { const a = (await getApps()).find((x) => new RegExp(s.app, "i").test(x.n)); if (a) { if (id === "sp" && q) return open("spotify:search:" + encodeURIComponent(q)); if (!q) return launch(a); } }
    return open(q ? s.search + encodeURIComponent(q) : s.home);
  },
  "youtube": (q) => youtube(q),
  "windows": () => sys.call("windows"),
  "win": (a) => sys.call("win", a),
  "models": async () => (await ollamaModels()).map((m) => m.name),
  "apikey": (k) => { state.secret = k ? safeStorage.encryptString(k).toString("base64") : ""; save(); return !!k; },
  "chat": ({ messages, model }) => chat({ ...cfg(), ...(model ? { model } : {}) }, messages, {}),
  "agent": async ({ text, history }) => {
    if (!state.settings.control) { const t = await chat(cfg(), [{ role: "system", content: `Ты ${state.settings.assistantName}. Управление компьютером отключено в настройках. Отвечай кратко по-русски.` }, ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })), { role: "user", content: text }], {}); return { text: t }; }
    try { return await agent.run(text, history); } finally { away = false; }
  },
  "stop": () => { agent.stop(); if (confirmRes) { confirmRes(false); confirmRes = null; } },
  "asr:load": async () => { speech.warm((VOICES[state.settings.voice] || VOICES.altron)[0]); await speech.load(MODEL); return true; },
  "asr": ({ samples, rate }) => speech.recognize(MODEL, samples, rate),
  "tts": async (text) => { const [v, o] = VOICES[state.settings.voice] || VOICES.altron; try { const b = await speech.synth(text, v, o); return b ? new Uint8Array(b) : null; } catch (e) { logLine("tts " + e.message); return null; } },
  "tts:warm": () => { speech.warm((VOICES[state.settings.voice] || VOICES.altron)[0]); return true; },
  "screenocr": async () => {
    const f = await grab({ png: true });
    try {
      const img = nativeImage.createFromPath(f), size = img.getSize();
      const lines = await ocrFile(f);
      return { w: size.width, h: size.height, scale: screen.getPrimaryDisplay().scaleFactor, png: fs.readFileSync(f).toString("base64"), lines };
    } finally { fs.unlink(f, () => {}); }
  },
  "dictate": async (text) => { await sys.call("win", { op: "focus" }); await sys.call("reset"); await sys.call("type", { text }, 60000); },
  "studio": async () => { const a = (await getApps()).find((x) => /voicestudio/i.test(x.n)); if (a) { launch(a); return true; } await open("https://github.com/debpalash/VoiceStudio/releases/latest"); return false; },
  "backup": async () => { const r = await dialog.showSaveDialog({ defaultPath: "aether-backup.json" }); if (r.canceled) return false; const { secret, clipboard: c, ...rest } = state; fs.writeFileSync(r.filePath, JSON.stringify(rest, null, 2)); return true; },
  "restore": async () => { const r = await dialog.showOpenDialog({ filters: [{ name: "JSON", extensions: ["json"] }] }); if (r.canceled) return false; const d = JSON.parse(fs.readFileSync(r.filePaths[0], "utf8")); delete d.secret; delete d.clipboard; state = { ...state, ...d, settings: { ...state.settings, ...d.settings } }; flush(); win.reload(); return true; }
};
let shotFile = "";

app.on("second-instance", () => { if (win) { win.showInactive(); send("hotkey", "open"); } });

app.whenReady().then(() => {
  logLine("ready " + app.getVersion());
  app.setAppUserModelId("os.aether.desktop");
  state = loadState();
  speech.cache(path.join(DATA, "tts"));
  speech.warm((VOICES[state.settings.voice] || VOICES.altron)[0]);
  lastHash = clipboard.readText();
  sys = native.helper((ev) => { if (ev === "clip") onClip(); }, logLine);
  media = native.media(() => {});
  agent = createAgent({
    sys, chat, cfg, screenCfg, settings: () => state.settings, ocr, findApp, launch, open, youtube, screenshot, power, confirm, media: mediaCmd,
    ui: async (type, data) => { if (type === "away") { if (!away) { away = true; setIgnore(true); send("agent", { type }); await sleep(250); } return; } send("agent", { type, data }); },
    video: (q) => makeVideo(q)
  });

  session.defaultSession.setPermissionRequestHandler((_w, p, cb) => cb(["media", "clipboard-sanitized-write", "notifications"].includes(p)));
  session.defaultSession.setDisplayMediaRequestHandler(async (_r, cb) => { const s = await desktopCapturer.getSources({ types: ["screen"] }); cb({ video: s[0], audio: "loopback" }); });

  for (const k in H) ipcMain.handle(k, (_e, p) => H[k](p));
  ipcMain.on("rects", (_e, r) => { rects = r.rects; hold = !!r.hold; tick(); });
  ipcMain.on("focus", () => { if (win) { setIgnore(false); win.focus(); win.webContents.focus(); } });
  ipcMain.on("expanded", (_e, v) => { expanded = v; });
  ipcMain.on("player", (_e, v) => { localPlayer = v; });
  ipcMain.on("dragfile", (e, f) => { if (fs.existsSync(f)) e.sender.startDrag({ file: f, icon: nativeImage.createFromPath(path.join(ROOT, "renderer", "icon.png")).resize({ width: 48 }) }); });

  createWindow();

  let last = "";
  function tick() {
    if (!win) return;
    const p = screen.getCursorScreenPoint(), b = win.getBounds(), x = p.x - b.x, y = p.y - b.y;
    const inside = hold || rects.some((r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3]);
    if (inside && ignoring) win.moveTop();
    setIgnore(!inside);
    const key = x + "," + y; if (key !== last) { last = key; send("cursor", { x, y, inside }); }
  }
  setInterval(tick, 16);

  const icon = nativeImage.createFromPath(path.join(ROOT, "renderer", "icon.png"));
  tray = new Tray(icon.resize({ width: 32, height: 32 }));
  tray.setToolTip("Aether OS");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Открыть Aether", click: () => { win.showInactive(); send("hotkey", "open"); } },
    { label: "Вернуть остров наверх", click: () => { win.showInactive(); send("hotkey", "home"); } },
    { label: "Скрыть / показать", click: () => (win.isVisible() ? win.hide() : win.showInactive()) },
    { type: "separator" }, { label: "Выход", click: () => app.quit() }
  ]));
  tray.on("click", () => { win.showInactive(); send("hotkey", "open"); });

  const hk = (k, n) => { if (!globalShortcut.register(k, () => { if (win && !win.isVisible()) win.showInactive(); send("hotkey", n); })) logLine("hotkey busy " + k); };
  hk("Alt+Space", "search"); hk("Alt+Q", "search"); hk("Alt+A", "listen"); hk("Alt+Shift+A", "listen"); hk("Alt+V", "clip"); hk("Alt+D", "dictate");
  globalShortcut.register("Control+Shift+X", () => { H.stop(); send("hotkey", "stop"); });
  globalShortcut.register("Alt+L", async () => {
    const prev = clipboard.readText(); skipClip = Date.now() + 3000; clipboard.writeText("");
    await sleep(250); await sys.call("keys", { k: "ctrl+c" }); await sleep(200);
    const t = clipboard.readText();
    if (!t) { clipboard.writeText(prev); send("toast", "Выделите текст и нажмите Alt+L"); return; }
    clipboard.writeText(C.layout(t)); await sys.call("keys", { k: "ctrl+v" }); await sleep(400); clipboard.writeText(prev);
  });

  (async function poll() {
    try {
      const m = await media.call("media", { key: curMedia.key || "", noart: !art });
      if (m) { if ("art" in m) art = m.art || ""; else if (m.key !== curMedia.key) art = ""; curMedia = m; send("media", { ...m, art }); }
    } catch {}
    setTimeout(poll, 1000);
  })();
  setTimeout(() => getApps(), 3000);
});

app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => { clearTimeout(saveT); try { flush(); } catch {} globalShortcut.unregisterAll(); sys && sys.stop(); media && media.stop(); });
