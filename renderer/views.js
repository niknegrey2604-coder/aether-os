const VIEWS = {};
const U = { mtab: "find", mq: "", mres: null, mload: false, ctab: "hist", cq: "", tool: "", ntopic: "main", news: {}, spage: "look", wtab: "list", chatId: null, aiBusy: false };
const empty = (i, t) => `<div class="empty">${ic(i)}<div>${t}</div></div>`;
const loading = () => `<div class="empty"><div class="spin"></div></div>`;
const seg = (a, cur, items) => `<div class="seg">${items.map(([v, n, i]) => `<button class="${v === cur ? "on" : ""}" data-a="${a}" data-v="${v}">${i ? ic(i) : ""}${n}</button>`).join("")}</div>`;
const sw = (k, on = set()[k]) => `<button class="sw ${on ? "on" : ""}" data-a="sw" data-v="${k}"></button>`;
const srow = (t, d, c) => `<div class="set"><div class="grow"><b>${t}</b>${d ? `<div class="mut sm">${d}</div>` : ""}</div>${c}</div>`;
const slider = (name, v, icon, min = 0) => `<div class="sl">${icon}<input type="range" min="${min}" max="100" value="${v}" data-in="${name}"><output>${v}%</output></div>`;
const volSlider = () => { const v = S.status.vol; return v ? slider("vol", v.mute ? 0 : v.v, `<button class="ib s" data-a="mute" title="Выключить звук">${ic(v.mute || !v.v ? "volume-x" : "volume-2")}</button>`) : ""; };
let volT;
INP.vol = (v) => { S.status.vol = { v: +v, mute: false }; clearTimeout(volT); volT = setTimeout(() => call("vol", { v: +v }), 40); };
INP.bright = (v) => { S.bright = +v; clearTimeout(volT); volT = setTimeout(() => call("bright", +v), 120); };
ACT.mute = async () => { if (!P.desk) return; S.status.vol = await call("vol", { mute: !S.status.vol.mute }); render(true); };
ACT.sw = (k, el) => { setting(k, !set()[k]); el.classList.toggle("on", !!set()[k]); if (k === "wake") wakeLoop(); if (k === "autostart") call("autostart", set().autostart); };
const controls = (small) => `<div class="ctl"><button class="ib" data-a="media" data-v="prev">${ic("skip-back")}</button><button class="ib play" ${small ? 'style="width:38px;height:38px"' : ""} data-a="media" data-v="toggle">${ic(S.media.playing ? "pause" : "play")}</button><button class="ib" data-a="media" data-v="next">${ic("skip-forward")}</button></div>`;
const progress = () => `<div><div class="bar" data-a="seek"><i data-m="bar"></i></div><div class="row mut sm" style="justify-content:space-between;margin-top:5px"><span data-m="pos"></span><span data-m="dur"></span></div></div>`;
ACT.seek = (_, el, e) => { if (!S.media.duration) return; const r = el.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * S.media.duration); };
const srcName = (a = "") => /spotify/i.test(a) ? "Spotify" : /yandex.*music|Яндекс Музыка/i.test(a) ? "Яндекс Музыка" : /chrome/i.test(a) ? "Chrome" : /msedge/i.test(a) ? "Edge" : /firefox|308046B0/i.test(a) ? "Firefox" : /yandex|browser/i.test(a) ? "Яндекс Браузер" : /opera/i.test(a) ? "Opera" : /zune|media/i.test(a) ? "Медиаплеер" : /vlc/i.test(a) ? "VLC" : /telegram/i.test(a) ? "Telegram" : a && !/[._!\\]|^[0-9A-F]{12,}$/.test(a) ? a : "Системный плеер";

/* ================= Главная ================= */
VIEWS.home = {
  async load() { await loadStatus(); if (P.desk) S.bright = await call("bright").catch(() => -1); refresh("home"); },
  html() {
    const h = new Date().getHours(), hi = h < 5 ? "Доброй ночи" : h < 12 ? "Доброе утро" : h < 18 ? "Добрый день" : "Добрый вечер";
    const s = S.status, r = s.radios || {}, m = S.media, c = S.wx && S.wx.current;
    let tiles, tools;
    if (P.desk) {
      tiles = [
        ["wifi", "wifi", "Wi-Fi", "#0a84ff", r.WiFi ?? s.net === "wifi", s.net === "eth" ? "Кабель" : r.WiFi === undefined ? (s.net ? "Подключено" : "Нет сети") : r.WiFi ? "Вкл." : "Выкл."],
        ["bt", "bluetooth", "Bluetooth", "#0a84ff", r.Bluetooth, r.Bluetooth === undefined ? "Настройки" : r.Bluetooth ? "Вкл." : "Выкл."],
        ["vpn", "shield", "VPN", "#30c85e", !!s.vpn, s.vpn || "Выкл."],
        ["dark", "moon", "Тёмная тема", "#8b5cf6", s.dark, s.dark ? "Вкл." : "Выкл."],
        ["dnd", "bell-off", "Тишина", "#6366f1", set().dnd, set().dnd ? "Вкл." : "Выкл."],
        ["mic", s.micVol && s.micVol.mute ? "mic-off" : "mic", "Микрофон", "#ff9f0a", s.micVol && !s.micVol.mute, !s.micVol ? "Не найден" : s.micVol.mute ? "Выкл." : s.mic ? "Занят" : "Вкл."],
        ["power", "power", "Питание", "", false, s.battery >= 0 ? `${s.battery}%` : "Сон, выкл."],
        ["standby", "clock", "Ожидание", "", false, "Часы"]
      ];
      tools = [["area", "crop", "Область", "#3b9dff"], ["full", "maximize", "Весь экран", "#b57bff"], ["ocr", "scan-text", "Текст", "#f0a35e"], ["rec", "video", S.rec ? "Стоп" : "Запись", "#ff5a50"], ["screen", "languages", "Экран", "#34d36b"], ["pick", "pipette", "Пипетка", "#ff5c8a"], ["caps", "captions", "Субтитры", "#f5c518"], ["dictate", "audio-lines", "Диктовка", "#2dd4d4"]];
    } else {
      tiles = P.android ? [["a:wifi", "wifi", "Wi-Fi", "#0a84ff", S.dev && S.dev.wifi, "Настройки"], ["a:bluetooth", "bluetooth", "Bluetooth", "#0a84ff", false, "Настройки"], ["torch", "zap", "Фонарик", "#ff9f0a", U.torch, U.torch ? "Вкл." : "Выкл."], ["a:sound", "volume-2", "Звук", "#ec4899", false, "Настройки"]] : [];
      tools = [["listen", "mic", "Голос", "#ff5a50"], ["standby", "clock", "Часы", "#3b9dff"], ["t:widgets", "timer", "Таймер", "#f0a35e"], ["t:ai", "sparkles", "ИИ-чат", "#b57bff"], ["tr", "languages", "Перевод", "#34d36b"], ["t:clip", "clipboard", "Буфер", "#2dd4d4"], ["radio", "radio", "Радио", "#ff5c8a"], ["t:news", "newspaper", "Новости", "#f5c518"]];
    }
    const clips = S.st.clipboard.slice(0, 3);
    return `<div class="hello"><h2>${hi}${set().user ? ", " + esc(set().user) : ""}</h2><span class="mut">${new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</span></div>
    <div class="g2">
      <div class="card"><div class="lbl">${tiles.length ? "Управление" : esc(set().assistantName)}</div>
        ${tiles.length ? `<div class="tiles">${tiles.map(([id, i, n, col, on, sub]) => `<button class="tile ${on ? "on" : ""}" style="--c:${col}" data-a="tile" data-v="${id}"><span class="rnd">${ic(i)}</span><b>${n}</b><small>${esc(sub)}</small></button>`).join("")}</div>` : `<p class="mut" style="margin-bottom:12px">Спросите что угодно голосом или текстом.</p><button class="btn pri" data-a="tab" data-v="altron">${ic("bot")}Открыть ассистента</button>`}
        ${volSlider()}${P.desk && S.bright >= 0 ? slider("bright", S.bright, `<span class="ib s">${ic("sun")}</span>`) : ""}
      </div>
      <div class="col" style="gap:12px">
        <div class="card grow" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px">
          <div class="row" data-a="tab" data-v="music" style="cursor:pointer;gap:12px">${cover(m.art)}<div class="grow"><div class="mut sm">${m.title ? esc(srcName(m.app)) : "Музыка"}</div><h3 class="ell">${esc(m.title || (P.android ? "Управление плеером" : "Ничего не играет"))}</h3><div class="mut ell">${esc(m.artist || (P.android ? "Кнопки управляют текущим треком" : "Нажмите, чтобы найти трек"))}</div></div></div>
          ${m.title ? progress() : ""}${m.title || P.android ? controls(true) : `<button class="btn" data-a="tool" data-v="radio">${ic("radio")}Включить радио</button>`}
        </div>
        <div class="card row" data-a="tab" data-v="weather" style="cursor:pointer;gap:14px"><span style="color:var(--ac2);zoom:1.7">${ic(c ? Core.WX(c.weather_code, c.is_day)[0] : "cloud")}</span><div style="font-size:30px;font-weight:400">${deg(c && c.temperature_2m)}</div><div class="grow"><h3 class="ell">${esc(set().city)}</h3><div class="mut sm ell">${c ? Core.WX(c.weather_code)[1] + " · " + deg(S.wx.daily.temperature_2m_min[0]) + "…" + deg(S.wx.daily.temperature_2m_max[0]) : S.wxErr ? "Нет соединения" : "Загрузка…"}</div></div></div>
      </div>
    </div>
    <div class="card" style="margin-top:12px;padding:10px"><div class="tools">${tools.map(([id, i, n, col]) => `<button class="tool" style="--c:${col}" data-a="tool" data-v="${id}"><span class="rnd">${ic(i)}</span>${n}</button>`).join("")}</div></div>
    ${P.desk ? `<div class="clipbar"><span class="mut">${ic("clipboard")}</span><div class="row grow" style="overflow:hidden">${clips.map((c) => `<button class="clipchip" data-a="clip" data-v="${c.id}">${c.thumb ? `<img src="${c.thumb}">` : ""}<span class="ell">${esc(c.text.slice(0, 60))}</span></button>`).join("") || '<span class="mut sm">Здесь появится всё, что вы копируете</span>'}</div><button class="btn s" data-a="tab" data-v="clip">Весь буфер${ic("chevron-right")}</button></div>` : ""}`;
  },
  after: tickMedia
};
ACT.tile = async (id) => {
  const s = S.status, r = s.radios || {};
  if (id.startsWith("a:")) return call("sysopen", id.slice(2));
  switch (id) {
    case "wifi": if (r.WiFi === undefined) { closePanel(); return call("open", "ms-settings:network-wifi"); } if (r.WiFi && !(await ask("Выключить Wi-Fi? Интернет пропадёт.", "Выключить"))) return; await call("radio", "WiFi"); break;
    case "bt": if (r.Bluetooth === undefined) { closePanel(); return call("open", "ms-settings:bluetooth"); } await call("radio", "Bluetooth"); break;
    case "vpn": closePanel(); return call("open", "ms-settings:network-vpn");
    case "dark": s.dark = await call("theme"); break;
    case "dnd": setting("dnd", !set().dnd); toast(set().dnd ? "Уведомления острова скрыты" : "Уведомления острова включены"); break;
    case "mic": if (s.micVol) s.micVol = await call("vol", { flow: 1, mute: !s.micVol.mute }); break;
    case "power": return go("pc");
    case "standby": return ACT.standby();
    case "torch": try { U.torch = await call("torch"); } catch { toast("Фонарик недоступен"); } break;
  }
  render(true); await sleep(600); await loadStatus(); refresh("home");
};
ACT.standby = () => {
  closePanel();
  const c = S.wx && S.wx.current;
  overlay(`<div class="standby" data-a="overclose"><div class="t" data-clock>${hm()}</div><div class="d">${new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}${c ? " · " + deg(c.temperature_2m) : ""}</div>${S.media.title ? `<div class="d" style="font-size:18px">♪ ${esc(S.media.title)} — ${esc(S.media.artist)}</div>` : ""}</div>`, "");
};
ACT.tool = async (id) => {
  if (id === "t:widgets") U.wtab = "timer";
  if (id.startsWith("t:")) return go(id.slice(2));
  if (id === "listen") { go("altron"); return listen(); }
  if (id === "radio") { U.mtab = "radio"; U.mres = null; U.mq = ""; return go("music"); }
  if (id === "tr") { U.ctab = "text"; return go("clip"); }
  if (id === "screen") { closePanel(); return translateScreen(S.tr ? { off: true } : {}); }
  if (id === "full") { closePanel(); await sleep(500); try { await call("shot"); notify("Скриншот сохранён в Изображения › Aether"); } catch { notify("Не удалось сделать скриншот"); } return; }
  if (id === "area" || id === "ocr" || id === "pick") return cropper(id);
  if (id === "phone") return phoneShare();
  ACT[id]();
};
async function cropper(mode) {
  closePanel(); await sleep(450);
  const src = await call("grab");
  const tip = { area: "Выделите область для скриншота · Esc — отмена", ocr: "Выделите текст, который нужно распознать · Esc — отмена", pick: "Нажмите, чтобы скопировать цвет · Esc — отмена" }[mode];
  overlay(`<div class="cropper"><img src="${src}">${mode === "pick" ? `<div class="loupe"><i></i><span></span></div>` : `<div class="box"></div>`}<div class="tip">${tip}</div></div>`, "");
  const el = $(".cropper"), img = $("img", el);
  if (mode === "pick") {
    await img.decode(); const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const at = (e) => "#" + [...g.getImageData(Math.floor((e.clientX / innerWidth) * c.width), Math.floor((e.clientY / innerHeight) * c.height), 1, 1).data.slice(0, 3)].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
    const L = $(".loupe");
    el.onpointermove = (e) => { const h = at(e); L.style.left = Math.min(e.clientX + 18, innerWidth - 130) + "px"; L.style.top = Math.min(e.clientY + 18, innerHeight - 50) + "px"; $("i", L).style.background = h; $("span", L).textContent = h; };
    el.onpointerdown = (e) => { const h = at(e); call("copy", h); closeOver(); notify(`Цвет ${h} скопирован`); };
    return;
  }
  const box = $(".box", el); let st;
  const R = (e) => ({ x: Math.min(st[0], e.clientX), y: Math.min(st[1], e.clientY), w: Math.abs(e.clientX - st[0]), h: Math.abs(e.clientY - st[1]) });
  el.onpointerdown = (e) => { st = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => { if (!st) return; const r = R(e); Object.assign(box.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" }); };
  el.onpointerup = async (e) => {
    if (!st) return; const r = R(e); closeOver(); if (r.w < 8 || r.h < 8) return;
    try {
      const res = await call("crop", { ...r, mode });
      if (mode === "ocr") { if (!res) return notify("Текст не найден"); U.tool = res; U.ctab = "text"; openPanel("clip"); toast("Текст распознан и скопирован"); }
      else notify("Скриншот сохранён и скопирован");
    } catch { notify("Не получилось обработать область"); }
  };
}
ACT.rec = async () => {
  if (S.rec) return S.rec.r.stop();
  closePanel();
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
    const r = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9,opus", videoBitsPerSecond: 8e6 }), parts = [];
    r.ondataavailable = (e) => parts.push(e.data);
    r.onstop = async () => { stream.getTracks().forEach((t) => t.stop()); S.rec = null; drawPill(); const f = await call("rec:save", new Uint8Array(await new Blob(parts).arrayBuffer())); notify("Запись сохранена"); call("reveal", f); };
    r.start(1000); S.rec = { r, at: Date.now() }; notify("Идёт запись экрана. Остановить — в инструментах");
  } catch { notify("Не удалось начать запись"); }
};
function phoneShare(text) {
  text = text || (S.st.clipboard.find((c) => c.type === "text") || {}).text || "https://niknegrey2604-coder.github.io/aether-os/";
  modal(`<h2>Передать на телефон</h2><div class="mut">Наведите камеру телефона на QR-код.</div><div class="qr" id="qr"></div><textarea class="inp" id="qrt" rows="3">${esc(text.slice(0, 900))}</textarea><div class="row"><button class="btn" data-a="url" data-v="ms-phone:">${ic("smartphone")}Связь с телефоном</button><span class="grow"></span><button class="btn pri" data-a="overclose">Готово</button></div>`);
  const draw = () => { try { qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"]; const q = qrcode(0, "L"); q.addData($("#qrt").value.slice(0, 900) || " ", "Byte"); q.make(); $("#qr").innerHTML = q.createSvgTag({ scalable: true, margin: 0 }); } catch { $("#qr").innerHTML = '<span style="color:#000;line-height:1.4">Слишком длинный текст</span>'; } };
  $("#qrt").oninput = draw; draw();
}
ACT.caps = async () => {
  const el = $("#caps");
  if (Voice.mode === "caps") { Voice.stop(); el.hidden = true; drawPill(); return wakeLoop(); }
  closePanel(); el.hidden = false; el.textContent = "Загружаю распознавание…";
  try {
    await call("asr:load"); Voice.stop();
    await Voice.loop("caps", async (d) => { const t = await call("asr", { samples: d, rate: 16000 }); if (t && Voice.mode === "caps") { el.textContent = t; clearTimeout(U.capT); U.capT = setTimeout(() => (el.textContent = "…"), 6000); } });
    el.textContent = "Субтитры включены — говорите"; drawPill();
  } catch { el.hidden = true; notify("Субтитры недоступны"); }
};
ACT.dictate = async () => {
  if (S.amode === "listen") return Voice.end(true);
  closePanel(); stopAgent(); const id = ++runId; amode("listen", "Диктуйте…");
  try { const t = await hear(); if (id !== runId) return; amode("idle"); if (t) await call("dictate", t + " "); else notify("Ничего не услышал"); } catch { amode("idle"); notify("Диктовка недоступна"); }
};

/* ================= Музыка ================= */
VIEWS.music = {
  fill: true, mscroll: true,
  load() { if (U.mtab === "radio" && !U.mres) msearch(); },
  html() {
    const m = S.media, L = S.lyr;
    const res = U.mload ? loading() : U.mres ? (U.mres.length ? U.mres.map((t, i) => `<div class="item ${m.key === t.src && t.src ? "cur" : ""}" data-a="mplay" data-v="${i}">${cover(t.art, "s")}<div class="grow"><b class="ell">${esc(t.title)}</b><div class="mut sm ell">${esc(t.artist)}${t.len ? " · " + esc(t.len) : ""}${t.kind === "preview" ? " · фрагмент" : ""}</div></div><span class="mut">${ic(t.kind === "yt" ? "external-link" : "play")}</span></div>`).join("") : empty("search", "Ничего не найдено")) : "";
    return `<div class="mgrid">
    <div class="card">
      <div class="row" style="gap:14px">${cover(m.art, "l")}<div class="grow"><div class="mut sm ell">${m.title ? esc(srcName(m.app)) : "Плеер"}</div><h3 style="font-size:16px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(m.title || "Ничего не играет")}</h3><div class="mut ell">${esc(m.artist || "")}</div></div></div>
      ${progress()}${controls()}${volSlider().replace('class="sl"', 'class="sl" style="margin:0"')}
      ${m.local ? `<div class="row" style="justify-content:center"><button class="btn s" data-a="mstop">${ic("square")}Выключить</button>${m.link ? `<button class="btn s" data-a="mfull">Полная версия${ic("external-link")}</button>` : ""}</div>` : ""}
      <div class="lyr ${L && (!L.synced || m.local) ? "plain" : ""}" id="lyr">${S.lyrLoad ? '<p class="mut">Ищу текст песни…</p>' : L ? L.lines.map((l) => `<p data-a="lyr" data-v="${l.t ?? ""}">${esc(l.s) || "♪"}</p>`).join("") : `<p class="mut" style="cursor:default;font-weight:400">${m.title ? "Текст песни не найден" : "Здесь появится текст песни"}</p>`}</div>
    </div>
    <div class="card">
      <div>${seg("mtab", U.mtab, [["find", "Поиск", "search"], ["radio", "Радио", "radio"]])}</div>
      <div class="row"><input class="inp" id="mq" placeholder="${U.mtab === "radio" ? "Название радиостанции" : "Песня, артист или видео"}" value="${esc(U.mq)}" data-in="mq" data-enter="msearch"><button class="btn pri" style="height:38px" data-a="msearch">${ic("search")}</button></div>
      <div class="scroll">${res}
      ${U.mtab === "find" ? `<div class="lbl" style="margin:${U.mres ? "14px" : "4px"} 2px 10px">Открыть в сервисе</div><div class="svc">${Core.SERVICES.map((s) => `<button data-a="svc" data-v="${s.id}"><span class="logo" style="background:${s.color};${s.id === "ya" ? "color:#111" : ""}">${s.name[0]}</span><span class="ell">${s.name}</span></button>`).join("")}</div>` : ""}</div>
    </div></div>`;
  },
  after: tickMedia
};
INP.mq = (v) => (U.mq = v);
ACT.mtab = (v) => { U.mtab = v; U.mres = null; U.mq = ""; render(true); if (v === "radio") msearch(); };
ACT.msearch = () => msearch();

ACT.mplay = (i) => { const t = U.mres[i]; if (t.kind === "yt") { call("open", t.url); closePanel(); } else playLocal(U.mres, +i); };
ACT.mstop = stopLocal;
ACT.mfull = () => ACT.url("https://music.youtube.com/search?q=" + encodeURIComponent(S.media.artist + " " + S.media.title));
ACT.lyr = (t) => { if (t !== "" && !S.media.local) seek(+t); };
ACT.svc = (id) => { call("service", { id, q: U.mq.trim() }); closePanel(); };
async function msearch() {
  const q = U.mq.trim(), tab = U.mtab;
  if (!q && tab === "find") { U.mres = null; return render(true); }
  U.mload = true; render(true);
  let r = [];
  try { r = tab === "radio" ? await Core.radio(q) : P.desk ? await call("youtube", q).catch(() => []) : []; if (!r.length && tab === "find") r = await Core.tracks(q); } catch { toast("Нет соединения"); }
  if (tab !== U.mtab) { U.mload = false; return; }
  U.mres = r; U.mload = false; if (S.tab === "music") render(true);
}

/* ================= Альтрон ================= */
const VOICES = [["altron", "Альтрон (низкий)"], ["dmitry", "Дмитрий"], ["svetlana", "Светлана"], ["andrew", "Эндрю"], ["ava", "Ава"]];
const modelList = () => [["cloud", "Авто (облако)"], ...S.models.map((m) => [m, m + " · локально"]), ...(S.info.hasKey || set().apiUrl ? [["custom", "Своя: " + (set().apiModel || "API")]] : []), ["paid", "Платная модель…"]];
const modelBtn = () => `<button class="btn s" data-a="model">${ic("cpu")}<span class="ell" style="max-width:150px">${esc((modelList().find((m) => m[0] === set().model) || [0, set().model])[1])}</span>${ic("chevron-down")}</button>`;
ACT.model = (_, el) => menu(el, modelList(), set().model, (v) => { if (v === "paid") { U.spage = "ai"; return openPanel("settings"); } setting("model", v); render(true); });
const HINTS = () => P.desk ? [["mouse-pointer-2", "Переведи курсор в центр экрана"], ["app-window", "Открой Telegram мышкой"], ["play", "Включи на ютубе lofi hip hop"], ["eye", "Что сейчас на экране?"], ["globe", "Открой сайт grok.com"], ["timer", "Поставь таймер на 5 минут"]] : [["cloud-sun", "Какая погода?"], ["play", "Найди на ютубе lofi"], ["timer", "Поставь таймер на 5 минут"], ["sparkles", "Расскажи интересный факт о космосе"]];
VIEWS.altron = {
  fill: true,
  html: () => `<div class="alt"><div class="stage"><canvas id="orb" data-a="listen" title="Нажмите и говорите"></canvas><h2>${esc(set().assistantName)}</h2><div class="mut" id="astat" style="min-height:38px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden"></div>
    <div class="row wrap" style="justify-content:center"><button class="btn pri" data-a="listen" data-idle>${ic("mic")}Слушать</button><button class="btn red" data-a="astop" data-busy hidden>${ic("square")}Стоп</button><button class="ib f" data-a="voiceToggle" title="Озвучивать ответы">${ic(set().speak ? "volume-2" : "volume-x")}</button><button class="ib f" data-a="aclear" title="Очистить">${ic("trash-2")}</button></div>
    <div class="hide-m" style="margin-top:6px">${modelBtn()}</div>
    ${P.desk ? `<button class="btn s ${set().control ? "pri" : ""}" data-a="access" style="margin-top:8px">${set().control ? "Полный доступ включён" : "Дать полный доступ"}</button><button class="btn s" data-a="tr" style="margin-top:6px">${ic("languages")}${S.tr ? "Выключить перевод" : "Перевести экран"}</button><div class="row hide-m" style="margin-top:auto;text-align:left"><div class="grow sm"><b>Отклик на имя</b><div class="mut">После ответа микрофон команды выключается</div></div>${sw("wake")}</div><div class="mut sm hide-m">Экстренная остановка <kbd>Ctrl+Shift+X</kbd></div>` : ""}</div>
    <div class="col" style="min-height:0;gap:8px"><div class="chat" id="chat"></div><div class="composer"><textarea id="aq" rows="1" placeholder="Команда или вопрос…" data-enter="asend" data-in="grow" data-t9></textarea><button class="ib" id="amic" data-a="listen">${ic("mic")}</button><button class="ib go" data-a="asend">${ic("send")}</button></div></div></div>`,
  after() { orb = Orb($("#orb")); amode(S.amode, S.astat); drawChat(); if (P.desk) { $("#aq").focus(); call("asr:load").catch(() => {}); } }
};
function drawChat() {
  const c = $("#chat"); if (!c) return;
  const busy = S.amode === "think" || S.amode === "act";
  c.innerHTML = (S.chat.length ? S.chat.map((m) => `<div class="msg ${m.role === "user" ? "u" : ""} ${m.error ? "e" : ""}">${esc(m.text)}${m.img ? `<img src="${esc(m.img)}" alt="" style="display:block;max-width:100%;border-radius:12px;margin-top:8px">` : ""}${m.video ? `<video src="${esc(m.video)}" controls style="display:block;max-width:100%;border-radius:12px;margin-top:8px"></video>` : ""}${(m.steps || []).filter((s) => !m.text.includes(s)).map((s) => `<div class="st">${ic("check")}${esc(s)}</div>`).join("")}</div>`).join("") : `<div class="mut" style="margin:auto 0 4px">Попробуйте сказать:</div><div class="g2e" style="gap:8px">${HINTS().map(([i, t]) => `<button class="hint" data-a="hint" data-v="${esc(t)}">${ic(i)}${esc(t)}</button>`).join("")}</div>`) + (busy && S.chat.length && S.chat[S.chat.length - 1].role === "user" ? `<div class="msg dots"><i></i><i></i><i></i></div>` : "");
  c.scrollTop = c.scrollHeight;
}
INP.grow = (_, el) => { el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; };
ACT.asend = () => { const q = $("#aq"), t = q.value; q.value = ""; INP.grow(0, q); const b = $("#t9"); if (b) b.hidden = true; command(t); };
ACT.hint = (t) => command(t);
ACT.aclear = () => { S.chat = []; drawChat(); };
ACT.voiceToggle = (_, el) => { const on = !set().speak; setting("speak", on); setting("speakTyped", on); if (!on) Voice.hush(); el.innerHTML = ic(on ? "volume-2" : "volume-x"); };
ACT.access = () => { setting("control", !set().control); toast(set().control ? "Альтрону дан полный доступ к компьютеру" : "Управление компьютером выключено"); render(true); };
ACT.tr = () => translateScreen(S.tr ? { off: true } : {});

/* ================= ИИ-чат ================= */
function md(src) {
  const blocks = [];
  let s = esc(src.replace(/<think>[\s\S]*?<\/think>/g, "").trim()).replace(/```\w*\n?([\s\S]*?)(```|$)/g, (_, c) => `\u0000${blocks.push(`<pre><code>${c.trim()}</code></pre>`) - 1}\u0000`);
  const inl = (t) => t.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|\s)\*([^*\n]+)\*/g, "$1<i>$2</i>");
  return s.split(/\n{2,}/).map((p) => {
    if (/^\u0000\d+\u0000$/.test(p.trim())) return p;
    const ls = p.split("\n");
    if (ls.every((l) => /^\s*[-*•] /.test(l))) return `<ul>${ls.map((l) => `<li>${inl(l.replace(/^\s*[-*•] /, ""))}</li>`).join("")}</ul>`;
    if (ls.every((l) => /^\s*\d+[.)] /.test(l))) return `<ol>${ls.map((l) => `<li>${inl(l.replace(/^\s*\d+[.)] /, ""))}</li>`).join("")}</ol>`;
    return `<p>${ls.map((l) => (/^#{1,6} /.test(l) ? `<b>${inl(l.replace(/^#+ /, ""))}</b>` : inl(l.replace(/^\s*[-*] /, "• ")))).join("<br>")}</p>`;
  }).join("").replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[i]);
}
const curChat = () => S.st.chats.find((c) => c.id === U.chatId);
VIEWS.ai = {
  fill: true,
  html() {
    const c = curChat();
    return `<div class="row" style="margin-bottom:8px"><button class="btn s" data-a="chats">${ic("history")}<span class="ell" style="max-width:180px">${esc(c ? c.title : "Новый чат")}</span>${ic("chevron-down")}</button><button class="ib s f" data-a="newchat" title="Новый чат">${ic("square-pen")}</button>${c ? `<button class="ib s f" data-a="delchat" title="Удалить чат">${ic("trash-2")}</button>` : ""}<span class="grow"></span>${modelBtn()}</div>
    <div class="chat" id="aichat">${c ? c.msgs.map((m, i) => m.role === "user" ? `<div class="msg u">${esc(m.content)}</div>` : `<div class="msg md ${m.err ? "e" : ""}">${md(m.content)}<div class="row" style="margin:6px 0 -4px -6px;gap:0"><button class="ib s" data-a="aicopy" data-v="${i}" title="Копировать">${ic("copy")}</button><button class="ib s" data-a="aisay" data-v="${i}" title="Озвучить">${ic("volume-2")}</button></div></div>`).join("") + (U.aiBusy === c.id ? `<div class="msg dots"><i></i><i></i><i></i></div>` : "")
      : `<div class="empty" style="gap:14px">${ic("sparkles")}<h2 style="color:rgb(var(--fg))">Чем помочь?</h2><div class="g2e" style="gap:8px;color:rgb(var(--fg))">${[["pencil", "Напиши поздравление с днём рождения"], ["zap", "Объясни простыми словами, как работает нейросеть"], ["list-todo", "Составь план тренировок на неделю"], ["languages", "Помоги выучить 10 английских фраз для путешествий"]].map(([i, t]) => `<button class="hint" data-a="aihint" data-v="${t}">${ic(i)}${t}</button>`).join("")}</div></div>`}</div>
    <div class="composer"><textarea id="aiq" rows="1" placeholder="Сообщение…" data-enter="aisend" data-in="aiq" data-t9>${esc(U.aiq || "")}</textarea><button class="ib go" data-a="aisend">${ic("send")}</button></div>`;
  },
  after() { const c = $("#aichat"); c.scrollTop = c.scrollHeight; if (P.desk) $("#aiq").focus(); }
};
INP.aiq = (v, el) => { U.aiq = v; INP.grow(v, el); };
ACT.newchat = () => { U.chatId = null; render(); };
ACT.delchat = () => { S.st.chats = S.st.chats.filter((c) => c.id !== U.chatId); U.chatId = null; save(); render(); };
ACT.chats = (_, el) => S.st.chats.length ? menu(el, S.st.chats.map((c) => [c.id, c.title]), U.chatId, (v) => { U.chatId = v; render(); }) : toast("История пуста");
ACT.aicopy = (i) => { call("copy", curChat().msgs[i].content); toast("Скопировано"); };
ACT.aisay = async (i) => { if (S.amode === "speak") return stopAgent(); await speak(curChat().msgs[i].content.slice(0, 800), true); amode("idle"); };
ACT.aihint = (t) => aiSend(t);
ACT.aisend = () => aiSend($("#aiq").value);
async function aiSend(text, shown) {
  text = (text || "").trim(); if (!text || U.aiBusy) return;
  let c = curChat();
  if (!c) { c = { id: Date.now(), title: (shown || text).slice(0, 40), msgs: [] }; S.st.chats.unshift(c); S.st.chats = S.st.chats.slice(0, 30); U.chatId = c.id; }
  c.msgs.push({ role: "user", content: text }); U.aiq = ""; U.aiBusy = c.id;
  if (S.tab !== "ai") go("ai"); else render(true);
  try { const a = await call("chat", { messages: [{ role: "system", content: "Ты полезный ИИ-ассистент в приложении Aether OS. Отвечай на языке пользователя, по умолчанию по-русски. Сегодня " + new Date().toLocaleDateString("ru-RU") + "." }, ...c.msgs.filter((m) => !m.err).slice(-16)] }); c.msgs.push({ role: "assistant", content: a || "Пустой ответ." }); }
  catch { c.msgs.push({ role: "assistant", content: "Не удалось получить ответ. Возможно, исчерпан лимит бесплатных моделей. Подождите минуту или добавьте свой ключ в настройках.", err: true }); }
  U.aiBusy = false; save(); if (S.tab === "ai") render(true);
}

/* ================= Погода ================= */
VIEWS.weather = {
  load() { if (!S.wx) loadWx(); },
  html() {
    const w = S.wx, head = `<div class="row" style="margin-bottom:12px"><input class="inp" placeholder="Найти город…" data-in="city" style="max-width:320px"><button class="ib f" data-a="locate" title="Определить автоматически">${ic("locate-fixed")}</button><button class="ib f" data-a="wxre" title="Обновить">${ic("refresh-cw")}</button></div><div id="cities"></div>`;
    if (!w) return head + (S.wxErr ? empty("cloud", "Не удалось загрузить погоду") : loading());
    const c = w.current, d = w.daily, H = w.hourly, [i, desc] = Core.WX(c.weather_code, c.is_day);
    let h0 = H.time.findIndex((t) => t >= c.time.slice(0, 13)); if (h0 < 0) h0 = 0;
    const lo = Math.min(...d.temperature_2m_min), hi = Math.max(...d.temperature_2m_max), span = hi - lo || 1;
    const mini = (i, n, v) => `<div class="card"><div class="row mut sm">${ic(i)}${n}</div><b>${v}</b></div>`;
    return head + `<div class="whero">${ic(i)}<div class="t">${deg(c.temperature_2m)}</div><div class="grow"><h2>${esc(set().city)}</h2><div>${desc}</div><div class="sm" style="opacity:.75">Макс. ${deg(d.temperature_2m_max[0])} · мин. ${deg(d.temperature_2m_min[0])}</div></div></div>
    <div class="card" style="margin:12px 0;padding:8px"><div class="hours">${H.time.slice(h0, h0 + 24).map((t, k) => { const j = h0 + k; return `<div><span class="mut sm">${k ? t.slice(11, 16) : "Сейчас"}</span>${ic(Core.WX(H.weather_code[j], H.is_day[j])[0])}<b>${deg(H.temperature_2m[j])}</b><span class="sm" style="color:#5ac8fa;height:16px">${H.precipitation_probability[j] >= 20 ? H.precipitation_probability[j] + "%" : ""}</span></div>`; }).join("")}</div></div>
    <div class="g2"><div class="card">${d.time.map((t, k) => `<div class="day"><b>${k ? new Date(t).toLocaleDateString("ru-RU", { weekday: "short" }) : "Сег."}</b>${ic(Core.WX(d.weather_code[k])[0])}<span class="mut sm ell">${Core.WX(d.weather_code[k])[1]}</span><span class="mut" style="text-align:right">${deg(d.temperature_2m_min[k])}</span><div class="rng"><i style="left:${((d.temperature_2m_min[k] - lo) / span) * 100}%;right:${((hi - d.temperature_2m_max[k]) / span) * 100}%;background-position:-${((d.temperature_2m_min[k] - lo) / span) * 90}px"></i></div><b>${deg(d.temperature_2m_max[k])}</b></div>`).join("")}</div>
    <div class="mini">${mini("thermometer", "Ощущается", deg(c.apparent_temperature))}${mini("wind", "Ветер", Math.round(c.wind_speed_10m) + " м/с")}${mini("droplet", "Влажность", c.relative_humidity_2m + "%")}${mini("gauge", "Давление", Math.round(c.pressure_msl * 0.75006) + " мм")}${mini("sunrise", "Восход", d.sunrise[0].slice(11))}${mini("sunset", "Закат", d.sunset[0].slice(11))}${mini("umbrella", "Осадки", (d.precipitation_probability_max[0] ?? 0) + "%")}${mini("sun", "УФ-индекс", Math.round(d.uv_index_max[0] ?? 0))}</div></div>`;
  },
  after() { const h = $(".hours"); if (h) h.onwheel = (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { h.scrollLeft += e.deltaY; e.preventDefault(); } }; }
};
let cityT;
INP.city = (v) => { clearTimeout(cityT); const box = $("#cities"); if (v.trim().length < 2) return (box.innerHTML = ""); cityT = setTimeout(async () => { U.cities = await Core.cities(v.trim()).catch(() => []); box.innerHTML = `<div class="card" style="margin-bottom:12px;padding:6px">${U.cities.map((c, i) => `<div class="item" data-a="city" data-v="${i}"><b>${esc(c.city)}</b><span class="mut sm">${esc(c.sub)}</span></div>`).join("") || '<div class="mut" style="padding:8px">Город не найден</div>'}</div>`; }, 350); };
async function setCity({ city, lat, lon }) { Object.assign(set(), { city, lat, lon }); save(); S.wx = null; render(); await loadWx(); }
ACT.city = (i) => setCity(U.cities[i]);
ACT.locate = async () => { try { await setCity(await Core.locate()); } catch { toast("Не удалось определить город"); } };
ACT.wxre = () => { loadWx(); toast("Обновляю прогноз"); };

/* ================= Буфер ================= */
function clipList() {
  const q = U.cq.toLowerCase(), l = S.st.clipboard.filter((c) => !q || c.text.toLowerCase().includes(q)).sort((a, b) => !!b.pin - !!a.pin);
  if (!l.length) return empty("clipboard", q ? "Ничего не найдено" : P.desk ? "Скопируйте что-нибудь — оно появится здесь.<br>Клик вставляет в активное окно." : "Сохраняйте сюда текст из буфера обмена.");
  return `<div class="clips">${l.map((c) => `<div class="clip" data-a="clip" data-v="${c.id}">${c.thumb ? `<img src="${c.thumb}">` : `<div class="tx">${esc(c.text.slice(0, 300))}</div>`}<div class="mut sm row" style="height:20px">${c.pin ? ic("pin") : ""}${ago(c.at)}${c.thumb ? " · " + esc(c.text.replace("Изображение ", "")) : ""}</div><div class="acts"><button class="ib s" data-a="cpin" data-v="${c.id}" title="Закрепить">${ic(c.pin ? "pin-off" : "pin")}</button><button class="ib s" data-a="ccopy" data-v="${c.id}" title="Копировать">${ic("copy")}</button><button class="ib s" data-a="cedit" data-v="${c.id}" title="${c.thumb ? "Распознать текст" : "Обработать текст"}">${ic(c.thumb ? "scan-text" : "wand-sparkles")}</button><button class="ib s" data-a="cdel" data-v="${c.id}" title="Удалить">${ic("x")}</button></div></div>`).join("")}</div>`;
}
VIEWS.clip = {
  fill: true,
  html() {
    const tabs = [["hist", "История"], ...(P.desk ? [["shelf", "Полка"]] : []), ["text", "Текст"]];
    let b;
    if (U.ctab === "shelf") b = `<div class="scroll drop" id="drop" style="padding:10px">${S.st.shelf.length ? S.st.shelf.map((f, i) => `<div class="item" draggable="true" data-file="${esc(f)}" data-a="fopen" data-v="${i}">${ic("file")}<div class="grow"><b class="ell">${esc(f.split(/[\\/]/).pop())}</b><div class="mut sm ell">${esc(f)}</div></div><button class="ib s" data-a="freveal" data-v="${i}">${ic("folder")}</button><button class="ib s" data-a="fdel" data-v="${i}">${ic("x")}</button></div>`).join("") : empty("layers", "Перетащите файлы на остров, чтобы держать их под рукой.<br>Отсюда их можно вытащить в любое окно.")}</div>`;
    else if (U.ctab === "text") b = `<textarea class="inp grow" id="tool" placeholder="Введите или вставьте текст" data-in="tool" data-t9>${esc(U.tool)}</textarea><div class="chips" style="margin-top:10px">${[["tr", "languages", "Перевести"], ["fix", "check", "Исправить опечатки"], ["lay", "arrow-left-right", "Сменить раскладку"], ["up", "case-sensitive", "ПРОПИСНЫЕ"], ["low", "type", "строчные"], ["trim", "sliders-horizontal", "Убрать пробелы"], ["sum", "sparkles", "Пересказать"], ["gram", "wand-sparkles", "Исправить с ИИ"], ...(P.desk ? [["qr", "smartphone", "На телефон"]] : [])].map(([k, i, n]) => `<button class="btn s" data-a="tt" data-v="${k}">${ic(i)}${n}</button>`).join("")}</div><div class="row" style="margin-top:10px"><span class="mut sm grow" id="tcount"></span><button class="btn" data-a="tt" data-v="say">${ic("volume-2")}Озвучить</button><button class="btn pri" data-a="tt" data-v="copy">${ic("copy")}Копировать</button></div>`;
    else b = `<div class="scroll" id="clist">${clipList()}</div>`;
    return `<div class="row wrap" style="margin-bottom:12px">${seg("ctab", U.ctab, tabs)}${U.ctab === "hist" ? `<input class="inp grow" placeholder="Поиск" value="${esc(U.cq)}" data-in="cq">${P.desk ? "" : `<button class="btn pri" data-a="cadd">${ic("plus")}Вставить</button>`}<button class="ib f" data-a="cclear" title="Очистить">${ic("trash-2")}</button>` : U.ctab === "shelf" ? `<span class="grow"></span><button class="btn" data-a="fadd">${ic("plus")}Добавить файлы</button>` : ""}</div>${b}`;
  },
  after() { if ($("#tool")) INP.tool(U.tool); }
};
const clipById = (id) => S.st.clipboard.find((c) => String(c.id) === String(id));
const updClips = (l) => { S.st.clipboard = l; const c = $("#clist"); if (c) c.innerHTML = clipList(); drawWidgets("clip"); };
ACT.ctab = (v) => { U.ctab = v; render(); };
INP.cq = (v) => { U.cq = v; $("#clist").innerHTML = clipList(); };
INP.tool = (v) => { U.tool = v; $("#tcount").textContent = `${v.length} симв. · ${(v.match(/\S+/g) || []).length} сл.`; };
ACT.clip = async (id) => { if (P.desk) { closePanel(); await call("clip:use", { id: +id, paste: true }); } else { await call("clip:use", { id: +id }); toast("Скопировано"); } };
ACT.ccopy = async (id) => { await call("clip:use", { id: +id }); toast("Скопировано"); };
ACT.cpin = async (id) => updClips(await call("clip:pin", +id));
ACT.cdel = async (id) => updClips(await call("clip:del", +id));
ACT.cclear = async () => { if (await ask("Очистить историю буфера? Закреплённое останется.", "Очистить")) updClips(await call("clip:clear")); };
ACT.cadd = async () => { try { const t = await call("paste"); if (t) updClips(await call("clip:add", t)); else toast("Буфер пуст"); } catch { toast("Нет доступа к буферу"); } };
ACT.cedit = async (id) => { const c = clipById(id); const t = c.type === "image" ? await call("clip:ocr", c.id).catch(() => "") : c.text; if (!t) return toast("Текст не найден"); U.tool = t; ACT.ctab("text"); };
ACT.tt = async (k, el) => {
  const t = U.tool; if (!t.trim()) return toast("Сначала введите текст");
  const put = (v) => { if ($("#tool")) { $("#tool").value = v; INP.tool(v); } else U.tool = v; };
  try {
    if (k === "copy") { await call("copy", t); if (!P.desk) S.st.clipboard = await call("clip:add", t); return toast("Скопировано"); }
    if (k === "say") { if (S.amode === "speak") return stopAgent(); await speak(t, true); return amode("idle"); }
    if (k === "qr") return phoneShare(t);
    if (k === "sum") { U.chatId = null; return aiSend("Кратко перескажи этот текст:\n\n" + t, "Пересказ"); }
    if (k === "tr" || k === "gram") { el.disabled = true; put(k === "tr" ? await Core.translate(t) : (await call("chat", { messages: [{ role: "system", content: "Исправь орфографию, пунктуацию и грамматику. Верни только исправленный текст." }, { role: "user", content: t }] })).trim()); return; }
    put({ fix: Core.fixText, lay: Core.layout, up: (s) => s.toUpperCase(), low: (s) => s.toLowerCase(), trim: (s) => s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim() }[k](t));
  } catch { toast("Не удалось выполнить. Проверьте соединение."); } finally { el.disabled = false; }
};
function addShelf(fs) { S.st.shelf = [...new Set([...fs.filter(Boolean), ...S.st.shelf])]; save(); U.ctab = "shelf"; S.open ? go("clip") : openPanel("clip"); }
ACT.fadd = async () => { S.picking = true; const f = await call("file:pick"); S.picking = false; P.send("focus"); if (f.length) addShelf(f); };
ACT.fopen = (i) => { call("file:open", S.st.shelf[i]); closePanel(); };
ACT.freveal = (i) => { call("reveal", S.st.shelf[i]); closePanel(); };
ACT.fdel = (i) => { S.st.shelf.splice(i, 1); save(); render(true); };
if (P.desk) {
  document.addEventListener("dragover", (e) => e.preventDefault());
  document.addEventListener("drop", (e) => { e.preventDefault(); const f = [...e.dataTransfer.files].map((x) => window.aether.pathOf(x)).filter(Boolean); if (f.length && !U.dragOut) addShelf(f); });
  document.addEventListener("dragstart", (e) => { const el = e.target.closest && e.target.closest("[data-file]"); if (!el) return; e.preventDefault(); U.dragOut = true; P.send("dragfile", el.dataset.file); setTimeout(() => (U.dragOut = false), 1500); });
}

/* ================= Виджеты ================= */
const todoHtml = (n = 50) => `<div>${S.st.todos.slice(0, n).map((t) => `<div class="todo ${t.d ? "d" : ""}"><button class="ck" data-a="tdone" data-v="${t.id}">${ic("check")}</button><span>${esc(t.t)}</span><button class="ib s" data-a="tdel" data-v="${t.id}">${ic("x")}</button></div>`).join("") || '<div class="mut sm" style="padding:6px 0">Задач нет</div>'}</div><input class="inp" style="margin-top:8px" placeholder="Новая задача + Enter" data-enter="tadd">`;
const timerHtml = () => S.timer ? `<div class="big" data-timer style="font-size:44px;font-weight:300;font-variant-numeric:tabular-nums">${mmss(Math.ceil((S.timer - Date.now()) / 1000))}</div><div class="row" style="margin-top:8px"><button class="btn s" data-a="tplus">+1 мин</button><button class="btn s red" data-a="tstop">Сбросить</button></div>` : `<div class="chips">${[1, 5, 10, 15, 25, 45].map((m) => `<button class="btn s" data-a="tstart" data-v="${m}">${m} мин</button>`).join("")}</div><input class="inp" style="margin-top:10px" type="number" min="1" placeholder="Своё время, мин + Enter" data-enter="tstart">`;
const notesHtml = (h = 140) => `<textarea class="inp" style="height:${h}px" placeholder="Запишите мысль…" data-in="notes" data-notes>${esc(S.st.notes)}</textarea>`;
const statBars = () => [["cpu", "Процессор"], ["mem", "Память"], ["disk", "Диск C:"]].map(([k, n]) => `<div style="margin-bottom:10px"><div class="row sm" style="justify-content:space-between;margin-bottom:4px"><span>${n}</span><span class="mut" data-s="${k}t">—</span></div><div class="bar"><i data-s="${k}" style="width:0;background:var(--ac)"></i></div></div>`).join("");
const W = {
  clock: ["Часы", "clock", () => `<div class="big" data-clock>${hm()}</div><div class="mut">${new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</div>`],
  weather: ["Погода", "cloud-sun", () => { const c = S.wx && S.wx.current; return c ? `<div class="row" style="justify-content:space-between"><div class="big">${deg(c.temperature_2m)}</div><span style="zoom:2;color:var(--ac2)">${ic(Core.WX(c.weather_code, c.is_day)[0])}</span></div><b>${esc(set().city)}</b><div class="mut sm">${Core.WX(c.weather_code)[1]} · ветер ${Math.round(c.wind_speed_10m)} м/с</div>` : '<div class="mut">Загрузка погоды…</div>'; }],
  music: ["Музыка", "music", () => `<div class="row" style="margin-bottom:12px">${cover(S.media.art)}<div class="grow"><h3 class="ell">${esc(S.media.title || "Тишина")}</h3><div class="mut sm ell">${esc(S.media.artist || "Ничего не играет")}</div></div></div>${progress()}<div style="margin-top:8px">${controls(true)}</div>`],
  timer: ["Таймер", "timer", () => `<div class="lbl">Таймер</div>${timerHtml()}`],
  todo: ["Список дел", "list-todo", () => `<div class="lbl">Список дел</div><div style="max-height:260px;overflow:auto">${todoHtml(8)}</div>`],
  notes: ["Заметки", "sticky-note", () => `<div class="lbl">Заметки</div>${notesHtml()}`],
  clip: ["Буфер", "clipboard", () => `<div class="lbl">Буфер</div>${S.st.clipboard.slice(0, 4).map((c) => `<div class="item" data-a="ccopy" data-v="${c.id}"><span class="ell">${esc(c.text.slice(0, 80))}</span></div>`).join("") || '<div class="mut sm">Пусто</div>'}`],
  pet: ["Питомец", "paw-print", () => { const p = set().wpet || "mandarin"; return `<div class="petbox ${S.media.playing ? "dance" : ""}" data-a="wpet" style="width:96px;height:120px;margin:0 auto;cursor:pointer">${Chars.pet(p)}</div><div style="text-align:center"><b>${Chars.P[p][0]}</b><div class="mut sm">Нажмите, чтобы сменить</div></div>`; }],
  ...(P.desk ? { sys: ["Нагрузка", "activity", () => `<div class="lbl">Система</div>${statBars()}`] } : {})
};
function drawWidgets(only) {
  if (!S.st) return;
  const host = P.desk ? $("#widgets") : $("#mwidgets"); if (!host) return;
  for (const el of [...host.children]) if (!S.st.widgets[el.dataset.w]) el.remove();
  for (const [k, p] of Object.entries(S.st.widgets)) {
    if (!W[k] || (only && only !== k)) continue;
    let el = host.querySelector(`[data-w="${k}"]`);
    if (el && el.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && !only) continue;
    if (!el) { el = document.createElement("div"); el.className = "widget glass"; el.dataset.w = k; host.appendChild(el); if (P.desk) dragWidget(el, k); }
    if (P.desk) placeW(el, p);
    el.innerHTML = `<button class="ib s x" data-a="wtoggle" data-v="${k}">${ic("x")}</button>${W[k][2]()}`;
  }
  tickMedia(); updStats(); syncRects();
}
function placeW(el, p) { p.x = clamp(p.x, 0, innerWidth - 250); p.y = clamp(p.y, 0, innerHeight - 120); el.style.transform = `translate(${p.x}px,${p.y}px)`; }
function dragWidget(el, k) {
  el.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button,input,textarea,[data-a]")) { if (/INPUT|TEXTAREA/.test(e.target.tagName)) P.send("focus"); return; }
    const p = S.st.widgets[k], sx = e.clientX - p.x, sy = e.clientY - p.y; el.setPointerCapture(e.pointerId); dragging = true; syncRects();
    el.onpointermove = (e) => { p.x = e.clientX - sx; p.y = e.clientY - sy; placeW(el, p); };
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; dragging = false; save(); syncRects(); };
  });
}
VIEWS.widgets = {
  html: () => `<div style="margin-bottom:14px">${seg("wtab", U.wtab, [["list", "Виджеты"], ["todo", "Дела"], ["notes", "Заметки"], ["timer", "Таймер"]])}</div>` + (
    U.wtab === "todo" ? `<div class="card">${todoHtml()}</div>` : U.wtab === "notes" ? notesHtml(380) : U.wtab === "timer" ? `<div class="card">${timerHtml()}</div>`
      : `<p class="mut" style="margin-bottom:12px">${P.desk ? "Виджеты живут поверх рабочего стола. Перетаскивайте их куда удобно." : "Выберите виджеты, которые будут показаны ниже."}</p><div class="wlist">${Object.entries(W).map(([k, [n, i]]) => `<div class="card wcard ${S.st.widgets[k] ? "on" : ""}" data-a="wtoggle" data-v="${k}"><div class="row" style="width:100%;justify-content:space-between"><span class="rnd">${ic(i)}</span>${S.st.widgets[k] ? `<span style="color:var(--ac)">${ic("check")}</span>` : ""}</div><b>${n}</b></div>`).join("")}</div>${P.desk ? "" : '<div id="mwidgets"></div>'}`),
  after() { if (!P.desk) drawWidgets(); }
};
ACT.wtab = (v) => { U.wtab = v; render(); };
ACT.wtoggle = (k) => { const ws = S.st.widgets; if (ws[k]) delete ws[k]; else { const n = Object.keys(ws).length; ws[k] = { x: innerWidth - 270 - Math.floor(n / 3) * 265, y: 90 + (n % 3) * 210 }; if (P.desk) toast(`Виджет «${W[k][0]}» добавлен на экран`); if (k === "sys") call("stats").then((s) => { S.stats = s; updStats(); }); } save(); if (S.open && S.tab === "widgets") render(true); drawWidgets(); };
ACT.wpet = () => { const ks = Object.keys(Chars.P).slice(1); set().wpet = ks[(ks.indexOf(set().wpet || "mandarin") + 1) % ks.length]; save(); drawWidgets("pet"); };
const todosChanged = () => { save(); drawWidgets("todo"); if (S.tab === "widgets" && U.wtab === "todo") render(true); };
ACT.tadd = (v, el) => { if (!v.trim()) return; const inW = !!el.closest(".widget"); S.st.todos.unshift({ id: Date.now(), t: v.trim() }); todosChanged(); const n = $(inW ? '.widget [data-enter="tadd"]' : '#body [data-enter="tadd"]'); n && n.focus(); };
ACT.tdone = (id) => { const t = S.st.todos.find((t) => t.id == id); t.d = !t.d; todosChanged(); };
ACT.tdel = (id) => { S.st.todos = S.st.todos.filter((t) => t.id != id); todosChanged(); };
INP.notes = (v, el) => { S.st.notes = v; save(); $$("[data-notes]").forEach((e) => e !== el && (e.value = v)); };
ACT.tstart = (m) => { if (+m > 0) startTimer(Math.round(+m * 60)); };
ACT.tplus = () => (S.timer += 60000);
ACT.tstop = () => { S.timer = 0; drawPill(); drawWidgets("timer"); refresh("widgets"); };

/* ================= Новости ================= */
VIEWS.news = {
  fill: true,
  async load(force) { const t = U.ntopic; if (U.news[t] && U.news[t].length && !force) return; U.news[t] = null; refresh("news"); try { U.news[t] = await Core.news(t, P.kind !== "web"); } catch { U.news[t] = []; } refresh("news"); },
  html() {
    const l = U.news[U.ntopic];
    return `<div class="row" style="margin-bottom:10px"><div class="chips x grow">${Object.entries(Core.FEEDS).map(([k, [n]]) => `<button class="btn s ${k === U.ntopic ? "on" : ""}" data-a="ntopic" data-v="${k}">${n}</button>`).join("")}</div><button class="ib s f" data-a="nre">${ic("refresh-cw")}</button></div>
    <div class="scroll">${!l ? loading() : !l.length ? empty("newspaper", "Не удалось загрузить новости") : `<button class="btn s" style="margin:0 0 6px 12px" data-a="nsum">${ic("sparkles")}Краткая сводка от ИИ</button>` + l.map((n) => `<button class="news" data-a="url" data-v="${esc(n.link)}"><div class="grow"><b>${esc(n.title)}</b><span class="mut sm">${esc(n.src)}${n.src ? " · " : ""}${ago(n.date)}</span></div>${n.img ? `<img src="${esc(n.img)}" loading="lazy">` : ""}</button>`).join("")}</div>`;
  }
};
ACT.ntopic = (k) => { U.ntopic = k; render(); VIEWS.news.load(); };
ACT.nre = () => VIEWS.news.load(true);
ACT.nsum = () => { U.chatId = null; aiSend("Сделай краткую сводку главных новостей по этим заголовкам (5 пунктов):\n" + U.news[U.ntopic].slice(0, 15).map((n) => "- " + n.title).join("\n"), "Сводка новостей"); };

/* ================= Приложения ================= */
const APPCOL = ["#7c8cff", "#ff5c8a", "#34d36b", "#f5c518", "#38c6ff", "#b57bff", "#ff9f0a", "#2dd4d4"];
VIEWS.apps = {
  fill: true,
  async load() { if (!S.apps.length) S.apps = await call("apps").catch(() => []) || []; refresh("apps"); },
  html() {
    const q = (U.appq || "").toLowerCase();
    const list = (S.apps || []).filter((a) => !q || a.n.toLowerCase().includes(q)).slice(0, 120);
    const m = S.media;
    return `<div class="row" style="margin-bottom:10px"><input class="inp grow" placeholder="Найти приложение" value="${esc(U.appq || "")}" data-in="appq">${m.title ? `<span class="mut sm ell" style="max-width:180px">${esc(srcName(m.app))}</span>${controls(true)}` : ""}</div>
    <div class="apps scroll">${list.map((a, i) => `<button class="app" data-a="launch" data-v="${esc(a.id)}"><i style="--c:${APPCOL[i % APPCOL.length]}">${esc((a.n || "?").slice(0, 1))}</i><span class="ell">${esc(a.n)}</span></button>`).join("") || empty("layout-grid", "Приложения не найдены")}</div>`;
  }
};
INP.appq = (v) => { U.appq = v; refresh("apps"); const el = $("[data-in=appq]"); if (el) { el.focus(); el.setSelectionRange(v.length, v.length); } };
ACT.launch = (id) => { const a = (S.apps || []).find((x) => x.id === id); if (a) { call("launch", a); closePanel(); } };

/* ================= Компьютер ================= */
const ring = (k, n, c) => `<div class="card gauge"><div class="ring" style="--c:${c}"><svg viewBox="0 0 92 92"><circle cx="46" cy="46" r="40" stroke="rgba(128,128,128,.2)"/><circle data-r="${k}" cx="46" cy="46" r="40" stroke-dasharray="251.3" stroke-dashoffset="251.3"/></svg><span data-p="${k}">—</span></div><b>${n}</b><span class="mut sm" data-s="${k}t">&nbsp;</span></div>`;
function updStats() {
  const s = S.stats; if (!s) return;
  const v = { cpu: [s.cpu, `${s.cpu}%`], mem: [(s.memUsed / s.memTotal) * 100, `${s.memUsed.toFixed(1)} из ${s.memTotal.toFixed(0)} ГБ`], disk: s.disk ? [100 - (s.disk.free / s.disk.total) * 100, `Свободно ${Math.round(s.disk.free)} ГБ`] : [0, "—"] };
  for (const k in v) { const [p, t] = v[k]; $$(`[data-s=${k}]`).forEach((e) => (e.style.width = p + "%")); $$(`[data-s=${k}t]`).forEach((e) => (e.textContent = t)); $$(`[data-r=${k}]`).forEach((e) => (e.style.strokeDashoffset = 251.3 * (1 - p / 100))); $$(`[data-p=${k}]`).forEach((e) => (e.textContent = Math.round(p) + "%")); }
}
VIEWS.pc = {
  async load() { S.stats = await call("stats"); U.wins = await call("windows").catch(() => []); refresh("pc"); },
  html() {
    const s = S.stats || {};
    return `<div class="gauges">${ring("cpu", "Процессор", "#38bdf8")}${ring("mem", "Память", "#a78bfa")}${ring("disk", "Диск C:", "#34d399")}</div>
    <div class="mut sm" style="margin:10px 4px 14px">${esc(s.host || "")} · ${esc(s.cpuName || "")} · работает ${Math.floor((s.uptime || 0) / 3600)} ч ${Math.floor(((s.uptime || 0) % 3600) / 60)} мин</div>
    <div class="card"><div class="lbl">Питание</div><div class="chips"><button class="btn" data-a="pw" data-v="lock">${ic("lock")}Заблокировать</button><button class="btn" data-a="pw" data-v="sleep">${ic("moon")}Сон</button><button class="btn" data-a="pw" data-v="reboot">${ic("rotate-ccw")}Перезагрузка</button><button class="btn red" data-a="pw" data-v="shutdown">${ic("power")}Выключить</button>${U.pwPending ? `<button class="btn pri" data-a="pw" data-v="cancel">Отменить</button>` : ""}</div></div>
    <div class="card" style="margin-top:12px"><div class="lbl">Открытые окна</div>${(U.wins || []).map((w, i) => `<div class="item" data-a="wop" data-v="${i}:focus">${ic("app-window")}<span class="grow ell">${esc(w.title)}</span><span class="mut sm">${esc(w.proc)}</span><button class="ib s" data-a="wop" data-v="${i}:min" title="Свернуть">${ic("chevron-down")}</button><button class="ib s" data-a="wop" data-v="${i}:close" title="Закрыть">${ic("x")}</button></div>`).join("") || '<div class="mut">Нет открытых окон</div>'}</div>`;
  },
  after: updStats
};
ACT.pw = async (a) => {
  const q = { sleep: "Перевести компьютер в сон?", reboot: "Перезагрузить компьютер через 15 секунд?", shutdown: "Выключить компьютер через 15 секунд?" }[a];
  if (q && !(await ask(q, "Подтвердить"))) return;
  if (a === "reboot" || a === "shutdown") { U.pwPending = true; render(true); toast("Выполнение через 15 секунд"); setTimeout(() => { U.pwPending = false; refresh("pc"); }, 15000); }
  else if (a === "cancel") { U.pwPending = false; render(true); toast("Отменено"); } else closePanel();
  call("power", a);
};
ACT.wop = async (v) => { const [i, op] = v.split(":"); if (op === "focus") closePanel(); await call("win", { hwnd: U.wins[i].hwnd, op }).catch(() => {}); if (op !== "focus") { await sleep(400); VIEWS.pc.load(); } };

/* ================= Настройки ================= */
const SPAGES = () => [["look", "palette", "Оформление"], ["chars", "paw-print", "Персонажи"], ["hol", "snowflake", "Праздники"], ["voice", "audio-lines", "Ассистент"], ["ai", "sparkles", "Модели ИИ"], ...(P.desk ? [["keys", "keyboard", "Клавиши"]] : []), ["sys", "sliders-horizontal", "Система"]];
VIEWS.settings = {
  fill: true,
  html() {
    const s = set(); let b = "";
    const card = (h) => `<div class="card" style="margin-bottom:12px;padding:4px 16px">${h}</div>`;
    if (U.spage === "look") b = `<div class="themes" style="margin-bottom:14px">${Object.entries(THEMES).map(([k, t]) => `<button class="${s.theme === k ? "on" : ""}" data-a="theme" data-v="${k}"><i style="background:linear-gradient(135deg,${t[2]},${t[3]} 45%,rgb(${t[1]}) 46%)"></i>${t[0]}</button>`).join("")}</div>` + (P.desk ? card(`<div class="set" style="display:block"><b>Плотность стекла</b>${slider("opacity", s.opacity, ic("layers"), 30)}</div>` + srow("Размытие фона", "Живое стекло под открытой панелью", sw("glass")) + srow("Обложка вместо персонажа", "Показывать обложку трека в острове", sw("artFace")) + srow("Положение острова", "У бокового края остров становится вертикальным", `<button class="btn s" data-a="homepos">Вернуть наверх</button>`) + `<div class="set" style="display:block"><b>Размер острова</b><div class="mut sm" style="margin:4px 0 8px">Можно сделать меньше, больше, длиннее, шире или свернуть.</div><div class="chips"><button class="btn s" data-a="island" data-v="smaller">Меньше</button><button class="btn s" data-a="island" data-v="bigger">Больше</button><button class="btn s" data-a="island" data-v="wider">Шире</button><button class="btn s" data-a="island" data-v="narrow">Уже</button><button class="btn s" data-a="island" data-v="taller">Выше</button><button class="btn s" data-a="island" data-v="shorter">Ниже</button><button class="btn s" data-a="island" data-v="mini">${set().islandMin ? "Развернуть" : "Свернуть"}</button></div></div>`) : "");
    if (U.spage === "chars") b = (P.desk ? `<h3 style="margin-bottom:10px">Кто живёт в острове</h3><div class="chars" style="margin-bottom:18px">${Object.entries(Chars.C).map(([k, [n]]) => `<button class="${s.character === k ? "on" : ""}" data-a="char" data-v="${k}">${Chars.char(k) || `<span style="height:46px;display:grid;place-items:center">—</span>`}${n}</button>`).join("")}</div><h3>Питомец на экране</h3><p class="mut sm" style="margin-bottom:10px">Гуляет по панели задач, танцует под музыку и засыпает, когда вас нет.</p>` : `<h3 style="margin-bottom:10px">Питомец для виджета</h3>`) + `<div class="chars">${Object.entries(Chars.P).filter(([k]) => P.desk || k !== "none").map(([k, [n]]) => `<button class="${(P.desk ? s.pet : s.wpet || "mandarin") === k ? "on" : ""}" data-a="pet" data-v="${k}"><span class="petbox" style="display:grid;place-items:center">${Chars.pet(k) || "—"}</span>${n}</button>`).join("")}</div>`;
    if (U.spage === "hol") b = card(`<div class="set" style="display:block"><b>Новогоднее оформление</b><p class="mut sm" style="margin-bottom:10px">Гирлянда, снег и праздничные шапки. «По датам» — с 1 декабря по 14 января.</p>${seg("hol", s.holiday, [["dates", "По датам"], ["always", "Всегда"], ["off", "Выключено"]])}</div><div class="set" style="display:block"><b>Количество снега</b>${slider("snow", s.snow, ic("snowflake"))}</div>`);
    if (U.spage === "voice") b = card(srow("Имя ассистента", "", `<input class="inp" style="width:170px" maxlength="16" value="${esc(s.assistantName)}" data-ch="aname">`) + srow("Озвучивать ответы", "Когда вы обращаетесь голосом", sw("speak")) + srow("Озвучивать и текстовые запросы", "", sw("speakTyped")) + (P.desk ? srow("Голос", "", `<button class="btn s" data-a="voice">${(VOICES.find((v) => v[0] === s.voice) || VOICES[0])[1]}${ic("chevron-down")}</button><button class="ib s f" data-a="vtest">${ic("play")}</button>`) + srow("Отклик на имя", "После ответа микрофон команды выключается. Чтобы снова услышать имя, отклик оставляет ожидание. Выключите его, если микрофон должен быть полностью свободен.", sw("wake")) + srow("Полный доступ к компьютеру", "Мышь, клавиатура, экран, программы и сайты. Остановка: Ctrl+Shift+X", sw("control")) + srow("VoiceStudio", "Отдельная программа для клонирования голоса", `<button class="btn s" data-a="studio">Открыть</button>`) : ""));
    if (U.spage === "ai") b = card(srow("Модель", P.desk ? "Бесплатные облачные модели (OVHcloud, Pollinations) имеют лимит запросов. Когда он исчерпан, отвечает локальная Ollama." : "Бесплатные облачные модели (OVHcloud, Pollinations) имеют лимит запросов.", modelBtn())) + `<div class="card col"><h3>Свой API-ключ</h3><div class="mut sm">Для быстрых ответов без общих лимитов. У OpenRouter, Groq и Gemini есть бесплатный доступ.</div><div class="chips">${Core.PRESETS.map((p, i) => `<button class="btn s" data-a="preset" data-v="${i}">${p[0]}</button>`).join("")}</div><div id="keylink"></div><input class="inp" id="apiUrl" placeholder="Адрес OpenAI-совместимого API" value="${esc(s.apiUrl || "")}"><input class="inp" id="apiModel" placeholder="Модель (можно оставить пустым)" value="${esc(s.apiModel || "")}"><input class="inp" id="apiKey" type="password" placeholder="${S.info.hasKey ? "Ключ сохранён" : "API-ключ"}"><div class="chips">${["gpt-4o", "gpt-4.1", "claude-3.5-sonnet", "gemini-2.0-flash", "llama-3.3-70b"].map((m) => `<button class="btn s" data-a="paidm" data-v="${m}">${m}</button>`).join("")}</div><div class="row"><button class="btn pri" data-a="apisave">Сохранить</button>${s.apiUrl ? `<button class="btn" data-a="apidel">Удалить</button>` : ""}</div><input class="inp" id="videoUrl" placeholder="Адрес видеомодели, если она есть" value="${esc(s.videoUrl || "")}"><button class="btn s" data-a="videosave">Сохранить видеомодель</button></div>`;
    if (U.spage === "keys") b = card([["Быстрый поиск", "Alt + Q"], ["Голосовая команда", "Alt + A"], ["Диктовка в любое поле", "Alt + D"], ["История буфера", "Alt + V"], ["Исправить раскладку выделенного", "Alt + L"], ["Остановить ассистента", "Ctrl + Shift + X"], ["Свернуть панель", "Esc"], ["Голос — правый клик по острову", "ПКМ"], ["Громкость над островом", "Колесо"]].map(([n, k]) => srow(n, "", `<kbd>${k}</kbd>`)).join(""));
    if (U.spage === "sys") b = card(srow("Ваше имя", "Для приветствия на главной", `<input class="inp" style="width:170px" maxlength="20" value="${esc(s.user || "")}" data-ch="user">`) + srow("Подсказки T9", "Автоисправление и подсказки в полях Aether", sw("t9")) + (P.desk ? srow("Сворачивать при клике мимо", "", sw("autoCollapse")) + srow("Запускать вместе с Windows", "", sw("autostart", S.info.autostart)) + srow("Резервная копия", "Настройки, заметки и чаты", `<button class="btn s" data-a="backup">Сохранить</button><button class="btn s" data-a="restore">Загрузить</button>`) : "")) + `<div class="row wrap"><span class="mut grow">Aether OS ${esc(S.info.version)}</span><button class="btn" data-a="url" data-v="https://github.com/niknegrey2604-coder/aether-os">${ic("github") && ""}GitHub</button>${P.desk ? `<button class="btn red" data-a="quit">${ic("log-out")}Выйти</button>` : ""}</div>`;
    return `<div class="sgrid"><div class="side">${SPAGES().map(([k, i, n]) => `<button class="${U.spage === k ? "on" : ""}" data-a="spage" data-v="${k}">${ic(i)}${n}</button>`).join("")}</div><div class="scroll" style="padding-right:6px">${b}</div></div>`;
  }
};
ACT.spage = (k) => { U.spage = k; render(); };
ACT.theme = (k) => { setting("theme", k); render(true); };
ACT.char = (k) => { setting("character", k); render(true); };
ACT.pet = (k) => { if (P.desk) setting("pet", k); else { setting("wpet", k); S.st.widgets.pet = S.st.widgets.pet || {}; toast("Питомец добавлен в виджеты"); } render(true); };
ACT.hol = (k) => { setting("holiday", k); render(true); };
INP.opacity = (v) => { set().opacity = +v; document.documentElement.style.setProperty("--op", v / 100); save(); };
INP.snow = (v) => setting("snow", +v);
INP.aname = (v) => { setting("assistantName", v.trim() || "Альтрон"); drawTabs(); };
INP.user = (v) => setting("user", v.trim());
const swBase = ACT.sw; ACT.sw = (k, el) => { if (k === "autostart") { S.info.autostart = !S.info.autostart; el.classList.toggle("on", S.info.autostart); return call("autostart", S.info.autostart); } swBase(k, el); };
ACT.homepos = () => { homePos(); S.st.pos = null; save(); layout(); toast("Остров возвращён наверх"); };
ACT.island = (v) => {
  const s = set(); s.islandW = s.islandW || 220; s.islandH = s.islandH || 44;
  if (v === "mini") s.islandMin = !s.islandMin;
  if (v === "smaller") { s.islandW = clamp(s.islandW - 20, 160, 520); s.islandH = clamp(s.islandH - 4, 36, 72); s.islandMin = false; }
  if (v === "bigger") { s.islandW = clamp(s.islandW + 20, 160, 520); s.islandH = clamp(s.islandH + 4, 36, 72); s.islandMin = false; }
  if (v === "wider") s.islandW = clamp(s.islandW + 24, 160, 520);
  if (v === "narrow") s.islandW = clamp(s.islandW - 24, 160, 520);
  if (v === "taller") s.islandH = clamp(s.islandH + 4, 36, 72);
  if (v === "shorter") s.islandH = clamp(s.islandH - 4, 36, 72);
  save(); drawPill(); render(true);
};
ACT.paidm = (m) => { const el = $("#apiModel"); if (el) el.value = m; };
ACT.videosave = () => { set().videoUrl = ($("#videoUrl").value || "").trim(); save(); toast(set().videoUrl ? "Видеомодель сохранена" : "Видеомодель не задана"); };
ACT.voice = (_, el) => menu(el, VOICES, set().voice, (v) => { setting("voice", v); render(true); setTimeout(ACT.vtest, 400); });
ACT.vtest = async () => { await speak(`Привет! Я ${set().assistantName}. Чем могу помочь?`, true); amode("idle"); };
ACT.studio = () => { call("studio"); closePanel(); };
ACT.preset = (i) => { const p = Core.PRESETS[i]; $("#apiUrl").value = p[1]; $("#apiModel").value = ""; $("#keylink").innerHTML = `<button class="btn s" data-a="url" data-v="${p[2]}">${ic("external-link")}Получить ключ ${p[0]}</button>`; };
ACT.apisave = async () => { const u = $("#apiUrl").value.trim(), k = $("#apiKey").value.trim(); let m = $("#apiModel").value.trim(); if (!/^https:\/\//.test(u) || (!k && !S.info.hasKey)) return toast("Укажите адрес https:// и ключ"); if (!m) { if (!k) return toast("Укажите модель"); try { m = await Core.pickModel(u, k); } catch { return toast("Ключ не подошёл или сервис недоступен"); } if (!m) return toast("Укажите модель"); } if (k) S.info.hasKey = await call("apikey", k); Object.assign(set(), { apiUrl: u, apiModel: m, model: "custom" }); save(); render(true); toast("Сохранено"); };
ACT.apidel = async () => { S.info.hasKey = await call("apikey", ""); Object.assign(set(), { apiUrl: "", apiModel: "", model: "cloud" }); save(); render(true); };
ACT.backup = async () => { S.picking = true; if (await call("backup")) toast("Копия сохранена"); S.picking = false; };
ACT.restore = async () => { S.picking = true; await call("restore").catch(() => toast("Неверный файл")); S.picking = false; };
ACT.quit = () => call("quit");

/* ================= Быстрый поиск ================= */
ACT.launcher = () => {
  closePanel();
  overlay(`<div class="launch glass">${ic("search")}<input id="lq" placeholder="Приложение, пример 2+2 или вопрос ассистенту"><div class="res" id="lres"></div></div>`, "");
  const q = $("#lq"), res = $("#lres"); let items = [], idx = 0;
  const draw = () => {
    const v = q.value.trim(), l = v.toLowerCase(); items = [];
    const n = Core.calc(v); if (n !== null) items.push(["calculator", "= " + n, "Скопировать", () => { call("copy", String(n)); notify("Результат скопирован"); }]);
    if (v) {
      const k = Core.findApp(v), tr = Core.translit(v), alt = Core.layout(v).toLowerCase();
      const sc = (a) => { const x = a.n.toLowerCase(); if (k && new RegExp("^(" + k.match + ")", "i").test(x)) return 4; if (x.startsWith(l)) return 3; if (x.includes(l)) return 2; if (l.length > 1 && (x.includes(tr) || x.startsWith(alt))) return 1; return 0; };
      S.apps.map((a) => [sc(a), a]).filter((x) => x[0]).sort((a, b) => b[0] - a[0] || a[1].n.length - b[1].n.length).slice(0, 6).forEach(([, a]) => items.push(["app-window", a.n, "Приложение", () => call("launch", a)]));
      const site = Core.domain(v); if (site) items.push(["globe", site.url, "Открыть сайт", () => call("open", site.url)]);
      items.push(["bot", v, "Спросить: " + set().assistantName, () => { openPanel("altron"); command(v); }]);
      items.push(["search", v, "Найти в Google", () => call("open", "https://www.google.com/search?q=" + encodeURIComponent(v))]);
      items.push(["play", v, "Найти на YouTube", () => call("open", "https://www.youtube.com/results?search_query=" + encodeURIComponent(v))]);
    } else TABS().slice(0, 6).forEach(([id, i, n]) => items.push([i, n, "Раздел", () => openPanel(id)]));
    idx = clamp(idx, 0, items.length - 1);
    res.innerHTML = items.map(([i, t, s], j) => `<div class="item ${j === idx ? "cur" : ""}" data-j="${j}">${ic(i)}<b class="grow ell">${esc(t)}</b><span class="mut sm">${esc(s)}</span></div>`).join("");
  };
  const run = (j) => { const f = items[j][3]; closeOver(); f(); };
  q.oninput = () => { idx = 0; draw(); };
  q.onkeydown = (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); idx = (idx + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; draw(); } if (e.key === "Enter") run(idx); };
  res.onclick = (e) => { const it = e.target.closest("[data-j]"); if (it) run(+it.dataset.j); };
  draw(); setTimeout(() => q.focus(), 60);
};
