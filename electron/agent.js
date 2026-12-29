const C = require("../renderer/core.js");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PLAN = `Ты — {NAME}, голосовой ассистент, который управляет компьютером Windows. Сейчас {NOW}.
Текст пользователя мог прийти из распознавания речи с ошибками: угадывай смысл (например "г рог точка ком" = grok.com, "ссор мыши" = курсор мыши).
Сайты открывай по настоящему адресу на латинице: grok.com = https://grok.com, это англоязычный сайт Grok. Не подменяй известный сайт другим и не выдумывай русский адрес.
Известные программы узнавай и по русскому, и по английскому названию: Photoshop, Telegram, Cursor, Premiere, Blender.
Ответь ТОЛЬКО одним JSON-объектом: {"say":"короткий ответ по-русски","steps":[...]}.
Если это обычный вопрос или разговор — steps пустой, а в say полный, но краткий ответ (1–3 предложения, без markdown).
Если нужно действие — перечисли шаги по порядку, а в say коротко опиши, что делаешь. Никогда не утверждай, что действие выполнено, без соответствующего шага.
Доступные шаги:
{"do":"app","name":"название программы","via":true} — открыть программу (via:true если просят сделать это мышкой)
{"do":"url","url":"https://..."} — открыть сайт
{"do":"search","q":"запрос"} — поиск в интернете
{"do":"youtube","q":"запрос","play":true} — найти или включить видео/музыку
{"do":"click","target":"текст или описание элемента на экране","kind":"left|right|double"}
{"do":"move","target":"элемент"} или {"do":"move","at":"center|left|right|up|down|top-left|top-right|bottom-left|bottom-right"} или {"do":"move","dir":"left|right|up|down","px":200}
{"do":"circle"} {"do":"scroll","dir":"up|down"}
{"do":"type","text":"текст"} — напечатать в активном поле
{"do":"keys","k":"ctrl+l"} — клавиши: enter, esc, tab, space, backspace, delete, up, down, left, right, f1-f12, win, ctrl, alt, shift
{"do":"window","op":"focus|min|max|close|left|right","name":"часть заголовка или программы (необязательно)"}
{"do":"media","c":"play|pause|next|prev"} {"do":"volume","v":50} {"do":"volume","d":-10} {"do":"brightness","v":60}
{"do":"screenshot"} {"do":"timer","sec":300} {"do":"weather"} {"do":"time"} {"do":"look","q":"вопрос об экране"}
{"do":"screenTranslate","to":"en"} — перевести весь экран на месте {"do":"image","q":"описание"} {"do":"video","q":"описание"}
{"do":"todo","text":"задача"} {"do":"wait","ms":1500}
{"do":"power","a":"lock|sleep|reboot|shutdown"} — только по прямой просьбе.
После открытия программы или сайта добавляй wait 2000 перед следующими действиями. Для ввода адреса в браузере используй шаг url.`;

const SYN = [["поиск", "search", "найти", "найти в"], ["настройки", "settings", "параметры"], ["закрыть", "close"], ["свернуть", "minimize"], ["развернуть", "maximize"], ["отправить", "send", "submit"], ["войти", "sign in", "log in", "login", "вход"], ["сохранить", "save"], ["отмена", "cancel"], ["назад", "back"], ["вперед", "forward"], ["далее", "next", "следующий"], ["скачать", "download", "загрузить"], ["пуск", "start"], ["новая вкладка", "new tab"], ["адресная строка", "address and search bar", "адрес"], ["подписаться", "subscribe"], ["играть", "play", "воспроизвести", "воспроизведение"], ["пауза", "pause"], ["меню", "menu"], ["главная", "home"], ["добавить", "add"], ["удалить", "delete", "remove"], ["открыть", "open"], ["создать", "create", "new"], ["файл", "file"], ["правка", "edit"], ["корзина", "recycle bin", "cart"], ["избранное", "saved messages", "favorites"], ["сообщение", "message", "write a message", "написать сообщение"]];

function grams(s) { const g = new Map(); const t = " " + s + " "; for (let i = 0; i < t.length - 1; i++) { const k = t.substr(i, 2); g.set(k, (g.get(k) || 0) + 1); } return g; }
function dice(a, b) { if (!a || !b) return 0; const A = grams(a), B = grams(b); let n = 0; for (const [k, v] of A) n += Math.min(v, B.get(k) || 0); return (2 * n) / (a.length + b.length + 2); }
const stem = (w) => (w.length > 5 ? w.slice(0, Math.max(4, w.length - 2)) : w);
function score(q, name) {
  const n = C.norm(name).replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  if (!n || !q) return 0;
  if (n === q) return 1;
  if (n.startsWith(q)) return 0.9 - Math.min(0.15, (n.length - q.length) / 200);
  if ((" " + n + " ").includes(" " + q + " ")) return 0.8 - Math.min(0.2, (n.length - q.length) / 200);
  const ws = q.split(" ").filter((w) => w.length > 1);
  const hit = ws.filter((w) => n.includes(stem(w))).length;
  const part = ws.length ? (hit / ws.length) * 0.78 - Math.min(0.15, n.length / 400) : 0;
  return Math.max(part, dice(q, n) * 0.9, dice(C.translit(q), C.translit(n)) * 0.85);
}
function variants(q) {
  q = C.norm(q).replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  const v = [q];
  for (const g of SYN) if (g.some((x) => x === q || stem(x) === stem(q))) v.push(...g);
  const a = C.findApp(q); if (a) v.push(a.name.toLowerCase());
  return [...new Set(v)];
}
function rank(q, items) {
  const v = variants(q);
  return items.map((it) => {
    let s = Math.max(...v.map((x, i) => score(x, it.n) - (i ? 0.05 : 0)));
    if (it.t === "Text" || it.t === "Ocr") s -= 0.08;
    return { ...it, s };
  }).sort((a, b) => b.s - a.s);
}

module.exports = function createAgent(ctx) {
  const { sys, ui } = ctx;
  let ctl = null;

  const check = () => { if (!ctl || ctl.signal.aborted) throw Object.assign(new Error("stop"), { stopped: true }); };
  const wait = async (ms) => { const end = Date.now() + ms; while (Date.now() < end) { check(); await sleep(Math.min(100, end - Date.now())); } check(); };
  const ask = async (messages, json = true, cfg) => {
    check();
    const r = await ctx.chat(cfg || ctx.cfg(), messages, { json, signal: ctl.signal });
    check(); return r;
  };
  const log = (text) => ui("step", text);

  async function screenItems() {
    await ui("away", true);
    await sleep(120);
    let r = await sys.call("elements", {}, 12000).catch(() => ({ items: [], title: "" }));
    if (r.items.filter((i) => i.y < 2000).length < 40 || /telegram|discord|steam|javaw|minecraft|unity/i.test(r.proc || "")) {
      const o = await ctx.ocr().catch(() => []);
      r.items = r.items.concat(o);
    }
    return r;
  }
  async function findTarget(q) {
    const r = await screenItems();
    let ranked = rank(q, r.items);
    const ord = C.norm(q).match(/^(перв|втор|трет)\S* (видео|ролик|результат|ссылк)/);
    if (ord) {
      const idx = { перв: 0, втор: 1, трет: 2 }[ord[1]];
      const links = r.items.filter((i) => i.t === "Hyperlink" && i.n.length > 20 && i.y > 150 && i.h > 20).sort((a, b) => a.y - b.y || a.x - b.x);
      if (links[idx]) return links[idx];
    }
    if (ranked[0] && ranked[0].s >= 0.72) return ranked[0];
    if (!r.items.some((i) => i.t === "Ocr")) { r.items = r.items.concat(await ctx.ocr().catch(() => [])); ranked = rank(q, r.items); if (ranked[0] && ranked[0].s >= 0.72) return ranked[0]; }
    const list = ranked.filter((i) => i.t !== "Text" || i.s > 0.3).slice(0, 160);
    if (!list.length) return null;
    const cfg = await ctx.screenCfg();
    const ans = C.parseJson(await ask([
      { role: "system", content: 'Выбери элемент интерфейса, который лучше всего соответствует запросу пользователя (учитывай перевод, синонимы и ошибки распознавания). Ответь JSON {"i":номер} или {"i":-1}, если подходящего нет.' },
      { role: "user", content: `Окно: ${r.title}\nЗапрос: ${q}\n` + list.map((it, i) => `${i}: [${it.t}] ${it.n} (${it.x},${it.y})`).join("\n") }
    ], true, cfg));
    return ans && list[ans.i] ? list[ans.i] : null;
  }
  async function point(s) {
    const sc = await sys.call("screen");
    if (s.at) {
      const m = 60, P = { center: [.5, .5], left: [.1, .5], right: [.9, .5], up: [.5, .12], down: [.5, .88], "top-left": [0, 0], "top-right": [1, 0], "bottom-left": [0, 1], "bottom-right": [1, 1] };
      const p = P[s.at] || P.center;
      return { x: Math.min(sc.w - m, Math.max(m, sc.w * p[0])), y: Math.min(sc.h - m * 2, Math.max(m, sc.h * p[1])) };
    }
    if (s.dir) { const d = Math.min(2000, +s.px || 200); const v = { left: [-d, 0], right: [d, 0], up: [0, -d], down: [0, d] }[s.dir] || [0, 0]; return { x: sc.x + v[0], y: sc.y + v[1] }; }
    return null;
  }
  async function focusTarget() { await ui("away", true); await sys.call("win", { op: "focus" }); }
  async function findWin(name) {
    const ws = await sys.call("windows");
    const a = C.findApp(name); const qs = [C.norm(name), a && a.name.toLowerCase(), C.translit(name)].filter(Boolean);
    let best = null, bs = 0.5;
    for (const w of ws) for (const q of qs) { const s = Math.max(score(q, w.title), score(q, w.proc)); if (s > bs) { bs = s; best = w; } }
    return best;
  }

  const DIR = { left: "влево", right: "вправо", up: "вверх", down: "вниз", center: "в центр экрана", "top-left": "в левый верхний угол", "top-right": "в правый верхний угол", "bottom-left": "в левый нижний угол", "bottom-right": "в правый нижний угол" };
  const fail = (m) => { throw new Error(m); };

  async function step(s) {
    check();
    switch (s.do) {
      case "stop": return "Останавливаюсь.";
      case "wait": await wait(Math.min(8000, +s.ms || 1000)); return "";
      case "move": case "click": {
        await ui("away", true);
        let p = await point(s), label = "";
        if (!p && s.target) {
          log(`Ищу «${s.target}» на экране`);
          const it = await findTarget(s.target);
          if (!it) fail(`Не нашёл на экране «${s.target}».`);
          p = it; label = it.n;
        }
        check();
        if (s.do === "move") {
          if (!p) fail("Не понял, куда переместить курсор.");
          log("Перемещаю курсор"); await sys.call("move", { x: p.x, y: p.y, ms: 550 });
          return label ? `Навёл курсор на «${label}».` : `Перевёл курсор ${DIR[s.at || s.dir] || ""}.`;
        }
        log(label ? `Нажимаю «${label}»` : "Нажимаю кнопку мыши");
        await sys.call("click", { ...(p ? { x: p.x, y: p.y, ms: 600 } : {}), kind: s.kind || "left" });
        return label ? `Нажал «${label}».` : "Нажал.";
      }
      case "circle": await ui("away", true); log("Рисую круг курсором"); await sys.call("circle", { r: 140 }); return "Готово.";
      case "scroll": {
        await focusTarget();
        const sc = await sys.call("screen");
        await sys.call("move", { x: sc.w / 2, y: sc.h / 2, ms: 250 });
        for (let i = 0; i < 6; i++) { check(); await sys.call("scroll", { d: s.dir === "up" ? 120 : -120 }); await sleep(40); }
        return s.dir === "up" ? "Прокрутил вверх." : "Прокрутил вниз.";
      }
      case "type": await focusTarget(); log("Печатаю текст"); await sys.call("type", { text: String(s.text || "").slice(0, 3000) }, 60000); return "Напечатал.";
      case "keys": {
        const k = String(s.k || "").toLowerCase().replace(/\s/g, "");
        if (!/^win/.test(k) && k !== "alt+tab") await focusTarget(); else await ui("away", true);
        log(`Нажимаю ${k}`); await sys.call("keys", { k }); return "Готово.";
      }
      case "window": {
        await ui("away", true);
        let hwnd;
        if (s.name) { const w = await findWin(s.name); if (!w) fail(`Не нашёл окно «${s.name}».`); hwnd = w.hwnd; }
        log("Управляю окном");
        const r = await sys.call("win", { op: s.op, ...(hwnd ? { hwnd } : {}) });
        if (r === false) fail("Нет открытых окон.");
        return { min: "Свернул окно.", max: "Развернул окно.", close: "Закрыл окно.", focus: "Переключил окно." }[s.op] || "Готово.";
      }
      case "app": {
        const known = C.findApp(s.name);
        const app = await ctx.findApp(s.name);
        await ui("away", true);
        if (s.via) {
          const r = await sys.call("elements", {}, 10000).catch(() => ({ items: [] }));
          const sc = await sys.call("screen");
          const bar = rank(known ? known.name : s.name, r.items.filter((i) => i.y > sc.h - 110 && i.t === "Button"));
          if (bar[0] && bar[0].s >= 0.6) { log(`Нажимаю на ${known ? known.name : s.name} на панели задач`); await sys.call("click", { x: bar[0].x, y: bar[0].y, ms: 800 }); return `Открыл ${known ? known.name : s.name}.`; }
        }
        if (app) { log(`Запускаю ${app.n}`); await ctx.launch(app); return `Открыл ${app.n}.`; }
        if (known && known.web) { log(`Открываю ${known.name}`); await ctx.open(known.web); return `Открыл ${known.name} в браузере.`; }
        const site = C.findSite(s.name) || C.domain(s.name);
        if (site) { await ctx.open(site.url); return `Открыл ${site.name}.`; }
        fail(`Не нашёл программу «${s.name}».`);
      }
      case "screenTranslate": {
        if (s.off) { await ctx.ui("translate", { off: true }); return "Перевод экрана выключен."; }
        await ctx.ui("translate", { to: s.to || "" });
        return "Перевожу экран. Нажимайте как обычно: новые надписи тоже переводятся.";
      }
      case "image": {
        const url = "https://image.pollinations.ai/prompt/" + encodeURIComponent(s.q || "картинка") + "?width=1024&height=1024&nologo=true&seed=" + Date.now();
        await ctx.ui("image", url);
        return "Картинка готова.";
      }
      case "video": {
        const made = await ctx.video(s.q).catch((e) => ({ error: e.message }));
        if (!made || made.error) return "Видеомодель не найдена. Добавьте адрес модели в настройках, и я смогу генерировать видео.";
        await ctx.ui("video", made.url);
        return "Видео готово.";
      }
      case "url": {
        let u = String(s.url || ""); if (!/^https?:\/\//i.test(u)) u = "https://" + u;
        const host = new URL(u).hostname.replace(/^www\./, "");
        await ui("away", true); log(`Открываю ${host}`); await ctx.open(u); return `Открыл ${s.name || host}.`;
      }
      case "search": await ui("away", true); log(`Ищу «${s.q}»`); await ctx.open((s.engine === "yandex" ? "https://ya.ru/search/?text=" : "https://www.google.com/search?q=") + encodeURIComponent(s.q)); return `Открыл результаты поиска: ${s.q}.`;
      case "youtube": {
        await ui("away", true); log(`Ищу на YouTube «${s.q}»`);
        if (s.play) { const v = (await ctx.youtube(s.q).catch(() => []))[0]; check(); if (v) { await ctx.open(v.url); return `Включаю ${v.title}.`; } }
        await ctx.open("https://www.youtube.com/results?search_query=" + encodeURIComponent(s.q)); return `Нашёл на YouTube: ${s.q}.`;
      }
      case "media": { const ok = await ctx.media(s.c); if (!ok) fail("Сейчас нет активного плеера."); return { play: "Продолжаю.", pause: "Поставил на паузу.", next: "Следующий трек.", prev: "Предыдущий трек." }[s.c] || "Готово."; }
      case "volume": {
        if (typeof s.mute === "boolean") { await sys.call("vol", { mute: s.mute }); return s.mute ? "Выключил звук." : "Включил звук."; }
        const cur = (await sys.call("vol")).v; const r = await sys.call("vol", { v: s.v != null ? +s.v : cur + (+s.d || 0) });
        return `Громкость ${r.v} процентов.`;
      }
      case "brightness": { const r = await sys.call("bright", { v: Math.max(0, Math.min(100, +s.v)) }); if (r < 0) fail("Этот монитор не поддерживает управление яркостью."); return `Яркость ${r} процентов.`; }
      case "screenshot": await ctx.screenshot(); return "Скриншот сохранён и скопирован.";
      case "timer": { const sec = Math.max(1, Math.min(86400, +s.sec || 60)); ui("timer", sec); return `Таймер на ${sec >= 60 ? Math.round(sec / 60) + " мин." : sec + " сек."} запущен.`; }
      case "todo": ui("todo", String(s.text || "")); return "Добавил в список дел.";
      case "time": return "Сейчас " + new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) + ".";
      case "weather": {
        const st = ctx.settings(); const w = await C.weather(st.lat, st.lon); const c = w.current;
        return `${st.city}: ${Math.round(c.temperature_2m)}°, ${C.WX(c.weather_code)[1].toLowerCase()}. Ощущается как ${Math.round(c.apparent_temperature)}°, ветер ${Math.round(c.wind_speed_10m)} метров в секунду.`;
      }
      case "look": {
        await ui("away", true); await sleep(150); log("Смотрю на экран");
        const t = await sys.call("target"); const lines = await ctx.ocr();
        const cfg = await ctx.screenCfg();
        return ask([{ role: "system", content: "Ты ассистент. По заголовку окна и распознанному тексту кратко (2–3 предложения, по-русски, без markdown) ответь, что на экране." }, { role: "user", content: `Вопрос: ${s.q || "Что на экране?"}\nОкно: ${t.title}\nТекст:\n` + lines.map((l) => l.n).join("\n").slice(0, 5000) }], false, cfg);
      }
      case "power": {
        if (!["lock", "sleep", "reboot", "shutdown"].includes(s.a)) fail("Неизвестное действие.");
        if (s.a !== "lock") { const ok = await ctx.confirm({ sleep: "Перевести компьютер в сон?", reboot: "Перезагрузить компьютер?", shutdown: "Выключить компьютер?" }[s.a]); if (!ok) return "Отменил."; }
        await ctx.power(s.a); return "Выполняю.";
      }
    }
    fail("Не знаю такого действия: " + s.do);
  }

  async function run(text, history = []) {
    stop();
    const my = (ctl = new AbortController());
    await sys.call("reset").catch(() => {});
    const done = [];
    try {
      let steps = C.parse(text, ctx.settings().assistantName), say = "";
      if (!steps) {
        const d = C.domain(text);
        if (d && /(открой|зайди|зайти|включи|перейди|сайт|site)/i.test(text)) steps = [{ do: "url", url: d.url, name: d.name }];
      }
      const planned = !steps;
      if (planned) {
        log("Думаю…");
        const sysMsg = PLAN.replace("{NAME}", ctx.settings().assistantName).replace("{NOW}", new Date().toLocaleString("ru-RU"));
        const out = await ask([{ role: "system", content: sysMsg }, ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })), { role: "user", content: text }]);
        const j = C.parseJson(out);
        if (!j) return { text: out.replace(/<think>[\s\S]*?<\/think>/g, "").trim(), steps: [] };
        steps = Array.isArray(j.steps) ? j.steps.slice(0, 12) : []; say = String(j.say || "");
        const named = C.domain(text) || C.findSite(text);
        if (named) steps = steps.map((s) => s && s.do === "url" ? { ...s, url: named.url, name: named.name } : s);
        if (!steps.length) return { text: say || "Не знаю, что ответить.", steps: [] };
      }
      let last = "";
      for (const s of steps) {
        const r = await step(s); check();
        if (r) { last = r; done.push(r); ui("done", r); }
        if (steps.length > 1) await wait(350);
      }
      const informative = steps.some((s) => ["look", "weather", "time"].includes(s.do));
      return { text: informative || !planned || !say ? (informative ? last : done.join(" ") || "Готово.") : say, steps: done, acted: true };
    } catch (e) {
      if (e.stopped || my.signal.aborted) return { text: "Остановлено.", steps: done, stopped: true };
      const net = /fetch failed|HTTP|timeout|aborted/i.test(e.message);
      return { text: net ? "Не удалось связаться с моделью. Проверьте интернет или выберите другую модель." : e.message, steps: done, error: true };
    } finally { if (ctl === my) ctl = null; }
  }
  function stop() { if (ctl) { ctl.abort(); ctl = null; sys.call("abort").catch(() => {}); } }
  return { run, stop };
};
module.exports.rank = rank;
module.exports.score = score;
