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
const TABS = [
  ["home", "⌂", "Главная"], ["music", "♪", "Музыка"], ["weather", "☀", "Погода"], ["clip", "⧉", "Буфер"],
  ["altron", "◉", "Альтрон"], ["pc", "▣", "Компьютер"], ["widgets", "▦", "Виджеты"],
  ["people", "☺", "Сообщество"], ["settings", "⚙", "Настройки"], ["news", "☰", "Новости"], ["ai", "✦", "ИИ"]
];
const CHARS = ["Без персонажа", "Глазки", "Котик", "Лиса", "Лягушка", "Панда", "Пингвин", "Робот", "Призрак", "Грибок", "Слайм", "Сова", "Зайчик", "Мишка", "Дракончик", "Утёнок", "Пришелец", "Снеговик", "Дед Мороз", "Снегирь", "Пряник", "Олень"];
const PETS = ["Уголёк", "Мандарин", "Пломбир", "Бублик", "Банан", "Топтыжка"];
const WORDS = "привет пока спасибо пожалуйста сегодня завтра музыка погода остров альтрон компьютер телеграм ютуб яндекс настройки буфер время город москва работа учеба игра видео песня артист открыть найди громкость яркость снег праздник студия голос модель".split(" ");
const FIX = { превет: "привет", привед: "привет", спосибо: "спасибо", пажалуйста: "пожалуйста", севодня: "сегодня", музка: "музыка", пагода: "погода", компютер: "компьютер", тилеграм: "телеграм", алтрон: "альтрон", щас: "сейчас", че: "что", чо: "что" };

const ui = {
  mode: "pill", tab: "home", settingsPage: "island", state: null,
  media: { playing: false, title: "", artist: "", app: "", position: 0, duration: 0 },
  weather: null, volume: 30, brightness: 70, query: "", service: "ytm", eventText: "",
  t9word: "", chat: [], models: [], agentLog: "", stats: null, lyrics: "", news: [],
  clipQuery: "", clipTab: "history", net: null, timer: 0,
  vertical: false, hover: false, mic: false, listening: false, speaking: false
};
let drag = null;
let lastCursor = null;
let suppressClick = false;
const app = document.getElementById("app");

function holidayOn() {
  const mode = ui.state?.settings?.holiday || "dates";
  if (mode === "always") return true;
  if (mode === "off") return false;
  const now = new Date();
  return now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 15);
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
function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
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
  return out.slice(0, 3);
}
async function save() { ui.state = await window.aether.invoke("state:save", ui.state); }
function collapse() { setMode("pill"); }
function setMode(mode) {
  ui.mode = mode;
  window.aether.invoke("window:mode", mode === "pill" ? "pill" : "panel");
  render();
}

function pill() {
  const temp = ui.weather?.current?.temperature_2m;
  const code = ui.weather?.current?.weather_code;
  const badge = ui.state?.clipboard?.length ? `<span class="badge">${Math.min(9, ui.state.clipboard.length)}</span>` : "";
  const center = ui.eventText || (ui.listening ? "Слушаю" : ui.timer > 0 ? String(ui.timer) : fmtTime());
  return `<div class="pill ${ui.vertical ? "vertical" : ""} ${ui.hover ? "hover" : ""}" id="pill">
    <span class="shine"></span>
    <div class="eyes"><span class="eye"><i></i></span><span class="eye"><i></i></span>${badge}</div>
    <div class="time">${escapeHtml(center)}</div>
    <div class="wx">${ui.mic || ui.listening ? `<span class="micdot" title="Микрофон"></span>` : ""}<span>${weatherIcon(code)}</span><span>${temp == null ? "—" : Math.round(temp) + "°"}</span></div>
    ${ui.eventText ? `<div class="event">${escapeHtml(ui.eventText)}</div>` : ""}
  </div>`;
}

function musicInner() {
  const m = ui.media;
  const title = m.title || "Ничего не играет";
  const artist = m.artist || "Включите музыку в любом плеере";
  const source = (m.app || "Windows").replace(/^.*_crx_/, "Браузер · ");
  const dur = m.duration || 0;
  const pos = m.position || 0;
  const pct = dur ? Math.min(100, (pos / dur) * 100) : 0;
  const mm = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, "0")}`;
  return `<div class="music-grid">
    <div class="card">
      <div class="now"><div class="cover">♪</div><div><h2>${escapeHtml(title)}</h2><div class="sub">${escapeHtml(artist)}</div><div class="sub">${escapeHtml(source)}</div></div></div>
      <div class="seek"><div class="muted">${mm(pos)} / ${mm(dur)}</div><div class="bar"><span style="width:${pct}%"></span></div></div>
      <div class="controls">
        <button data-media="prev">⏮</button>
        <button class="play" data-media="toggle">${m.playing ? "❚❚" : "▶"}</button>
        <button data-media="next">⏭</button>
      </div>
      <div class="volrow"><span>🔊</span><input id="vol" type="range" min="0" max="100" value="${ui.volume}" /><span class="chipvol">Общая · ${ui.volume}%</span></div>
      <div class="lyrics">${ui.lyrics ? escapeHtml(ui.lyrics).slice(0, 700) : "Текст для этой песни не найден"}</div>
    </div>
    <div class="card">
      <div class="svc-head"><button data-open="find">Найти музыку</button><button data-open="radio">Радио</button></div>
      <div class="searchrow"><input class="search" id="q" placeholder="Найти песню или артиста" value="${escapeHtml(ui.query)}" /><button class="iconbtn" id="paste">📋</button></div>
      <div class="chips">${SERVICES.map((s) => `<button class="chip" data-svc="${s.id}"><span class="dot" style="background:${s.color}"></span>${s.name}</button>`).join("")}</div>
    </div>
  </div>`;
}

function homeView() {
  const tiles = [
    ["Wi-Fi", "wifi", "◉", "#0a84ff", ui.net?.wifi || "Кабель"],
    ["Bluetooth", "bluetooth", "ᛒ", "#0a84ff", "Вкл"],
    ["VPN", "vpn", "⌁", "#30d158", "Включён"],
    ["Тёмная тема", "theme", "☀", "#bf5af2", "Вкл"],
    ["Не беспокоить", "dnd", "☾", "#3a3a3c", "Выкл"],
    ["Микрофон", "mic", "🎤", ui.mic ? "#ff9f0a" : "#3a3a3c", ui.mic ? "Включён" : "Выкл"],
    ["Питание", "power", "⏻", "#3a3a3c", "Сон, выкл., тайм…"],
    ["Ожидание", "clock", "▭", "#3a3a3c", "Экран-часы"]
  ];
  const tools = [
    ["Область", "#0a84ff"], ["Весь экран", "#bf5af2"], ["Текст", "#ac8e68"], ["Запись", "#ff453a"],
    ["Телефон", "#30d158"], ["Пипетка", "#ff375f"], ["Субтитры", "#ffd60a"], ["Альтрон", "#ff453a"]
  ];
  const hello = new Date().getHours() < 12 ? "Доброе утро" : new Date().getHours() < 18 ? "Добрый день" : "Добрый вечер";
  const clips = (ui.state.clipboard || []).slice(0, 2);
  return `<div class="hello">${hello}<span>${new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</span></div>
  <div class="home">
    <div class="card">
      <div class="muted">УПРАВЛЕНИЕ</div>
      <div class="tiles">${tiles.map(([label, id, icon, color, status]) => `<button class="tile" data-tile="${id}"><span class="round" style="background:${color}">${icon}</span><b>${label}</b><small>${escapeHtml(status)}</small></button>`).join("")}</div>
      <div class="volrow"><span>🔊</span><input id="vol" type="range" min="0" max="100" value="${ui.volume}" /><span>${ui.volume}%</span></div>
      <div class="volrow"><span>☀</span><input id="bright" type="range" min="10" max="100" value="${ui.brightness}" /><span>${ui.brightness}%</span></div>
    </div>
    <div class="sideStack">
      <div class="card"><div class="muted">СЕЙЧАС ИГРАЕТ</div><b>${escapeHtml(ui.media.title || "Ничего не играет")}</b><div class="sub">${escapeHtml(ui.media.artist || "Включите музыку")}</div><button data-go="music">Открыть</button></div>
      <div class="card"><div class="muted">ПОГОДА</div><b>${ui.weather ? Math.round(ui.weather.current.temperature_2m) + "°" : "—"}</b><div class="sub">${escapeHtml(ui.state.settings.city)}</div></div>
    </div>
  </div>
  <div class="card" style="margin-top:10px"><div class="muted">ИНСТРУМЕНТЫ</div><div class="tools">${tools.map(([name, color]) => `<button class="tool" data-tool="${name}"><span class="round" style="background:${color}">●</span>${name}</button>`).join("")}</div></div>
  <div class="clipbar"><b>БУФЕР</b>${clips.map((item) => `<button class="clipchip" data-copy="${item.id}">${escapeHtml(item.text || "файл")}</button>`).join("") || "<span class='muted'>Пока пусто</span>"}<button data-go="clip">Все ›</button></div>`;
}

function weatherView() {
  const c = ui.weather?.current;
  const d = ui.weather?.daily;
  if (!c) return `<div class="muted">Погода ещё загружается</div>`;
  const days = (d?.time || []).map((day, i) => `<div class="tile">${day.slice(5)}<br>${weatherIcon(d.weather_code[i])} ${Math.round(d.temperature_2m_max[i])}°</div>`).join("");
  return `<h2>${Math.round(c.temperature_2m)}° · ${escapeHtml(ui.weather.city)}</h2>
    <div class="muted">Ощущается как ${Math.round(c.apparent_temperature)}° · ветер ${Math.round(c.wind_speed_10m)} км/ч · влажность ${c.relative_humidity_2m}%</div>
    <div class="tiles" style="margin-top:12px">${days}</div>`;
}

function clipView() {
  const source = ui.clipTab === "shelf" ? (ui.state.shelf || []) : (ui.state.clipboard || []);
  const q = ui.clipQuery.toLowerCase();
  const items = source.filter((item) => !q || String(item.text || "").toLowerCase().includes(q));
  return `<div class="row"><button class="chip" data-clip-tab="history">История</button><button class="chip" data-clip-tab="shelf">Полка</button><button class="chip" data-clip-tab="text">Текст</button>
    <input class="search" id="clipq" placeholder="Поиск" value="${escapeHtml(ui.clipQuery)}" /><button data-clip="clear">Очистить</button></div>
    <div class="list" style="margin-top:10px">${items.map((item) => `<button class="item" data-copy="${item.id}">${escapeHtml(item.text || "")}<div class="muted">${escapeHtml(item.at || "")}</div></button>`).join("") || "<div class='muted'>Пусто</div>"}</div>`;
}

function aiView(kind) {
  const models = ui.models.length ? ui.models : ["qwen2.5:7b"];
  const name = kind === "altron" ? ui.state.settings.assistantName : "ИИ";
  return `<div class="orbwrap"><canvas id="orb" width="92" height="92"></canvas><div><b>${escapeHtml(name)}</b><div class="${ui.listening ? "listening" : "muted"}">${ui.listening ? "Слушаю вас…" : ui.speaking ? "Говорю…" : "Нажмите «Слушать» или скажите команду"}</div></div></div>
    <div class="row"><b>${escapeHtml(name)}</b>
    <button data-ai="toggle">${ui.state.settings.assistantOn ? "Выключить" : "Включить"}</button>
    <button data-ai="listen">Слушать</button>
    <select id="model">${models.map((m) => `<option ${m === ui.state.settings.model ? "selected" : ""}>${escapeHtml(m)}</option>`).join("")}</select>
    <button class="danger" data-ai="stop">Стоп</button>
    <button data-studio="launch">VoiceStudio</button></div>
    <div class="muted" style="margin:8px 0">Голос управляет Альтроном. Команды «курсор в центр», «влево», «кликни» двигают мышь. Стоп: Ctrl+Shift+X.</div>
    <div class="chat">${ui.chat.map((m) => `<div class="bubble"><b>${m.role === "user" ? "Вы" : escapeHtml(name)}</b><br>${escapeHtml(m.text)}</div>`).join("")}</div>
    <div class="searchrow"><input class="search" id="ask" placeholder="Найди ролик на YouTube, открой Telegram или спроси что угодно" /><button class="iconbtn" id="send">➤</button></div>
    <div class="muted">${escapeHtml(ui.agentLog)}</div>`;
}

function newsView() {
  return `<div class="row"><b>Новости</b><button class="chip" id="newsReload">Обновить</button></div>
    <div class="list" style="margin-top:10px">${(ui.news || []).map((item) => `<button class="item" data-link="${escapeHtml(item.link)}">${escapeHtml(item.title)}<div class="muted">${escapeHtml(item.date)}</div></button>`).join("") || "<div class='muted'>Лента ещё не загружена</div>"}</div>`;
}

function pcView() {
  return `<div class="card"><b>Компьютер</b><div class="muted">ЦП ${ui.stats?.cpu ?? "—"}% · ОЗУ ${ui.stats?.memUsed ?? "—"} / ${ui.stats?.memTotal ?? "—"} ГБ</div>
    <div class="chips">
      <button class="chip" data-power="lock">Заблокировать</button>
      <button class="chip" data-power="sleep">Сон</button>
      <button class="chip" data-power="reboot">Перезагрузить</button>
      <button class="chip" data-power="shutdown">Выключить</button>
      <button class="chip" data-power="cancel">Отменить выключение</button>
    </div></div>`;
}

function widgetsView() {
  const names = ["Часы", "Погода", "Музыка", "Нагрузка", "Буфер", "Таймер", "Список дел", "Питомец"];
  return `<div class="muted">Виджеты открываются отдельными карточками поверх рабочего стола.</div><div class="chips">${names.map((n) => `<button class="chip" data-widget="${n}">${n}</button>`).join("")}</div>
    <div class="card" style="margin-top:10px"><b>${fmtTime()}</b><div>${escapeHtml(ui.weather ? Math.round(ui.weather.current.temperature_2m) + "° " + ui.state.settings.city : "")}</div></div>`;
}

function peopleView() {
  return `<h2>Сообщество</h2><p class="muted">Локальный профиль хранится на этом компьютере.</p>
    <input class="field" id="login" maxlength="16" placeholder="логин латиницей" value="${escapeHtml(ui.state.settings.login || "")}" />
    <div class="card" style="margin-top:10px">Это вы · ${escapeHtml(ui.state.settings.login || "без имени")}</div>`;
}

function settingsView() {
  const pages = [["island","Остров"],["chars","Персонаж и питомец"],["holiday","Праздники"],["voice","Голос"],["desktop","Рабочий стол"],["system","Система"]];
  let body = "";
  if (ui.settingsPage === "chars") {
    body = `<h2>Кто живёт в пилюле</h2><div class="chars">${CHARS.map((c) => `<button class="char ${ui.state.settings.character === c ? "on" : ""}" data-char="${c}">${c}</button>`).join("")}</div>
      <h3>Питомцы</h3><div class="chips">${PETS.map((p) => `<button class="chip" data-pet="${p}">${p}</button>`).join("")}</div>`;
  } else if (ui.settingsPage === "holiday") {
    body = `<h2>Праздники</h2><div class="chips">${[["dates","По датам"],["always","Всегда"],["off","Нет"]].map(([id, label]) => `<button class="chip" data-holiday="${id}">${label}</button>`).join("")}</div>`;
  } else if (ui.settingsPage === "voice") {
    body = `<h2>Голос и T9</h2><label><input id="t9" type="checkbox" ${ui.state.settings.t9 ? "checked" : ""}/> Включить T9</label>
      <div class="chips"><button class="chip" data-studio="launch">Открыть VoiceStudio</button><button class="chip" data-studio="download">Скачать VoiceStudio</button></div>`;
  } else if (ui.settingsPage === "system") {
    body = `<h2>Система</h2><div class="chips"><button class="chip" data-backup="1">Сохранить бэкап</button><button class="chip" id="quitApp">Выйти из Aether</button></div>`;
  } else if (ui.settingsPage === "desktop") {
    body = `<h2>Рабочий стол</h2><p class="muted">Скриншоты сохраняются в Изображения → Aether и копируются в буфер.</p>`;
  } else {
    body = `<h2>Остров</h2><p>Клик по острову раскрывает его. Свернуть: кнопка «Свернуть», клавиша Esc или клик мимо окна.</p>
      <label>Имя ассистента <input class="field" id="aname" value="${escapeHtml(ui.state.settings.assistantName)}" /></label>`;
  }
  return `<div class="settings-layout"><div class="side">${pages.map(([id, label]) => `<button class="${ui.settingsPage === id ? "on" : ""}" data-page="${id}">${label}</button>`).join("")}</div><div>${body}</div></div>`;
}

function panel() {
  let body = homeView();
  if (ui.tab === "music") body = musicInner();
  if (ui.tab === "weather") body = weatherView();
  if (ui.tab === "clip") body = clipView();
  if (ui.tab === "ai") body = aiView("ai");
  if (ui.tab === "altron") body = aiView("altron");
  if (ui.tab === "news") body = newsView();
  if (ui.tab === "pc") body = pcView();
  if (ui.tab === "widgets") body = widgetsView();
  if (ui.tab === "people") body = peopleView();
  if (ui.tab === "settings") body = settingsView();
  return `<div class="panel">
    <div class="topbar">
      <button class="close" id="collapse">Свернуть</button>
      <button class="pill mini" id="pill">${fmtTime()}</button>
      <div class="tabs">${TABS.map(([id, icon, label]) => `<button class="tab ${ui.tab === id ? "on" : ""}" data-tab="${id}" title="${label}">${icon}</button>`).join("")}</div>
      <div class="tabname">${(TABS.find((t) => t[0] === ui.tab) || TABS[0])[2]}</div>
    </div>
    <div class="body">${body}</div>
  </div>`;
}

function render() {
  if (!ui.state) return;
  app.innerHTML = ui.mode === "pill" ? pill() : panel();
  const sug = suggestions(ui.t9word);
  if (ui.state.settings.t9 && sug.length) {
    app.insertAdjacentHTML("beforeend", `<div class="suggest">${sug.map((s) => `<button data-sug="${s}">${s}</button>`).join("")}</div>`);
  }
  bind();
  aimEyes(lastCursor);
  drawOrb();
}

function bind() {
  const pillEl = document.getElementById("pill");
  if (pillEl) {
    pillEl.onmouseenter = () => {
      ui.hover = true;
      if (ui.mode === "pill") window.aether.invoke("window:hover", true);
      pillEl.classList.add("hover");
    };
    pillEl.onmouseleave = () => {
      ui.hover = false;
      if (ui.mode === "pill" && !drag) window.aether.invoke("window:hover", false);
      pillEl.classList.remove("hover");
    };
    pillEl.onmousemove = (e) => {
      const shine = pillEl.querySelector(".shine");
      if (!shine) return;
      const r = pillEl.getBoundingClientRect();
      shine.style.setProperty("--sx", `${e.clientX - r.left}px`);
      shine.style.setProperty("--sy", `${e.clientY - r.top}px`);
    };
    pillEl.onmousedown = (e) => {
      if (ui.mode !== "pill") return;
      drag = { x: e.screenX, y: e.screenY, moved: false };
      window.aether.send("window:drag-start");
    };
    pillEl.onclick = () => {
      if (suppressClick) { suppressClick = false; return; }
      if (ui.mode === "pill") { ui.tab = "home"; setMode("panel"); }
      else collapse();
    };
  }
  const collapseBtn = document.getElementById("collapse");
  if (collapseBtn) collapseBtn.onclick = collapse;
  document.querySelectorAll("[data-tab]").forEach((btn) => btn.onclick = async () => {
    ui.tab = btn.dataset.tab;
    if (ui.tab === "news" && !ui.news.length) ui.news = await window.aether.invoke("news:get");
    if (ui.tab === "music") await loadLyrics();
    render();
  });
  document.querySelectorAll("[data-go]").forEach((btn) => btn.onclick = () => { ui.tab = btn.dataset.go; render(); });
  document.querySelectorAll("[data-media]").forEach((btn) => btn.onclick = async () => {
    await window.aether.invoke("media:cmd", btn.dataset.media);
    ui.media = await window.aether.invoke("media:status");
    render();
  });
  const vol = document.getElementById("vol");
  if (vol) vol.onchange = async () => { ui.volume = Number(vol.value); await window.aether.invoke("volume:set", ui.volume); render(); };
  const bright = document.getElementById("bright");
  if (bright) bright.onchange = async () => { ui.brightness = Number(bright.value); await window.aether.invoke("brightness:set", ui.brightness); };
  const q = document.getElementById("q");
  if (q) {
    q.oninput = () => { ui.query = q.value; };
    q.onkeydown = (e) => { if (e.key === "Enter") openSearch(); };
  }
  document.querySelectorAll("[data-svc]").forEach((btn) => btn.onclick = () => { ui.service = btn.dataset.svc; openSearch(); });
  document.querySelectorAll("[data-open]").forEach((btn) => btn.onclick = () => {
    const svc = SERVICES.find((s) => s.id === ui.service) || SERVICES[0];
    window.aether.invoke("open:url", svc.home);
  });
  document.querySelectorAll("[data-copy]").forEach((btn) => btn.onclick = async () => {
    const item = (ui.state.clipboard || []).concat(ui.state.shelf || []).find((x) => String(x.id) === btn.dataset.copy);
    if (item?.text) await window.aether.invoke("clip:copy", item.text);
  });
  document.querySelectorAll("[data-clip-tab]").forEach((btn) => btn.onclick = () => { ui.clipTab = btn.dataset.clipTab; render(); });
  const clipq = document.getElementById("clipq");
  if (clipq) clipq.oninput = () => { ui.clipQuery = clipq.value; render(); const again = document.getElementById("clipq"); if (again) { again.focus(); again.value = ui.clipQuery; } };
  const clear = document.querySelector("[data-clip=clear]");
  if (clear) clear.onclick = async () => { ui.state.clipboard = await window.aether.invoke("clip:clear"); render(); };
  document.querySelectorAll("[data-tile]").forEach((btn) => btn.onclick = () => {
    const id = btn.dataset.tile;
    if (id === "power") { ui.tab = "pc"; render(); }
    else if (id === "clock") collapse();
    else window.aether.invoke("settings:open", id === "theme" || id === "dnd" || id === "mic" ? "sound" : id);
  });
  document.querySelectorAll("[data-tool]").forEach((btn) => btn.onclick = async () => {
    const tool = btn.dataset.tool;
    if (tool === "Альтрон") { ui.tab = "altron"; render(); }
    else if (tool === "Студия") await window.aether.invoke("studio:launch");
    else if (tool === "Весь экран" || tool === "Область") {
      const shot = await window.aether.invoke("shot:save");
      flash(shot.ok ? "Снимок экрана скопирован в буфер обмена" : "Снимок не получился");
    } else if (tool === "Чистый текст") await window.aether.invoke("clip:plain");
    else if (tool === "Поиск") { ui.tab = "music"; render(); }
    else if (tool === "Таймер") { ui.timer = 25 * 60; flash("Таймер 25:00"); }
    else if (tool === "Текст") flash("Выделите текст на экране и скопируйте его");
    else window.aether.invoke("open:url", "https://www.google.com");
  });
  document.querySelectorAll("[data-page]").forEach((btn) => btn.onclick = () => { ui.settingsPage = btn.dataset.page; render(); });
  document.querySelectorAll("[data-char]").forEach((btn) => btn.onclick = async () => { ui.state.settings.character = btn.dataset.char; await save(); render(); });
  document.querySelectorAll("[data-pet]").forEach((btn) => btn.onclick = async () => { ui.state.settings.pet = btn.dataset.pet; await save(); render(); });
  document.querySelectorAll("[data-holiday]").forEach((btn) => btn.onclick = async () => { ui.state.settings.holiday = btn.dataset.holiday; await save(); render(); });
  const t9 = document.getElementById("t9");
  if (t9) t9.onchange = async () => { ui.state.settings.t9 = t9.checked; await save(); };
  const aname = document.getElementById("aname");
  if (aname) aname.onchange = async () => { ui.state.settings.assistantName = aname.value.trim() || "Альтрон"; await save(); };
  const login = document.getElementById("login");
  if (login) login.onchange = async () => { ui.state.settings.login = login.value.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 16); await save(); render(); };
  document.querySelectorAll("[data-studio]").forEach((btn) => btn.onclick = async () => {
    if (btn.dataset.studio === "download") await window.aether.invoke("studio:download");
    else await window.aether.invoke("studio:launch");
  });
  document.querySelectorAll("[data-ai]").forEach((btn) => btn.onclick = async () => {
    if (btn.dataset.ai === "toggle") { ui.state.settings.assistantOn = !ui.state.settings.assistantOn; await save(); render(); }
    if (btn.dataset.ai === "stop") { await window.aether.invoke("agent:stop"); ui.agentLog = "Остановлено"; render(); }
    if (btn.dataset.ai === "listen") listenAltron();
  });
  const model = document.getElementById("model");
  if (model) model.onchange = async () => { ui.state.settings.model = model.value; await save(); };
  const send = document.getElementById("send");
  const ask = document.getElementById("ask");
  if (send && ask) {
    send.onclick = () => askAltron(ask.value);
    ask.onkeydown = (e) => { if (e.key === "Enter") askAltron(ask.value); };
  }
  document.querySelectorAll("[data-link]").forEach((btn) => btn.onclick = () => window.aether.invoke("open:url", btn.dataset.link));
  const newsReload = document.getElementById("newsReload");
  if (newsReload) newsReload.onclick = async () => { ui.news = await window.aether.invoke("news:get"); render(); };
  document.querySelectorAll("[data-power]").forEach((btn) => btn.onclick = () => window.aether.invoke("power:action", btn.dataset.power));
  document.querySelectorAll("[data-widget]").forEach((btn) => btn.onclick = () => flash(btn.dataset.widget));
  document.querySelectorAll("[data-sug]").forEach((btn) => btn.onclick = async () => { await window.aether.invoke("clip:copy", btn.dataset.sug); ui.t9word = ""; render(); });
  const backup = document.querySelector("[data-backup]");
  if (backup) backup.onclick = () => window.aether.invoke("dialog:save");
  const quitApp = document.getElementById("quitApp");
  if (quitApp) quitApp.onclick = () => window.aether.invoke("app:quit");
}

function openSearch() {
  const svc = SERVICES.find((s) => s.id === ui.service) || SERVICES[0];
  const q = ui.query.trim();
  window.aether.invoke("open:url", q ? svc.search + encodeURIComponent(q) : svc.home);
}

async function loadLyrics() {
  if (!ui.media.title) { ui.lyrics = ""; return; }
  const res = await window.aether.invoke("lyrics:get", { title: ui.media.title, artist: ui.media.artist });
  ui.lyrics = res.found ? res.text : "";
}

async function askAltron(text) {
  const prompt = (text || "").trim();
  if (!prompt) return;
  if (!ui.state.settings.assistantOn) {
    ui.chat.push({ role: "assistant", text: "Ассистент выключен. Включите его кнопкой." });
    render();
    return;
  }
  ui.chat.push({ role: "user", text: prompt });
  render();
  const lower = prompt.toLowerCase();
  try {
    if (lower.includes("курсор") || lower.includes("мыш") || lower.includes("клик")) {
      let action = "center";
      if (lower.includes("влево") || lower.includes("лево")) action = "left";
      else if (lower.includes("вправо") || lower.includes("право")) action = "right";
      else if (lower.includes("вверх")) action = "up";
      else if (lower.includes("вниз")) action = "down";
      else if (lower.includes("клик")) action = "click";
      else if (lower.includes("круг") || lower.includes("покажи")) action = "circle";
      await window.aether.invoke("mouse:demo", action);
      ui.chat.push({ role: "assistant", text: "Сдвинул курсор." });
    } else if (lower.includes("youtube") || lower.includes("ютуб") || lower.includes("ролик")) {
      const q = prompt.replace(/альтрон|джарвис|найди|мне|ролик|на|youtube|ютуб/gi, " ").trim() || prompt;
      await window.aether.invoke("open:url", "https://www.youtube.com/results?search_query=" + encodeURIComponent(q));
      ui.chat.push({ role: "assistant", text: "Открыл поиск YouTube: " + q });
    } else if (lower.includes("telegram") || lower.includes("телеграм")) {
      const launched = await window.aether.invoke("apps:open", "telegram");
      if (!launched.ok) await window.aether.invoke("open:url", "https://web.telegram.org");
      ui.chat.push({ role: "assistant", text: "Открыл Telegram." });
    } else {
      const answer = await window.aether.invoke("ai:chat", {
        model: ui.state.settings.model,
        messages: [{ role: "system", content: "Ты " + ui.state.settings.assistantName + ". Отвечай кратко по-русски." }, ...ui.chat.map((m) => ({ role: m.role, content: m.text }))]
      });
      ui.chat.push({ role: "assistant", text: answer || "Модель не ответила." });
    }
  } catch (err) {
    ui.chat.push({ role: "assistant", text: "Не получилось: " + err.message });
  }
  const last = ui.chat[ui.chat.length - 1];
  render();
  if (last?.role === "assistant") speak(last.text);
}

async function speak(text) {
  ui.speaking = true;
  try {
    const res = await window.aether.invoke("voice:speak", text);
    if (res.audio) {
      const audio = new Audio(res.audio);
      await audio.play();
      await new Promise((resolve) => { audio.onended = resolve; });
    }
  } catch {}
  ui.speaking = false;
}

async function listenAltron() {
  if (!ui.state.settings.assistantOn) {
    ui.state.settings.assistantOn = true;
    await save();
  }
  ui.listening = true;
  ui.tab = "altron";
  setMode("panel");
  const res = await window.aether.invoke("voice:listen");
  ui.listening = false;
  render();
  if (res.text) await askAltron(res.text);
  else {
    ui.chat.push({ role: "assistant", text: res.error || "Я не расслышал. Нажмите «Слушать» ещё раз." });
    render();
  }
}

function aimEyes(cursor) {
  if (!cursor) return;
  document.querySelectorAll(".eye").forEach((eye) => {
    const pupil = eye.querySelector("i");
    if (!pupil) return;
    const r = eye.getBoundingClientRect();
    const dx = cursor.x - (cursor.bx + r.left + r.width / 2);
    const dy = cursor.y - (cursor.by + r.top + r.height / 2);
    const dist = Math.min(4.5, Math.hypot(dx, dy) / 36);
    const ang = Math.atan2(dy, dx);
    pupil.style.transform = `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px)`;
  });
}

function drawOrb() {
  const canvas = document.getElementById("orb");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let t = 0;
  const tick = () => {
    if (!document.getElementById("orb")) return;
    t += ui.listening || ui.speaking ? 0.18 : 0.05;
    ctx.clearRect(0, 0, 92, 92);
    const g = ctx.createRadialGradient(46, 40, 6, 46, 46, 40);
    g.addColorStop(0, "#ffd0d0");
    g.addColorStop(0.45, "#ff3b30");
    g.addColorStop(1, "rgba(80,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(46, 46, 28 + Math.sin(t) * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,120,120,.8)";
    ctx.beginPath();
    ctx.arc(46, 46, 36 + Math.sin(t * 1.4) * 3, 0, Math.PI * 2);
    ctx.stroke();
    requestAnimationFrame(tick);
  };
  tick();
}

function flash(text) {
  ui.eventText = text;
  collapse();
  setTimeout(() => { ui.eventText = ""; if (ui.mode === "pill") render(); }, 5000);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && ui.mode !== "pill") collapse();
});

async function boot() {
  ui.state = await window.aether.invoke("state:get");
  if (!ui.state.shelf) ui.state.shelf = [];
  ui.volume = await window.aether.invoke("volume:get");
  try { ui.weather = await window.aether.invoke("weather:get"); } catch { ui.weather = null; }
  try { ui.net = await window.aether.invoke("net:status"); } catch { ui.net = null; }
  ui.models = await window.aether.invoke("models:list");
  ui.stats = await window.aether.invoke("sys:stats");
  ui.media = await window.aether.invoke("media:status");
  render();
  setInterval(async () => {
    ui.media = await window.aether.invoke("media:status");
    if (ui.timer > 0) ui.timer -= 1;
    if (ui.mode === "pill" && !drag) render();
  }, 1000);
  window.aether.on("clip", (item) => { ui.state.clipboard.unshift(item); flash("Скопировано в буфер обмена"); });
  window.aether.on("cursor", (cursor) => { lastCursor = cursor; aimEyes(cursor); });
  setInterval(async () => {
    try {
      const mic = await window.aether.invoke("mic:status");
      if (mic.active !== ui.mic) {
        ui.mic = mic.active;
        if (ui.mode === "pill") render();
      }
    } catch {}
  }, 2000);
  window.addEventListener("mousemove", (e) => {
    if (!drag || ui.mode !== "pill") return;
    const dx = e.screenX - drag.x;
    const dy = e.screenY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    if (!drag.moved) return;
    drag.x = e.screenX;
    drag.y = e.screenY;
  });
  window.addEventListener("mouseup", async () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    if (!moved) {
      /* click path still ends the drag follow */
    }
    suppressClick = moved;
    if (!moved) {
      await window.aether.invoke("window:drag-end");
      return;
    }
    const res = await window.aether.invoke("window:drag-end");
    ui.vertical = Boolean(res.vertical);
    render();
  });
  window.aether.on("t9-key", (line) => {
    if (!ui.state.settings.t9) return;
    if (line === "BACK") ui.t9word = ui.t9word.slice(0, -1);
    else if (line === "SPACE" || line === "ENTER") ui.t9word = "";
    else if (line.startsWith("CHAR ")) ui.t9word += line.slice(5);
    if (ui.mode === "pill") render();
  });
  window.aether.on("hotkey", (name) => {
    if (name === "search") { ui.tab = "music"; setMode("panel"); }
    if (name === "listen") listenAltron();
    if (name === "stop") ui.agentLog = "Агент остановлен";
    if (name === "collapse" && ui.mode !== "pill") collapse();
  });
}
boot();
