const SERVICES = [
  { id: "ytm", name: "YouTube Music", color: "#ff0033", home: "https://music.youtube.com", search: "https://music.youtube.com/search?q=" },
  { id: "yt", name: "YouTube", color: "#ff0000", home: "https://www.youtube.com", search: "https://www.youtube.com/results?search_query=" },
  { id: "ya", name: "Яндекс Музыка", color: "#ffcc00", home: "https://music.yandex.ru", search: "https://music.yandex.ru/search?text=" },
  { id: "sp", name: "Spotify", color: "#1db954", home: "https://open.spotify.com", search: "https://open.spotify.com/search/" },
  { id: "vk", name: "VK Музыка", color: "#0077ff", home: "https://vk.com/audio", search: "https://vk.com/audio?q=" },
  { id: "sc", name: "SoundCloud", color: "#ff5500", home: "https://soundcloud.com", search: "https://soundcloud.com/search?q=" },
  { id: "dz", name: "Deezer", color: "#a238ff", home: "https://www.deezer.com", search: "https://www.deezer.com/search/" },
  { id: "am", name: "Apple Music", color: "#fa2d48", home: "https://music.apple.com", search: "https://music.apple.com/search?term=" }
];

const CHARS = ["Без персонажа", "Глазки", "Котик", "Лиса", "Лягушка", "Панда", "Пингвин", "Робот", "Призрак", "Грибок", "Слайм", "Сова", "Зайчик", "Мишка", "Дракончик", "Утёнок", "Пришелец", "Снеговик", "Дед Мороз", "Снегирь", "Пряник", "Олень"];
const PETS = ["Уголёк", "Мандарин", "Пломбир", "Бублик", "Банан", "Топтыжка"];
const WORDS = "привет пока спасибо пожалуйста сегодня завтра музыка погода остров альтрон компьютер телеграм ютуб яндекс настройки буфер время город москва работа учеба игра видео песня артист открыть найди громкость яркость снег праздник студия голос модель".split(" ");
const FIX = {
  превет: "привет", привед: "привет", спосибо: "спасибо", пажалуйста: "пожалуйста", севодня: "сегодня",
  музка: "музыка", пагода: "погода", компютер: "компьютер", тилеграм: "телеграм", настройк: "настройки",
  атрон: "альтрон", алтрон: "альтрон", ютуб: "ютуб", щас: "сейчас", че: "что", чо: "что"
};

const ui = {
  mode: "pill",
  tab: "home",
  settingsPage: "desktop",
  state: null,
  media: { playing: false, title: "", artist: "", app: "", position: 0, duration: 0 },
  weather: null,
  volume: 30,
  query: "",
  service: "ytm",
  eventText: "",
  t9word: "",
  chat: [],
  models: [],
  agentLog: "",
  stats: null
};

const app = document.getElementById("app");

function holidayOn() {
  const mode = ui.state?.settings?.holiday || "dates";
  if (mode === "always") return true;
  if (mode === "off") return false;
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return (m === 12) || (m === 1 && d <= 15);
}

function weatherIcon(code) {
  if (code == null) return "☁";
  if (code === 0) return "☀";
  if (code <= 3) return "⛅";
  if (code <= 67) return "🌧";
  if (code <= 77) return "❄";
  return "☁";
}

function fmtTime(d = new Date()) {
  return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

function suggestions(word) {
  const w = (word || "").toLowerCase();
  if (w.length < 2) return [];
  const out = [];
  if (FIX[w]) out.push(FIX[w]);
  for (const item of WORDS) {
    if (item.startsWith(w) && item !== w) out.push(item);
    if (out.length >= 3) break;
  }
  if (!out.length && w.length > 3) {
    const near = WORDS.find((item) => item[0] === w[0] && Math.abs(item.length - w.length) <= 2);
    if (near) out.push(near);
  }
  return out.slice(0, 3);
}

async function save() {
  ui.state = await window.aether.invoke("state:save", ui.state);
}

function setMode(mode) {
  ui.mode = mode;
  window.aether.invoke("window:mode", mode === "pill" ? "pill" : mode === "music" ? "music" : mode === "settings" ? "settings" : "panel");
  render();
}

function pill() {
  const temp = ui.weather?.current?.temperature_2m;
  const code = ui.weather?.current?.weather_code;
  const badge = ui.state?.clipboard?.length ? `<span class="badge">${Math.min(9, ui.state.clipboard.length)}</span>` : "";
  return `<div class="pill ${holidayOn() ? "holiday" : ""}" id="pill">
    <div class="eyes"><span class="eye"><i></i></span><span class="eye"><i></i></span>${badge}</div>
    <div class="time">${fmtTime()}</div>
    <div class="wx"><span>${weatherIcon(code)}</span><span>${temp == null ? "—" : Math.round(temp) + "°"}</span></div>
    ${ui.eventText ? `<div class="event">${ui.eventText}</div>` : ""}
  </div>`;
}

function musicView() {
  const m = ui.media;
  const title = m.title || "Ничего не играет";
  const artist = m.artist || "Включите музыку в любом плеере";
  const source = m.app || "Windows";
  const dur = m.duration || 0;
  const pos = m.position || 0;
  const pct = dur ? Math.min(100, (pos / dur) * 100) : 0;
  const mm = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return `<div class="music"><div class="music-grid">
    <div class="card">
      <div class="now"><div class="cover">♪</div><div><h2>${escapeHtml(title)}</h2><div class="sub">${escapeHtml(artist)}</div><div class="sub">${escapeHtml(source)}</div></div></div>
      <div class="seek"><div class="muted">${mm(pos)}</div><div class="bar"><span style="width:${pct}%"></span></div></div>
      <div class="controls">
        <button data-media="prev">⏮</button>
        <button class="play" data-media="toggle">${m.playing ? "❚❚" : "▶"}</button>
        <button data-media="next">⏭</button>
      </div>
      <div class="volrow"><span>🔊</span><input id="vol" type="range" min="0" max="100" value="${ui.volume}" /><span class="chipvol">Общая · ${ui.volume}%</span></div>
    </div>
    <div class="card">
      <div class="svc-head"><button data-open="find">Найти музыку</button><button data-open="radio">Радио</button></div>
      <div class="searchrow"><input class="search" id="q" placeholder="Найти песню или артиста" value="${escapeHtml(ui.query)}" /><button class="iconbtn" id="paste">📋</button></div>
      <div class="chips">${SERVICES.map((s) => `<button class="chip" data-svc="${s.id}"><span class="dot" style="background:${s.color}"></span>${s.name}</button>`).join("")}</div>
    </div>
  </div></div>`;
}

function homeView() {
  const tiles = ["Wi-Fi", "Bluetooth", "VPN", "Тёмная тема", "Не беспокоить", "Микрофон", "Питание", "Ожидание"];
  return `<div class="row"><div class="col"><div class="muted">УПРАВЛЕНИЕ</div><div class="tiles">${tiles.map((t) => `<button class="tile" data-tile="${t}">${t}</button>`).join("")}</div>
    <div class="volrow"><span>Громкость</span><input id="vol" type="range" min="0" max="100" value="${ui.volume}" /></div></div>
    <div class="col"><div class="card"><div class="muted">СЕЙЧАС ИГРАЕТ</div><b>${escapeHtml(ui.media.title || "Ничего не играет")}</b><div class="sub">${escapeHtml(ui.media.artist || "Включите музыку в любом плеере")}</div><button data-go="music">Открыть плеер</button></div>
    <div class="card" style="margin-top:8px"><div class="muted">ПОГОДА</div><b>${ui.weather ? Math.round(ui.weather.current.temperature_2m) + "°" : "—"}</b><div class="sub">${ui.state.settings.city}</div></div></div></div>
    <div style="margin-top:12px" class="muted">ИНСТРУМЕНТЫ</div>
    <div class="chips">${["Область","Весь экран","Текст","Запись","Телефон","Пипетка","Субтитры","Чистый текст","Поиск","Таймер","Альтрон","Студия"].map((t) => `<button class="chip" data-tool="${t}">${t}</button>`).join("")}</div>
    <div class="card" style="margin-top:10px"><div class="muted">БУФЕР</div>${(ui.state.clipboard[0]?.text || "Пока пусто")}<button data-go="clip">Все &gt;</button></div>`;
}

function clipView() {
  const items = ui.state.clipboard || [];
  return `<div class="row"><b>Буфер обмена</b><span class="grow"></span><button data-clip="clear">Очистить</button></div>
    <div class="list" style="margin-top:10px">${items.map((item) => `<button class="item" data-copy="${item.id}">${escapeHtml(item.text || "")}<div class="muted">${item.at}</div></button>`).join("") || "<div class='muted'>История пуста. Скопируйте текст — он появится здесь.</div>"}</div>`;
}

function aiView() {
  const models = ui.models.length ? ui.models : ["qwen2.5:7b"];
  return `<div class="row"><b>${escapeHtml(ui.state.settings.assistantName)}</b>
    <button data-ai="toggle">${ui.state.settings.assistantOn ? "Выключить" : "Включить"}</button>
    <select id="model">${models.map((m) => `<option ${m === ui.state.settings.model ? "selected" : ""}>${m}</option>`).join("")}</select>
    <button class="danger" data-ai="stop">Стоп Ctrl+Shift+X</button></div>
    <div class="muted" style="margin:8px 0">Модели: локальные Ollama и команды компьютера. Выключенный ассистент не слушает и не управляет ПК.</div>
    <div class="chat" id="chat">${ui.chat.map((m) => `<div class="bubble"><b>${m.role === "user" ? "Вы" : ui.state.settings.assistantName}</b><br>${escapeHtml(m.text)}</div>`).join("")}</div>
    <div class="searchrow"><input class="search" id="ask" placeholder="Альтрон, найди ролик на YouTube или открой Telegram" /><button class="iconbtn" id="send">➤</button></div>
    <div class="muted">${escapeHtml(ui.agentLog)}</div>`;
}

function studioView() {
  return `<h2>VoiceStudio 0.6.3</h2>
    <p class="muted">Полная студия голоса, клонирования, диктовки и музыки. Aether запускает официальную сборку и не подменяет её урезанной копией.</p>
    <div class="chips"><button class="chip" data-studio="launch">Открыть студию</button><button class="chip" data-studio="download">Скачать установщик Windows</button><button class="chip" data-studio="page">Страница релиза</button></div>
    <p class="muted" id="studioStatus">Проверяю установку…</p>`;
}

function settingsView() {
  const pages = [["desktop","Рабочий стол"],["island","Остров"],["chars","Персонаж и питомец"],["holiday","Праздники"],["voice","Голос"],["system","Система"]];
  let body = "";
  if (ui.settingsPage === "desktop") {
    body = `<h2>Рабочий стол</h2><p class="muted">Обои, панель задач и ярлыки остаются системными, пока вы не выберете действие.</p>
      <div class="card"><b>Фон виджетов</b><div class="muted">Прозрачность острова и панелей</div><input id="snow" type="range" min="0" max="100" value="${ui.state.settings.snow}" /></div>`;
  } else if (ui.settingsPage === "chars") {
    body = `<h2>Кто живёт в пилюле</h2><div class="chars">${CHARS.map((c) => `<button class="char ${ui.state.settings.character === c ? "on" : ""}" data-char="${c}">${c}</button>`).join("")}</div>
      <h3>Питомцы на острове</h3><div class="chips">${PETS.map((p) => `<button class="chip" data-pet="${p}">${p}</button>`).join("")}</div>`;
  } else if (ui.settingsPage === "holiday") {
    body = `<h2>Праздники</h2><div class="chips">${[["dates","По датам"],["always","Всегда"],["off","Нет"]].map(([id, label]) => `<button class="chip" data-holiday="${id}">${label}</button>`).join("")}</div>
      <div class="muted">Снег на острове: ${ui.state.settings.snow}%</div><input id="snow" type="range" min="0" max="100" value="${ui.state.settings.snow}" />`;
  } else if (ui.settingsPage === "voice") {
    body = `<h2>Голос и T9</h2><label><input id="t9" type="checkbox" ${ui.state.settings.t9 ? "checked" : ""}/> Включить T9 и подсказки</label>
      <p class="muted">Пока вы печатаете, внизу появляются варианты исправления. Клик по варианту копирует слово.</p>
      <div class="chips"><button class="chip" data-go="studio">Открыть VoiceStudio</button></div>`;
  } else if (ui.settingsPage === "system") {
    body = `<h2>Система</h2><div class="muted">ЦП ${ui.stats?.cpu ?? "—"}% · память ${ui.stats?.memUsed ?? "—"} / ${ui.stats?.memTotal ?? "—"} ГБ</div>
      <div class="chips"><button class="chip" data-backup="1">Сохранить бэкап</button></div>`;
  } else {
    body = `<h2>Остров</h2><p>Клик по пилюле раскрывает остров. Кнопка сверху сворачивает его обратно.</p>
      <label>Имя ассистента <input class="field" id="aname" value="${escapeHtml(ui.state.settings.assistantName)}" /></label>`;
  }
  return `<div class="settings"><div class="settings-layout"><div class="side"><b>Aether OS</b><div class="muted">Настройки</div>${pages.map(([id, label]) => `<button class="${ui.settingsPage === id ? "on" : ""}" data-page="${id}">${label}</button>`).join("")}</div><div class="body">${body}</div></div></div>`;
}

function panel() {
  const tabs = [["home","⌂"],["music","♪"],["pc","▣"],["clip","⧉"],["ai","◉"],["studio","♩"],["settings","⚙"]];
  let body = homeView();
  if (ui.tab === "music") body = musicView();
  if (ui.tab === "clip") body = clipView();
  if (ui.tab === "ai") body = aiView();
  if (ui.tab === "studio") body = studioView();
  if (ui.tab === "pc") body = `<div class="card"><b>Компьютер</b><div class="muted">ЦП ${ui.stats?.cpu ?? "—"}% · ОЗУ ${ui.stats?.memUsed ?? "—"} / ${ui.stats?.memTotal ?? "—"} ГБ</div>
    <div class="chips"><button class="chip" data-tool="Альтрон">Альтрон</button><button class="chip" data-studio="launch">VoiceStudio</button></div></div>`;
  return `<div class="panel"><div class="topbar">${tabs.map(([id, icon]) => `<button class="tab ${ui.tab === id ? "on" : ""}" data-tab="${id}">${icon}</button>`).join("")}<span class="grow"></span><button class="tab" id="collapse">⌃</button></div><div class="body">${body}</div></div>`;
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function render() {
  if (!ui.state) return;
  if (ui.mode === "pill") app.innerHTML = pill();
  else if (ui.mode === "music") app.innerHTML = musicView();
  else if (ui.mode === "settings") app.innerHTML = settingsView();
  else app.innerHTML = panel();
  const sug = suggestions(ui.t9word);
  if (ui.state.settings.t9 && sug.length) {
    app.insertAdjacentHTML("beforeend", `<div class="suggest">${sug.map((s) => `<button data-sug="${s}">${s}</button>`).join("")}<button data-sug-settings="1">⚙</button></div>`);
  }
  bind();
}

function bind() {
  const pillEl = document.getElementById("pill");
  if (pillEl) pillEl.onclick = () => { ui.tab = "music"; setMode("music"); };
  const collapse = document.getElementById("collapse");
  if (collapse) collapse.onclick = () => setMode("pill");
  document.querySelectorAll("[data-tab]").forEach((btn) => btn.onclick = () => {
    ui.tab = btn.dataset.tab;
    if (ui.tab === "settings") setMode("settings");
    else if (ui.tab === "music") setMode("music");
    else setMode("panel");
  });
  document.querySelectorAll("[data-go]").forEach((btn) => btn.onclick = () => {
    ui.tab = btn.dataset.go;
    setMode(ui.tab === "music" ? "music" : ui.tab === "settings" ? "settings" : "panel");
  });
  document.querySelectorAll("[data-media]").forEach((btn) => btn.onclick = async () => {
    await window.aether.invoke("media:cmd", btn.dataset.media);
    ui.media = await window.aether.invoke("media:status");
    render();
  });
  const vol = document.getElementById("vol");
  if (vol) vol.onchange = async () => {
    ui.volume = Number(vol.value);
    await window.aether.invoke("volume:set", ui.volume);
    render();
  };
  const q = document.getElementById("q");
  if (q) {
    q.oninput = () => { ui.query = q.value; ui.t9word = q.value.split(/\s+/).pop(); render(); const again = document.getElementById("q"); if (again) { again.focus(); again.value = ui.query; } };
    q.onkeydown = (e) => { if (e.key === "Enter") openSearch(); };
  }
  document.querySelectorAll("[data-svc]").forEach((btn) => btn.onclick = () => {
    ui.service = btn.dataset.svc;
    openSearch();
  });
  const paste = document.getElementById("paste");
  if (paste) paste.onclick = async () => {
    const clip = ui.state.clipboard[0];
    if (clip?.text) { ui.query = clip.text; render(); }
  };
  document.querySelectorAll("[data-open]").forEach((btn) => btn.onclick = () => {
    const svc = SERVICES.find((s) => s.id === ui.service) || SERVICES[0];
    window.aether.invoke("open:url", btn.dataset.open === "radio" ? svc.home : svc.home);
  });
  document.querySelectorAll("[data-copy]").forEach((btn) => btn.onclick = async () => {
    const item = ui.state.clipboard.find((x) => String(x.id) === btn.dataset.copy);
    if (item?.text) await window.aether.invoke("clip:copy", item.text);
    flash("Скопировано");
  });
  const clear = document.querySelector("[data-clip=clear]");
  if (clear) clear.onclick = async () => { ui.state.clipboard = await window.aether.invoke("clip:clear"); render(); };
  document.querySelectorAll("[data-page]").forEach((btn) => btn.onclick = () => { ui.settingsPage = btn.dataset.page; render(); });
  document.querySelectorAll("[data-char]").forEach((btn) => btn.onclick = async () => { ui.state.settings.character = btn.dataset.char; await save(); render(); });
  document.querySelectorAll("[data-pet]").forEach((btn) => btn.onclick = async () => { ui.state.settings.pet = btn.dataset.pet; await save(); render(); });
  document.querySelectorAll("[data-holiday]").forEach((btn) => btn.onclick = async () => { ui.state.settings.holiday = btn.dataset.holiday; await save(); render(); });
  const snow = document.getElementById("snow");
  if (snow) snow.onchange = async () => { ui.state.settings.snow = Number(snow.value); await save(); render(); };
  const t9 = document.getElementById("t9");
  if (t9) t9.onchange = async () => { ui.state.settings.t9 = t9.checked; await save(); render(); };
  const aname = document.getElementById("aname");
  if (aname) aname.onchange = async () => { ui.state.settings.assistantName = aname.value.trim() || "Альтрон"; await save(); };
  document.querySelectorAll("[data-studio]").forEach((btn) => btn.onclick = async () => {
    if (btn.dataset.studio === "launch") {
      const res = await window.aether.invoke("studio:launch");
      const el = document.getElementById("studioStatus");
      if (el) el.textContent = res.ok ? "Студия запущена" : "Студия ещё не установлена. Скачайте установщик.";
    } else if (btn.dataset.studio === "download") {
      await window.aether.invoke("studio:download");
    } else {
      window.aether.invoke("open:url", "https://github.com/debpalash/VoiceStudio/releases/tag/v0.6.3");
    }
  });
  document.querySelectorAll("[data-tool]").forEach((btn) => btn.onclick = async () => {
    const tool = btn.dataset.tool;
    if (tool === "Альтрон") { ui.tab = "ai"; setMode("panel"); }
    else if (tool === "Студия") { ui.tab = "studio"; setMode("panel"); }
    else if (tool === "Весь экран") { await window.aether.invoke("screen:shot"); flash("Снимок экрана скопирован в буфер обмена"); }
    else if (tool === "Поиск") { ui.tab = "music"; setMode("music"); }
    else flash(tool);
  });
  const model = document.getElementById("model");
  if (model) model.onchange = async () => { ui.state.settings.model = model.value; await save(); };
  document.querySelectorAll("[data-ai]").forEach((btn) => btn.onclick = async () => {
    if (btn.dataset.ai === "toggle") { ui.state.settings.assistantOn = !ui.state.settings.assistantOn; await save(); render(); }
    if (btn.dataset.ai === "stop") { await window.aether.invoke("agent:stop"); ui.agentLog = "Остановлено"; render(); }
  });
  const send = document.getElementById("send");
  const ask = document.getElementById("ask");
  if (send && ask) {
    send.onclick = () => askAltron(ask.value);
    ask.onkeydown = (e) => { if (e.key === "Enter") askAltron(ask.value); };
  }
  document.querySelectorAll("[data-sug]").forEach((btn) => btn.onclick = async () => {
    await window.aether.invoke("clip:copy", btn.dataset.sug);
    ui.t9word = "";
    flash("T9: " + btn.dataset.sug);
  });
  const backup = document.querySelector("[data-backup]");
  if (backup) backup.onclick = () => window.aether.invoke("dialog:save");
  if (ui.tab === "studio") {
    window.aether.invoke("studio:status").then((st) => {
      const el = document.getElementById("studioStatus");
      if (el) el.textContent = st.installed ? "Установлена: " + st.path : "Не установлена. Нажмите «Скачать установщик Windows».";
    });
  }
}

function openSearch() {
  const svc = SERVICES.find((s) => s.id === ui.service) || SERVICES[0];
  const q = ui.query.trim();
  window.aether.invoke("open:url", q ? svc.search + encodeURIComponent(q) : svc.home);
}

async function askAltron(text) {
  const prompt = (text || "").trim();
  if (!prompt) return;
  if (!ui.state.settings.assistantOn) {
    ui.chat.push({ role: "assistant", text: "Ассистент выключен. Включите его кнопкой, иначе он не отвечает и не управляет компьютером." });
    render();
    return;
  }
  ui.chat.push({ role: "user", text: prompt });
  render();
  const lower = prompt.toLowerCase();
  try {
    if (lower.includes("youtube") || lower.includes("ютуб") || lower.includes("ролик")) {
      const q = prompt.replace(/альтрон|джарвис|найди|мне|ролик|на|youtube|ютуб/gi, " ").trim() || prompt;
      await window.aether.invoke("open:url", "https://www.youtube.com/results?search_query=" + encodeURIComponent(q));
      ui.chat.push({ role: "assistant", text: "Открыл поиск YouTube: " + q });
    } else if (lower.includes("telegram") || lower.includes("телеграм")) {
      const launched = await window.aether.invoke("apps:open", "telegram");
      if (!launched.ok) await window.aether.invoke("open:url", "https://web.telegram.org");
      ui.chat.push({ role: "assistant", text: "Открыл Telegram." });
    } else if (lower.startsWith("открой") || lower.includes("открой ")) {
      const site = prompt.split(/открой/i)[1]?.trim();
      if (site?.includes(".")) await window.aether.invoke("open:url", site.startsWith("http") ? site : "https://" + site);
      else await window.aether.invoke("open:url", "https://www.google.com/search?q=" + encodeURIComponent(site || prompt));
      ui.chat.push({ role: "assistant", text: "Открыл: " + (site || prompt) });
    } else {
      const answer = await window.aether.invoke("ai:chat", {
        model: ui.state.settings.model,
        messages: [
          { role: "system", content: "Ты " + ui.state.settings.assistantName + ". Отвечай кратко по-русски." },
          ...ui.chat.map((m) => ({ role: m.role, content: m.text }))
        ]
      });
      ui.chat.push({ role: "assistant", text: answer || "Модель не ответила. Проверьте, что Ollama запущена." });
    }
  } catch (err) {
    ui.chat.push({ role: "assistant", text: "Не получилось выполнить запрос: " + err.message });
  }
  render();
}

function flash(text) {
  ui.eventText = text;
  if (ui.mode !== "pill") setMode("pill");
  else render();
  setTimeout(() => { ui.eventText = ""; render(); }, 5000);
}

async function boot() {
  ui.state = await window.aether.invoke("state:get");
  ui.volume = await window.aether.invoke("volume:get");
  try { ui.weather = await window.aether.invoke("weather:get"); } catch { ui.weather = null; }
  ui.models = await window.aether.invoke("models:list");
  ui.stats = await window.aether.invoke("sys:stats");
  ui.media = await window.aether.invoke("media:status");
  render();
  setInterval(async () => {
    if (ui.mode === "pill") render();
    ui.media = await window.aether.invoke("media:status");
  }, 4000);
  window.aether.on("clip", (item) => {
    ui.state.clipboard.unshift(item);
    flash(item.type === "image" ? "Снимок экрана скопирован в буфер обмена" : "Скопировано");
  });
  window.aether.on("t9-key", (line) => {
    if (!ui.state.settings.t9) return;
    if (line === "BACK") ui.t9word = ui.t9word.slice(0, -1);
    else if (line === "SPACE" || line === "ENTER") ui.t9word = "";
    else if (line.startsWith("CHAR ")) ui.t9word += line.slice(5);
    if (ui.mode === "pill") render();
  });
  window.aether.on("hotkey", (name) => {
    if (name === "search") { ui.tab = "music"; setMode("music"); }
    if (name === "stop") { ui.agentLog = "Агент остановлен"; }
  });
}

boot();
