const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const call = (c, p) => P.call(c, p);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = (n) => `<svg class="i" viewBox="0 0 24 24">${ICONS[n] || ""}</svg>`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hm = (d = new Date()) => d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
const mmss = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
const deg = (t) => (t == null ? "—" : Math.round(t) + "°").replace("-0°", "0°");
function ago(d) {
  const s = (Date.now() - new Date(d)) / 1000;
  if (isNaN(s)) return "";
  if (s < 60) return "только что"; if (s < 3600) return Math.floor(s / 60) + " мин назад"; if (s < 86400) return Math.floor(s / 3600) + " ч назад";
  return new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}
const cover = (src, cls = "") => (src ? `<img class="cover ${cls}" src="${esc(src)}" alt="">` : `<div class="cover ${cls}">${ic("music")}</div>`);
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG" && e.target.classList.contains("cover")) e.target.outerHTML = cover("", e.target.className.replace("cover", "")); else if (e.target.tagName === "IMG") e.target.remove(); }, true);

const THEMES = {
  midnight: ["Полночь", "16,18,28", "#7c8cff", "#38c6ff"], graphite: ["Графит", "12,12,14", "#8e8e93", "#c7c7cc"], ocean: ["Океан", "8,28,48", "#0a84ff", "#22d3ee"],
  aurora: ["Аврора", "10,30,30", "#10b981", "#8b5cf6"], sunset: ["Закат", "40,16,28", "#ff5e62", "#ff9966"], sakura: ["Сакура", "42,20,36", "#ec4899", "#f9a8d4"],
  forest: ["Лес", "12,28,18", "#22c55e", "#a3e635"], neon: ["Неон", "18,8,36", "#d946ef", "#06b6d4"], lava: ["Лава", "32,10,10", "#ef4444", "#f97316"],
  gold: ["Золото", "28,22,10", "#d4a017", "#f5d76e"], arctic: ["Арктика", "20,36,52", "#60a5fa", "#a5f3fc"], mocha: ["Мокко", "34,24,20", "#c08457", "#e7b98a"],
  frost: ["Иней", "240,244,252", "#4f6bff", "#0ea5e9", 1], peach: ["Персик", "255,243,236", "#f0603a", "#f59e0b", 1]
};

const S = { st: null, open: false, tab: "home", media: {}, sysMedia: {}, status: {}, wx: null, stats: null, models: [], apps: [], timer: 0, timerTotal: 0, ev: "", amode: "idle", astat: "", chat: [], rec: null, info: {} };
const set = () => S.st.settings;
const island = $("#island"), pillEl = $("#pill"), panel = $("#panel"), body = $("#body"), over = $("#over");

let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { const { clipboard, ...r } = S.st; call("save", r); }, 250); }
function setting(k, v) { set()[k] = v; save(); applyLook(); }

let toastT;
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 2600); }
let evT;
function notify(t, ms = 3200) {
  if (!P.desk || S.open) return toast(t);
  if (set().dnd) return;
  S.ev = t; drawPill(); clearTimeout(evT); evT = setTimeout(() => { S.ev = ""; drawPill(); }, ms);
}

/* ---------- оформление ---------- */
function holiday() { const m = set().holiday, d = new Date(); return m === "always" || (m === "dates" && (d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 14))); }
function applyLook() {
  const t = THEMES[set().theme] || THEMES.midnight, r = document.documentElement.style;
  r.setProperty("--bg", t[1]); r.setProperty("--ac", t[2]); r.setProperty("--ac2", t[3]); r.setProperty("--fg", t[4] ? "20,24,36" : "255,255,255");
  r.setProperty("--op", (set().opacity / 100).toFixed(2)); r.setProperty("color-scheme", t[4] ? "light" : "dark");
  document.body.classList.toggle("light", !!t[4]); document.body.classList.toggle("holiday", holiday()); document.body.classList.toggle("snowy", holiday() && set().snow > 0);
  if (!set().glass) $(".bd i").style.backgroundImage = "";
  faceKey = ""; drawPill(); setupPet(); snowOn();
}

/* ---------- геометрия острова ---------- */
let pos = { x: 0, y: 0, side: "" }, geo = [0, 0, 0, 0], dragging = false;
const work = () => { const w = S.info.work, b = S.info.bounds; return { x: w.x - b.x, y: w.y - b.y, w: w.width, h: w.height }; };
function homePos() { const w = work(); pos = { x: w.x + w.w / 2, y: w.y + 10, side: "" }; }
function islandCfg() { const s = set(); return { w: clamp(+s.islandW || 220, 160, 520), h: clamp(+s.islandH || 44, 36, 72), mini: !!s.islandMin }; }
function pillSize() {
  const c = islandCfg();
  if (c.mini) return [c.h + 4, c.h + 4];
  if (pos.side) return [Math.max(78, c.h + 34), Math.max(188, c.w - 20)];
  const long = S.ev || (S.amode !== "idle" && S.astat);
  const music = S.media.playing && !S.timer && !pos.side;
  const w = long ? clamp(150 + String(S.ev || S.astat).length * 7.2, c.w, Math.max(c.w, 420)) : c.w + (music ? 78 : 0);
  return [w, c.h];
}
function layout() {
  if (!P.desk) return;
  const w = work();
  let W, H, x, y;
  if (S.open) {
    W = Math.min(860, w.w - 24); H = Math.min(640, w.h - 24);
    x = pos.side === "l" ? w.x + 12 : pos.side === "r" ? w.x + w.w - W - 12 : pos.x - W / 2;
    y = pos.side ? pos.y - H / 2 : pos.y;
    x = clamp(x, w.x + 12, w.x + w.w - W - 12); y = clamp(y, w.y + 10, w.y + w.h - H - 12);
    panel.style.width = W + "px"; panel.style.height = H + "px";
  } else {
    [W, H] = pillSize();
    if (pos.side && !dragging) { x = pos.side === "l" ? w.x + 8 : w.x + w.w - W - 8; y = pos.y - H / 2; }
    else if (pos.side) { x = pos.x - W / 2; y = pos.y - H / 2; }
    else { x = pos.x - W / 2; y = pos.y; }
    x = clamp(x, w.x + 6, w.x + w.w - W - 6); y = clamp(y, w.y + 6, w.y + w.h - H - 6);
  }
  geo = [Math.round(x), Math.round(y), Math.round(W), Math.round(H)];
  island.style.width = W + "px"; island.style.height = H + "px"; island.style.transform = `translate(${geo[0]}px,${geo[1]}px)`;
  island.style.setProperty("--r", S.open ? "30px" : "26px");
  island.classList.toggle("vert", !!pos.side && !S.open && !islandCfg().mini);
  island.classList.toggle("mini", islandCfg().mini && !S.open);
  const bd = $(".bd i"); bd.style.backgroundSize = `${innerWidth}px ${innerHeight}px`; bd.style.backgroundPosition = `${40 - geo[0]}px ${40 - geo[1]}px`;
  bd.style.display = S.open ? "" : "none";
  syncRects();
}
let rectKey = "";
function syncRects() {
  if (!P.desk) return;
  const rects = [[geo[0] - 4, geo[1] - 4, geo[2] + 8, geo[3] + 8]];
  for (const el of $$(".widget,#pet:not([hidden]),#hud:not([hidden])")) { const r = el.getBoundingClientRect(); rects.push([r.left, r.top, r.width, r.height].map(Math.round)); }
  const hold = dragging || !over.hidden || !!$(".menu");
  const k = JSON.stringify({ rects, hold });
  if (k !== rectKey) { rectKey = k; P.send("rects", { rects, hold }); }
}

let faceKey = "", rightKey = "";
function drawPill() {
  if (!P.desk || !S.st) return;
  const m = S.media, ch = set().character, useArt = m.playing && m.art && (ch === "none" || set().artFace);
  const n = S.st.clipboard.filter((c) => c.at > (S.seen || 0)).length;
  const fk = [useArt ? m.art.length + m.title : ch, n].join();
  if (fk !== faceKey) { faceKey = fk; $("#pface").innerHTML = (useArt ? `<img src="${m.art}">` : Chars.char(ch)) + (n && ch !== "none" ? `<span class="badge">${Math.min(n, 99)}</span>` : ""); $("#pface").hidden = ch === "none" && !useArt; aim(); }
  let t = hm(), ev = false;
  if (S.amode !== "idle" && S.astat) { t = S.astat; ev = true; } else if (S.ev) { t = S.ev; ev = true; } else if (S.rec) t = mmss((Date.now() - S.rec.at) / 1000); else if (S.timer) t = mmss(S.timer / 1000 - Date.now() / 1000 + 0.99);
  if (pos.side && ev) { t = S.amode === "listen" ? "•••" : hm(); ev = false; }
  const te = $("#ptime"); if (te.textContent !== t) { te.textContent = t; te.classList.toggle("ev", ev); }
  const c = S.wx && S.wx.current;
  let left = "";
  if (S.rec) left += `<span class="dot r" title="Идёт запись"></span>`;
  if (S.amode === "listen" || Voice.mode === "once" || Voice.mode === "caps" || S.status.mic) left += `<span class="dot" title="Микрофон включён"></span>`;
  else if (Voice.mode === "wake") left += `<span class="dot" title="Жду имя" style="opacity:.55"></span>`;
  if (S.status.cam) left += `<span class="dot g" title="Камера активна"></span>`;
  const leftEl = $("#pleft"); if (leftEl && leftEl.innerHTML !== left) leftEl.innerHTML = left;
  const music = $("#pmusic");
  if (music) {
    const show = m.playing && !pos.side && !islandCfg().mini && S.amode === "idle" && !S.rec;
    music.hidden = !show;
    if (show && !music.childElementCount) music.innerHTML = `<button data-a="media" data-v="prev" title="Назад">${ic("skip-back")}</button><button data-a="media" data-v="toggle" title="Пауза">${ic("pause")}</button><button data-a="media" data-v="next" title="Дальше">${ic("skip-forward")}</button>`;
    const pb = music.querySelector("[data-v=toggle]"); if (pb) pb.innerHTML = ic(m.playing ? "pause" : "play");
  }
  let r = "";
  if (m.playing || S.amode !== "idle") r += `<span class="eq"><i></i><i></i><i></i><i></i></span>`;
  else if (c) r += ic(Core.WX(c.weather_code, c.is_day)[0]) + `<span>${deg(c.temperature_2m)}</span>`;
  if (r !== rightKey) { rightKey = r; $("#pright").innerHTML = r; }
  layout();
}

let cur = { x: -999, y: -999 };
function aim() {
  for (const svg of $$("#pface svg,#pet svg,.widget svg.pet,.widget svg.char")) {
    const r = svg.getBoundingClientRect(); if (!r.width) continue;
    const dx = cur.x - (r.left + r.width / 2), dy = cur.y - (r.top + r.height / 2.4), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 220);
    const flip = svg.closest(".flip") ? -1 : 1;
    for (const p of svg.querySelectorAll(".pupil")) { const a = p.classList.contains("big") ? 9 : 2.3; p.style.transform = `translate(${(dx / d) * k * a * flip}px,${(dy / d) * k * a * 0.8}px)`; }
  }
}

/* перетаскивание */
pillEl.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || e.target.closest("button")) return;
  pillEl.setPointerCapture(e.pointerId);
  const sx = e.clientX, sy = e.clientY, ox = geo[0] + geo[2] / 2, oy = geo[1];
  let moved = false;
  const mv = (e) => {
    if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) < 12) return;
    if (!moved) { moved = dragging = true; island.classList.add("drag"); }
    const w = work(), side = e.clientX < w.x + 70 ? "l" : e.clientX > w.x + w.w - 70 ? "r" : "";
    if (side) pos = { x: e.clientX, y: e.clientY, side };
    else pos = pos.side || wasSide ? { x: e.clientX, y: e.clientY - 25, side: "" } : { x: ox + e.clientX - sx, y: oy + e.clientY - sy, side: "" };
    drawPill();
  };
  const wasSide = !!pos.side;
  const up = () => {
    pillEl.removeEventListener("pointermove", mv); pillEl.removeEventListener("pointerup", up); pillEl.removeEventListener("pointercancel", up);
    if (!moved) { if (islandCfg().mini) { set().islandMin = false; save(); drawPill(); return; } return openPanel(); }
    dragging = false; island.classList.remove("drag");
    const w = work();
    if (!pos.side) { pos.x = geo[0] + geo[2] / 2; pos.y = geo[1]; if (Math.abs(pos.x - (w.x + w.w / 2)) < 40) pos.x = w.x + w.w / 2; if (pos.y < w.y + 30) pos.y = w.y + 10; }
    else pos.y = clamp(pos.y, w.y + 110, w.y + w.h - 110);
    S.st.pos = pos; save(); drawPill();
  };
  pillEl.addEventListener("pointermove", mv); pillEl.addEventListener("pointerup", up); pillEl.addEventListener("pointercancel", up);
});
pillEl.addEventListener("contextmenu", (e) => { e.preventDefault(); openPanel("altron"); listen(); });
pillEl.addEventListener("wheel", (e) => { const v = S.status.vol; if (!v) return; v.v = clamp(v.v + (e.deltaY < 0 ? 4 : -4), 0, 100); call("vol", { v: v.v }); notify(`Громкость ${v.v}%`, 1200); }, { passive: true });

/* ---------- панель ---------- */
const TABS = () => [["home", "house", "Главная"], ["music", "music", "Музыка"], ["altron", "bot", set().assistantName], ["ai", "sparkles", "ИИ-чат"], ["apps", "layout-grid", "Приложения"], ["weather", "cloud-sun", "Погода"], ["clip", "clipboard", "Буфер"], ["widgets", "layout-grid", "Виджеты"], ["news", "newspaper", "Новости"], ...(P.desk ? [["pc", "monitor", "Компьютер"]] : []), ["settings", "settings", "Настройки"]];
function drawTabs() {
  $("#top").innerHTML = (P.desk ? `<button class="ib f" data-a="launcher" title="Поиск (Alt+Q)">${ic("search")}</button>` : "") + `<nav id="tabs">${TABS().map(([id, i, n]) => `<button class="tab ${S.tab === id ? "on" : ""}" data-a="tab" data-v="${id}" title="${esc(n)}">${ic(i)}<span>${esc(n)}</span></button>`).join("")}</nav>` + (P.desk ? `<button class="ib f" data-a="close" title="Свернуть (Esc)">${ic("chevron-up")}</button>` : "");
  $("#mtitle").classList.toggle("h", S.tab === "home");
  $("#mtitle").textContent = (TABS().find((t) => t[0] === S.tab) || [])[2];
  if (!P.desk) { const on = $(".tab.on"); const n = $("#tabs"); if (on) n.scrollLeft = on.offsetLeft - n.offsetLeft - (n.clientWidth - on.offsetWidth) / 2; }
}
function render(keep) {
  if (!S.open) return;
  const v = VIEWS[S.tab], top = body.scrollTop, sc = $$(".scroll", body).map((e) => e.scrollTop);
  body.className = (v.fill ? "fill " : "") + (v.mscroll ? "mscroll " : "") + (keep ? "" : "enter");
  body.innerHTML = v.html();
  if (keep) { body.scrollTop = top; $$(".scroll", body).forEach((e, i) => (e.scrollTop = sc[i] || 0)); } else body.scrollTop = 0;
  $$("input[type=range]", body).forEach(fillRange);
  v.after && v.after(keep);
}
const refresh = (tab) => { if (S.open && S.tab === tab && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== "range" && body.contains(document.activeElement))) render(true); };
function go(tab) { S.tab = tab; closeMenu(); drawTabs(); render(); VIEWS[tab].load && VIEWS[tab].load(); }
async function openPanel(tab) {
  if (S.open) { if (tab) go(tab); return; }
  if (set().glass) { const b = await Promise.race([call("backdrop").catch(() => ""), sleep(250)]); if (b) $(".bd i").style.backgroundImage = `url(${b})`; }
  S.open = true; S.seen = Date.now();
  island.classList.add("open"); island.classList.remove("pillmode");
  P.send("expanded", true); P.send("focus");
  layout(); go(tab || S.tab);
}
function closePanel() {
  if (!P.desk || !S.open) return;
  closeMenu(); S.open = false; S.seen = Date.now();
  island.classList.remove("open"); island.classList.add("pillmode");
  P.send("expanded", false); document.activeElement && document.activeElement.blur();
  faceKey = ""; drawPill();
  setTimeout(() => { if (!S.open) body.innerHTML = ""; }, 400);
}

/* ---------- меню и оверлеи ---------- */
function closeMenu() { const m = $(".menu"); if (m) { m.remove(); syncRects(); } }
function menu(anchor, items, value, pick) {
  closeMenu();
  const m = document.createElement("div"); m.className = "menu";
  m.innerHTML = items.map(([v, n], i) => `<button data-i="${i}">${esc(n)}${v === value ? ic("check") : ""}</button>`).join("");
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  m.style.left = clamp(r.left, 8, innerWidth - m.offsetWidth - 8) + "px";
  m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - m.offsetHeight - 6) : r.bottom + 6) + "px";
  m.onclick = (e) => { const b = e.target.closest("button"); if (b) { closeMenu(); pick(items[b.dataset.i][0]); } };
  syncRects();
}
document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".menu")) closeMenu(); }, true);
let overClose = null;
function overlay(html, cls = "dim", onClose) { closeOver(); over.className = cls; over.innerHTML = html; over.hidden = false; overClose = onClose; syncRects(); P.send("focus"); }
function closeOver() { if (over.hidden) return; over.hidden = true; over.innerHTML = ""; const f = overClose; overClose = null; f && f(); syncRects(); }
over.addEventListener("pointerdown", (e) => { if (e.target === over) closeOver(); });
function modal(html) { overlay(`<div class="modal glass">${html}</div>`); }
function ask(title, okText = "Да") {
  return new Promise((res) => {
    let v = false;
    overlay(`<div class="modal glass"><h2>${esc(title)}</h2><div class="row" style="justify-content:flex-end"><button class="btn" id="no">Отмена</button><button class="btn red" id="yes">${esc(okText)}</button></div></div>`, "dim", () => res(v));
    $("#no").onclick = closeOver; $("#yes").onclick = () => { v = true; closeOver(); };
  });
}

/* ---------- события ---------- */
const ACT = { tab: (v) => go(v), close: closePanel, overclose: closeOver, url: (v) => { call("open", v); if (P.desk) closePanel(); } };
const INP = {};
document.addEventListener("click", (e) => { const el = e.target.closest("[data-a]"); if (el && ACT[el.dataset.a]) { e.stopPropagation(); ACT[el.dataset.a](el.dataset.v, el, e); } });
function fillRange(r) { r.style.setProperty("--p", ((r.value - r.min) / (r.max - r.min)) * 100 + "%"); const o = r.parentElement.querySelector("output"); if (o) o.textContent = r.value + "%"; }
document.addEventListener("input", (e) => {
  const el = e.target; if (el.type === "range") fillRange(el);
  if (el.dataset.in && INP[el.dataset.in]) INP[el.dataset.in](el.value, el, e);
  t9(el, e);
});
document.addEventListener("change", (e) => { const el = e.target; if (el.dataset.ch && INP[el.dataset.ch]) INP[el.dataset.ch](el.value, el, e); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { if ($(".menu")) closeMenu(); else if (!over.hidden) closeOver(); else closePanel(); return; }
  const el = e.target;
  if (e.key === "Enter" && !e.shiftKey && el.dataset && el.dataset.enter) { e.preventDefault(); ACT[el.dataset.enter](el.value, el, e); }
});
document.addEventListener("pointermove", (e) => { const g = e.target.closest && e.target.closest(".glass"); if (g) { const r = g.getBoundingClientRect(); g.style.setProperty("--mx", e.clientX - r.left + "px"); g.style.setProperty("--my", e.clientY - r.top + "px"); } if (!P.desk) { cur = { x: e.clientX, y: e.clientY }; aim(); } });

/* T9 внутри полей ввода */
function t9(el, e) {
  if (!el.hasAttribute || !el.hasAttribute("data-t9")) return;
  let bar = $("#t9");
  if (!set().t9) return;
  const p = el.selectionStart, before = el.value.slice(0, p);
  if (e.data === " ") { const m = before.match(/([а-яё]+) $/i); if (m) { const f = Core.fixWord(m[1]); if (f !== m[1]) { el.setRangeText(f, p - 1 - m[1].length, p - 1, "end"); el.selectionStart = el.selectionEnd = p - m[1].length + f.length; } } }
  const w = (el.value.slice(0, el.selectionStart).match(/[а-яё]+$/i) || [""])[0], list = Core.suggest(w);
  const host = el.closest(".composer"); if (!host) return;
  if (!bar) { bar = document.createElement("div"); bar.id = "t9"; host.before(bar); }
  bar.hidden = !list.length;
  bar.innerHTML = list.map((s) => `<button class="btn s">${esc(s)}</button>`).join("");
  bar.onpointerdown = (ev) => { const b = ev.target.closest("button"); if (!b) return; ev.preventDefault(); const q = el.selectionStart; el.setRangeText(b.textContent + " ", q - w.length, q, "end"); bar.hidden = true; el.dispatchEvent(new Event("input", { bubbles: true })); };
}

/* ---------- данные ---------- */
async function loadWx() { try { S.wx = await Core.weather(set().lat, set().lon); S.wxErr = false; } catch { S.wxErr = true; } drawPill(); drawWidgets(); refresh("weather"); refresh("home"); }
async function loadStatus() {
  if (!P.desk) { try { S.dev = await call("device"); if (P.android) S.status.vol = await call("vol"); } catch {} return; }
  try { const s = await call("status"); const was = S.status.mic; S.status = s; if (s.mic && !was && S.booted) notify("Микрофон: " + s.mic); drawPill(); } catch {}
}

/* локальный плеер */
const audio = new Audio();
let queue = [], qi = -1;
function playLocal(list, i) {
  if (S.sysMedia.playing) call("media", { c: "pause" });
  queue = list; qi = (i + list.length) % list.length; const t = list[qi];
  audio.src = t.src; audio.play().catch(() => { toast("Не удалось воспроизвести"); });
  P.send("player", true); syncMedia();
  if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, artwork: t.art ? [{ src: t.art }] : [] });
}
function stopLocal() { audio.pause(); audio.removeAttribute("src"); qi = -1; P.send("player", false); syncMedia(); }
audio.onended = () => playLocal(queue, qi + 1);
["play", "pause", "loadedmetadata"].forEach((e) => audio.addEventListener(e, () => syncMedia()));
function syncMedia() {
  const prev = S.media;
  if (qi >= 0) { const t = queue[qi]; S.media = { ...t, playing: !audio.paused, position: audio.currentTime, duration: isFinite(audio.duration) ? audio.duration : 0, app: t.kind === "radio" ? "Радио" : "Фрагмент 30 сек", key: t.src, local: true }; }
  else S.media = S.sysMedia;
  const changed = prev.key !== S.media.key || prev.playing !== S.media.playing || prev.art !== S.media.art;
  if (prev.key !== S.media.key) loadLyrics();
  if (changed) { drawPill(); refresh("home"); refresh("music"); drawWidgets("music"); $("#pet").classList.toggle("dance", !!S.media.playing); }
  tickMedia();
}
ACT.media = (c) => {
  if (qi >= 0) { if (c === "next") playLocal(queue, qi + 1); else if (c === "prev") playLocal(queue, qi - 1); else if (c === "pause" || (c !== "play" && !audio.paused)) audio.pause(); else audio.play(); return; }
  if (P.android) return call("media", { c });
  if (c === "toggle") { S.media = { ...S.media, playing: !S.media.playing }; refresh("home"); refresh("music"); drawWidgets("music"); }
  call("media", { c });
};
function seek(t) { if (qi >= 0) audio.currentTime = t; else call("media", { c: "seek", t }); S.media.position = t; tickMedia(); }
async function loadLyrics() {
  const m = S.media; S.lyr = null; S.lyrLoad = false;
  if (!m.title || m.kind === "radio") return;
  S.lyrLoad = true; const k = m.key;
  const l = await Core.lyrics(m.title, m.artist).catch(() => null);
  if (S.media.key !== k) return;
  S.lyr = l; S.lyrLoad = false; refresh("music");
}
function tickMedia() {
  const m = S.media, pct = m.duration ? clamp((m.position / m.duration) * 100, 0, 100) : 0;
  $$("[data-m=bar]").forEach((e) => (e.style.width = pct + "%"));
  $$("[data-m=pos]").forEach((e) => (e.textContent = mmss(m.position)));
  $$("[data-m=dur]").forEach((e) => (e.textContent = m.kind === "radio" ? "LIVE" : mmss(m.duration)));
  const L = $("#lyr");
  if (L && S.lyr && S.lyr.synced && !m.local) {
    let i = -1; S.lyr.lines.forEach((l, j) => { if (l.t <= m.position + 0.3) i = j; });
    const on = L.children[i]; if (on && !on.classList.contains("on")) { $$(".on", L).forEach((e) => e.classList.remove("on")); on.classList.add("on"); L.scrollTop = on.offsetTop - L.offsetTop - L.clientHeight / 2 + 12; }
  }
}

/* таймер */
function startTimer(sec) { S.timer = Date.now() + sec * 1000; S.timerTotal = sec; drawPill(); refresh("widgets"); drawWidgets("timer"); }
function chime() { const c = new AudioContext(); [0, 0.25, 0.5, 1, 1.25, 1.5].forEach((t, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = [880, 1100, 1320][i % 3]; g.gain.setValueAtTime(0.2, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + 0.4); o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.4); }); }

/* ---------- Альтрон ---------- */
let orb = null, runId = 0;
Voice.onlevel = (l) => { if (orb) orb.level = l; };
function amode(m, text) {
  S.amode = m; S.astat = text || "";
  if (orb) orb.mode = m;
  const s = $("#astat"); if (s) s.textContent = S.astat || idleText();
  $$("[data-busy]").forEach((e) => (e.hidden = m === "idle")); $$("[data-idle]").forEach((e) => (e.hidden = m !== "idle"));
  const mic = $("#amic"); if (mic) mic.classList.toggle("rec", m === "listen");
  const hud = $("#hud");
  if (P.desk && S.away && m !== "idle") { hud.hidden = false; hud.innerHTML = `<span class="eq"><i></i><i></i><i></i><i></i></span><span class="ell">${esc(S.astat)}</span><button class="btn s red" data-a="astop">${ic("square")}Стоп</button>`; }
  else hud.hidden = true;
  drawPill();
}
const idleText = () => (P.desk ? "Нажмите на сферу или Alt+A" : "Нажмите на сферу и говорите");
function phrases(text) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  const parts = clean.match(/[^.!?…]+[.!?…]*/g) || [clean];
  const out = [];
  for (const p of parts) {
    const s = p.trim(); if (!s) continue;
    if (out.length && (out[out.length - 1] + " " + s).length < 90) out[out.length - 1] += " " + s;
    else out.push(s);
  }
  return out.length ? out : [clean];
}
async function speak(text, force) {
  if ((!set().speak && !force) || !text) return;
  const id = runId; Voice.pause(true);
  amode("speak", "Говорю…");
  try {
    if (P.desk) {
      const parts = phrases(text);
      let next = call("tts", parts[0]);
      for (let i = 0; i < parts.length; i++) {
        amode("speak", parts[i]);
        const pending = next;
        if (i + 1 < parts.length) next = call("tts", parts[i + 1]);
        const b = await Promise.race([pending, sleep(900).then(() => null)]);
        if (id !== runId) return;
        if (b) await Voice.play(b);
        else {
          const late = pending.then((buf) => buf).catch(() => null);
          const winner = await Promise.race([late, Voice.fallback(parts[i]).then(() => "spoken")]);
          if (winner && winner !== "spoken" && id === runId) { Voice.hush(); await Voice.play(winner); }
        }
        if (id !== runId) return;
      }
    }
    else if (P.android) { amode("speak", "Говорю…"); await call("say", text); }
    else { amode("speak", "Говорю…"); await Voice.fallback(text); }
  } catch {} finally { setTimeout(() => Voice.pause(false), 300); }
}
async function hear() {
  if (P.desk) {
    call("asr:load").catch(() => {});
    const d = await Voice.once(); if (!d) return "";
    amode("think", "Распознаю…");
    return call("asr", { samples: d, rate: 16000 });
  }
  if (P.android) return call("listen");
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) throw new Error("Этот браузер не поддерживает распознавание речи. Откройте в Chrome или напишите команду.");
  return new Promise((res, rej) => { const r = new R(); r.lang = "ru-RU"; let t = ""; r.onresult = (e) => (t = e.results[0][0].transcript); r.onerror = (e) => (e.error === "no-speech" || e.error === "aborted" ? res("") : rej(new Error("Микрофон недоступен"))); r.onend = () => res(t); S.webRec = r; r.start(); });
}
async function listen() {
  if (S.amode === "listen") { if (P.desk) Voice.end(true); else if (P.android) call("unlisten"); else S.webRec && S.webRec.stop(); return; }
  stopAgent(); const id = ++runId;
  amode("listen", "Слушаю…");
  try {
    const t = await hear(); if (id !== runId) return;
    if (!t) { amode("idle"); notify("Я ничего не услышал"); return; }
    await command(t, true);
  } catch (e) { if (id !== runId) return; amode("idle"); pushChat({ role: "assistant", text: /Permission|NotFound|device/i.test(e.message) ? "Нет доступа к микрофону. Проверьте, что он подключён и разрешён." : e.message.replace(/^Error invoking.*?: (Error: )?/, ""), error: true }); }
}
function pushChat(m) { S.chat.push(m); S.chat = S.chat.slice(-60); drawChat(); }
async function command(text, voice) {
  text = String(text || "").trim(); if (!text) return;
  stopAgent(); const id = ++runId;
  const history = S.chat.filter((m) => !m.error).slice(-8).map(({ role, text }) => ({ role, text }));
  pushChat({ role: "user", text });
  amode("think", "Думаю…"); drawChat();
  let r;
  try { r = await call("agent", { text, history }); } catch (e) { r = { text: "Не удалось выполнить запрос.", error: true }; }
  if (id !== runId) return;
  S.chat.push({ role: "assistant", ...r });
  amode("idle"); drawChat();
  if (S.away) { S.away = false; if (r.error) openPanel("altron"); else notify(r.text, 4000); }
  if (voice || set().speak || set().speakTyped) { await speak(r.text); if (id === runId) amode("idle"); }
  if (id !== runId) return;
  if (!set().wake) { Voice.stop(); drawPill(); }
  else wakeLoop();
}
function stopAgent() {
  runId++; Voice.hush(); if (P.desk) { Voice.end(false); call("stop"); } else if (P.android) { call("hush"); if (S.amode === "listen") call("unlisten"); }
  S.away = false; amode("idle"); drawChat();
}
ACT.listen = listen; ACT.astop = stopAgent;
async function wakeLoop() {
  if (!P.desk) return;
  if (!set().wake) { if (Voice.mode === "wake") Voice.stop(); drawPill(); return; }
  if (Voice.mode) return;
  try {
    await call("asr:load");
    await Voice.loop("wake", async (d) => {
      if (S.amode !== "idle") return;
      const t = await call("asr", { samples: d, rate: 16000 });
      const names = [Core.norm(set().assistantName), "альтрон", "алтрон", "ультрон", "ольтрон"].join("|");
      const m = t.match(new RegExp("(" + names + ")[\\s,.!:-]*(.*)", "i"));
      if (!m) return;
      const rest = m[2].trim();
      setTimeout(() => (rest.length > 2 ? command(rest, true) : listen()), 50);
    });
  } catch (e) { toast("Не удалось включить постоянное прослушивание"); }
  drawPill();
}
let trTimer = 0, trBusy = false;
async function translateScreen(opt = {}) {
  const box = $("#tr"); if (!box) return;
  if (opt.off) { S.tr = null; box.hidden = true; box.innerHTML = ""; clearInterval(trTimer); trTimer = 0; notify("Перевод экрана выключен"); return; }
  if (!P.desk) return toast("Перевод экрана доступен на Windows");
  S.tr = { to: opt.to || "" }; box.hidden = false;
  await paintTranslation();
  clearInterval(trTimer); trTimer = setInterval(() => { if (S.tr && !trBusy) paintTranslation(); }, 8000);
}
async function paintTranslation() {
  if (!S.tr || trBusy) return;
  trBusy = true;
  const box = $("#tr");
  try {
    const shot = await call("screenocr");
    if (!S.tr) return;
    const seen = new Set();
    const lines = (shot.lines || []).filter((l) => {
      const t = (l.n || "").trim();
      if (t.length < 2 || l.w < 8 || !/[a-zа-яё0-9]/i.test(t)) return false;
      const k = Math.round(l.y0 / 8) + ":" + Math.round(l.x0 / 8);
      if (seen.has(k)) return false; seen.add(k); return true;
    }).slice(0, 70);
    const to = S.tr.to || (/[а-я]/i.test(lines.map((l) => l.n).join(" ")) ? "en" : "ru");
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = "data:image/png;base64," + shot.png; });
    const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
    const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const scale = shot.scale || 1;
    const html = [];
    for (let i = 0; i < lines.length; i += 6) {
      const chunk = lines.slice(i, i + 6);
      const joined = chunk.map((l) => l.n).join("\n");
      let translated = joined;
      try { translated = await Core.translate(joined, to); } catch { translated = joined; }
      const bits = String(translated).split("\n");
      chunk.forEach((l, j) => {
        const text = (bits[j] || "").trim(); if (!text) return;
        const letters = (text.match(/[a-zа-яё]/gi) || []).length;
        if (letters < 3 || letters / text.length < 0.5) return;
        const px = Math.min(img.width - 1, Math.max(0, l.x0 + 2)), py = Math.min(img.height - 1, Math.max(0, l.y0 + 2));
        const p = g.getImageData(px, py, 1, 1).data;
        const bg = `rgb(${p[0]},${p[1]},${p[2]})`;
        const fg = p[0] + p[1] + p[2] > 420 ? "#111" : "#fff";
        const x = l.x0 / scale, y = l.y0 / scale, w = Math.max(12, l.w / scale), h = Math.max(10, l.h / scale);
        html.push(`<span style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;font-size:${Math.max(10, h * 0.78)}px;background:${bg};color:${fg}">${esc(text)}</span>`);
      });
    }
    if (!S.tr) return;
    box.innerHTML = html.join(""); box.hidden = false;
  } catch { if (S.tr) notify("Не удалось перевести экран"); }
  finally { trBusy = false; if (S.tr && box) box.hidden = false; else if (box) box.hidden = true; }
}
P.on("agent", ({ type, data }) => {
  if (type === "away") { S.away = true; closePanel(); amode("act", S.astat || "Выполняю…"); }
  if (type === "step") amode(S.away ? "act" : "think", data);
  if (type === "timer") startTimer(data);
  if (type === "todo" && data) { S.st.todos.unshift({ id: Date.now(), t: data }); save(); drawWidgets("todo"); }
  if (type === "translate") translateScreen(data || {});
  if (type === "image" && data) { S.chat.push({ role: "assistant", text: "Картинка", img: data }); drawChat(); }
  if (type === "video" && data) { S.chat.push({ role: "assistant", text: "Видео: " + data, video: data }); drawChat(); }
});
P.on("confirm", async (t) => call("confirmed", await ask(t, "Подтвердить")));

/* ---------- питомец и снег ---------- */
const pet = $("#pet"); let petX = 200, petDir = 1, petState = "idle", petUntil = 0, petId = "", lastMove = Date.now();
function setupPet() {
  const id = P.desk ? set().pet : "none";
  if (id === petId) return; petId = id;
  pet.hidden = !id || id === "none";
  pet.innerHTML = pet.hidden ? "" : `<div class="flipbox" style="width:100%;height:100%">${Chars.pet(id)}</div><span class="zz">z z</span>`;
  syncRects();
}
pet.onclick = () => { const h = document.createElement("span"); h.className = "heart"; h.textContent = "♥"; pet.appendChild(h); setTimeout(() => h.remove(), 1000); petState = "idle"; petUntil = Date.now() + 3000; };
setInterval(() => {
  if (pet.hidden) return;
  const w = work(), now = Date.now(), sleepy = now - lastMove > 90000 && !S.media.playing;
  if (now > petUntil) { petState = Math.random() < 0.55 && !S.media.playing ? "walk" : "idle"; petDir = Math.random() < 0.5 ? -1 : 1; petUntil = now + 2500 + Math.random() * 5000; }
  if (sleepy) petState = "idle";
  if (petState === "walk") { petX += petDir * 2.2; if (petX < w.x + 10 || petX > w.x + w.w - 74) { petDir *= -1; petX = clamp(petX, w.x + 10, w.x + w.w - 74); } }
  pet.classList.toggle("walk", petState === "walk"); pet.classList.toggle("sleep", sleepy);
  const fb = pet.firstChild; fb.classList.toggle("flip", petDir < 0); fb.style.transform = petDir < 0 ? "scaleX(-1)" : "";
  pet.style.transform = `translate(${petX}px,${w.y + w.h - 80}px)`;
}, 40);
setInterval(syncRects, 200);

let flakes = [], snowRaf = 0;
function snowOn() {
  const c = $("#snow"), n = holiday() ? Math.round(set().snow * (P.desk ? 1.5 : 0.6)) : 0;
  cancelAnimationFrame(snowRaf); c.width = innerWidth; c.height = innerHeight;
  const g = c.getContext("2d"); if (!n) return;
  flakes = Array.from({ length: n }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: 1 + Math.random() * 2.4, p: Math.random() * 6 }));
  let last = 0;
  const f = (t) => { snowRaf = requestAnimationFrame(f); if (t - last < 33) return; last = t; g.clearRect(0, 0, c.width, c.height); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); for (const s of flakes) { s.y += s.r * 0.7; s.x += Math.sin(t / 1500 + s.p) * 0.5; if (s.y > c.height) { s.y = -5; s.x = Math.random() * c.width; } g.moveTo(s.x + s.r, s.y); g.arc(s.x, s.y, s.r, 0, 6.28); } g.fill(); };
  snowRaf = requestAnimationFrame(f);
}
$("#deco").innerHTML = `<svg viewBox="0 0 240 22" preserveAspectRatio="none"><path d="M0 0 Q30 14 60 2 Q90 14 120 2 Q150 14 180 2 Q210 14 240 0" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1"/>${Array.from({ length: 12 }, (_, i) => { const x = 10 + i * 20, y = 3 + Math.sin(((x % 60) / 60) * Math.PI) * 6; return `<circle cx="${x}" cy="${y}" r="2.6" fill="${["#ffd36e", "#ff6b6b", "#6ee7a0", "#6ec1ff"][i % 4]}" style="animation-delay:-${i * 0.37}s;filter:drop-shadow(0 0 3px currentColor)"/>`; }).join("")}</svg>`;

/* ---------- запуск ---------- */
async function boot() {
  S.info = await call("init"); S.st = S.info.state; S.seen = Date.now();
  if (P.desk) { homePos(); if (S.st.pos) pos = S.st.pos; } else { document.body.classList.add("mobile"); S.open = true; }
  applyLook(); island.hidden = false;
  if (!P.desk) go("home");
  loadWx(); loadStatus().then(() => { S.booted = true; refresh("home"); });
  call("models").then((m) => { S.models = m || []; });
  call("apps").then((a) => (S.apps = a || [])).catch(() => {});
  drawWidgets(); wakeLoop();
  if (P.desk) call("tts:warm").catch(() => {});
  if (set().city === "Лос-Анджелес") { Object.assign(set(), { city: "Москва", lat: 55.7558, lon: 37.6173, located: true, cityFixed: true }); save(); loadWx(); }
  let n = 0;
  setInterval(() => {
    n++;
    if (S.timer && Date.now() >= S.timer) { S.timer = 0; chime(); S.ev = ""; const d = set().dnd; set().dnd = false; notify("⏰ Таймер завершён", 8000); set().dnd = d; refresh("widgets"); drawWidgets("timer"); }
    if (qi >= 0) syncMedia();
    if (!S.open) drawPill();
    $$("[data-clock]").forEach((e) => (e.textContent = hm()));
    $$("[data-timer]").forEach((e) => (e.textContent = mmss(Math.ceil((S.timer - Date.now()) / 1000))));
    if (P.desk && n % 3 === 0) loadStatus();
    if (P.desk && n % 2 === 0 && ((S.open && S.tab === "pc") || S.st.widgets.sys)) call("stats").then((s) => { S.stats = s; updStats(); });
    if (n % 900 === 0) loadWx();
  }, 1000);
}
P.on("cursor", (c) => { cur = c; lastMove = Date.now(); aim(); });
P.on("media", (m) => { S.sysMedia = m; if (qi >= 0 && m.playing && audio.currentTime > 3) return stopLocal(); if (qi < 0) syncMedia(); });
P.on("player", (c) => ACT.media(c));
P.on("toast", notify);
P.on("clip", ({ item, list }) => { S.st.clipboard = list; faceKey = ""; if (!S.open) notify(item.type === "image" ? "Изображение скопировано" : "Скопировано: " + item.text.trim().slice(0, 40)); drawPill(); refresh("clip"); refresh("home"); drawWidgets("clip"); });
P.on("blur", () => { if (S.open && set().autoCollapse && over.hidden && !S.picking && S.amode === "idle") closePanel(); });
P.on("hotkey", (k) => {
  if (k === "open") S.open ? closePanel() : openPanel();
  if (k === "home") { homePos(); S.st.pos = null; save(); closePanel(); drawPill(); }
  if (k === "search") over.hidden ? ACT.launcher() : closeOver();
  if (k === "listen") listen();
  if (k === "clip") S.open && S.tab === "clip" ? closePanel() : openPanel("clip");
  if (k === "stop") { stopAgent(); closeOver(); notify("Остановлено"); }
  if (k === "dictate") ACT.dictate();
});
P.on("back", () => { if ($(".menu")) closeMenu(); else if (!over.hidden) closeOver(); else if (S.tab !== "home") go("home"); });
window.addEventListener("resize", () => { if (S.st) { layout(); snowOn(); } });
window.addEventListener("DOMContentLoaded", boot);
