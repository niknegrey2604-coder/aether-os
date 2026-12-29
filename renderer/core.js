/* Общая логика для Windows, Android и веб-версии */
(function (root, factory) {
  const C = factory();
  if (typeof module === "object" && module.exports) module.exports = C; else root.Core = C;
})(typeof self !== "undefined" ? self : this, function () {
  const enc = encodeURIComponent;
  let http = async (url, opt = {}) => {
    const r = await fetch(url, { method: opt.method || "GET", headers: opt.headers, body: opt.body, signal: AbortSignal.timeout ? AbortSignal.timeout(opt.timeout || 20000) : undefined });
    return { status: r.status, text: await r.text() };
  };
  const setHttp = (f) => { http = f; };
  async function get(url, opt) {
    const r = await http(url, opt);
    if (r.status < 200 || r.status >= 300) { const e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
    return r.text;
  }
  const json = async (url, opt) => JSON.parse(await get(url, opt));
  const post = (url, body, opt = {}) => json(url, { ...opt, method: "POST", headers: { "Content-Type": "application/json", ...(opt.headers || {}) }, body: JSON.stringify(body) });

  const SERVICES = [
    { id: "ytm", name: "YouTube Music", color: "#ff0033", home: "https://music.youtube.com", search: "https://music.youtube.com/search?q=" },
    { id: "yt", name: "YouTube", color: "#ff0000", home: "https://www.youtube.com", search: "https://www.youtube.com/results?search_query=" },
    { id: "ya", name: "Яндекс Музыка", color: "#ffcc00", home: "https://music.yandex.ru", search: "https://music.yandex.ru/search?text=", app: "яндекс музыка|yandex music" },
    { id: "sp", name: "Spotify", color: "#1db954", home: "https://open.spotify.com", search: "https://open.spotify.com/search/", app: "^spotify$" },
    { id: "vk", name: "VK Музыка", color: "#0077ff", home: "https://vk.com/audio", search: "https://vk.com/audio?q=" },
    { id: "sc", name: "SoundCloud", color: "#ff5500", home: "https://soundcloud.com", search: "https://soundcloud.com/search?q=" },
    { id: "dz", name: "Deezer", color: "#a238ff", home: "https://www.deezer.com", search: "https://www.deezer.com/search/", app: "^deezer" },
    { id: "am", name: "Apple Music", color: "#fa2d48", home: "https://music.apple.com", search: "https://music.apple.com/search?term=", app: "^apple music" }
  ];

  const SITES = [
    ["youtube|ютуб|ютьюб|ю туб|ютюб", "https://www.youtube.com", "YouTube"],
    ["grok|грок|грог|grog|гроук|крок|г рог|г рок", "https://grok.com", "Grok"],
    ["chatgpt|чат ?гпт|чат ?джи ?пи ?ти|чат ?gpt|чатгпт", "https://chatgpt.com", "ChatGPT"],
    ["deepseek|дипсик|дип сик", "https://chat.deepseek.com", "DeepSeek"],
    ["google|гугл|гугол", "https://www.google.com", "Google"],
    ["яндекс|yandex", "https://ya.ru", "Яндекс"],
    ["вк|вконтакте|vk|в контакте", "https://vk.com", "ВКонтакте"],
    ["twitch|твич", "https://www.twitch.tv", "Twitch"],
    ["tiktok|тик ?ток", "https://www.tiktok.com", "TikTok"],
    ["github|гитхаб|гит хаб", "https://github.com", "GitHub"],
    ["wikipedia|википеди\\S*", "https://ru.wikipedia.org", "Википедия"],
    ["gmail|джимейл|почт[уа]", "https://mail.google.com", "Gmail"],
    ["avito|авито", "https://www.avito.ru", "Авито"],
    ["ozon|озон", "https://www.ozon.ru", "Ozon"],
    ["wildberries|вайлдберриз|валдберис|вб", "https://www.wildberries.ru", "Wildberries"],
    ["кинопоиск", "https://www.kinopoisk.ru", "Кинопоиск"],
    ["переводчик", "https://translate.google.com", "Переводчик"],
    ["карты", "https://yandex.ru/maps", "Карты"],
    ["instagram|инстаграм", "https://www.instagram.com", "Instagram"],
    ["reddit|реддит", "https://www.reddit.com", "Reddit"],
    ["pinterest|пинтерест", "https://www.pinterest.com", "Pinterest"],
    ["claude|клод", "https://claude.ai", "Claude"],
    ["gemini|джемини|гемини", "https://gemini.google.com", "Gemini"],
    ["google maps|гугл карты", "https://maps.google.com", "Google Maps"],
    ["yandex music|яндекс музыка", "https://music.yandex.ru", "Яндекс Музыка"],
    ["vk music|вк музыка", "https://vk.com/audio", "VK Музыка"],
    ["rutube|рутуб", "https://rutube.ru", "Rutube"],
    ["dzen|дзен", "https://dzen.ru", "Дзен"],
    ["gosuslugi|госуслуги", "https://www.gosuslugi.ru", "Госуслуги"],
    ["aliexpress|алиэкспресс", "https://aliexpress.ru", "AliExpress"],
    ["netflix|нетфликс", "https://www.netflix.com", "Netflix"],
    ["spotify web", "https://open.spotify.com", "Spotify"],
    ["notion|ноушен", "https://www.notion.so", "Notion"],
    ["figma|фигма", "https://www.figma.com", "Figma"],
    ["canva|канва", "https://www.canva.com", "Canva"],
    ["wikipedia english", "https://en.wikipedia.org", "Wikipedia"]
  ];
  const APPS = [
    ["telegram|телеграм\\S*|телег[уа]|телеграмм\\S*|тг", "telegram", "Telegram", "https://web.telegram.org"],
    ["discord|дискорд\\S*", "discord", "Discord", "https://discord.com/app"],
    ["spotify|спотифа\\S*", "spotify", "Spotify", "https://open.spotify.com"],
    ["steam|стим", "steam", "Steam", "https://store.steampowered.com"],
    ["whatsapp|ватсап|вотсап|вацап", "whatsapp", "WhatsApp", "https://web.whatsapp.com"],
    ["chrome|хром", "google chrome", "Chrome", ""],
    ["блокнот|notepad", "блокнот|notepad", "Блокнот", ""],
    ["калькулятор|calculator", "калькулятор|calculator", "Калькулятор", ""],
    ["проводник|explorer|мои файлы", "проводник|file explorer", "Проводник", ""],
    ["paint|пэйнт|пейнт|паинт", "paint", "Paint", ""],
    ["диспетчер задач", "диспетчер задач|task manager", "Диспетчер задач", ""],
    ["параметры|настройки windows|настройки виндовс", "настройки|параметры|settings", "Параметры", ""],
    ["камер[уа]", "камера|camera", "Камера", ""],
    ["word|ворд", "word", "Word", ""],
    ["excel|эксель", "excel", "Excel", ""],
    ["obs|обс", "obs studio", "OBS", ""],
    ["voicestudio|войс ?студи\\S*|голосовую студию", "voicestudio", "VoiceStudio", ""],
    ["roblox|роблокс", "roblox player|roblox", "Roblox", ""],
    ["minecraft|майнкрафт", "minecraft launcher|minecraft", "Minecraft", ""],
    ["браузер", "browser", "Браузер", "https://www.google.com"],
    ["edge|эдж|microsoft edge", "microsoft edge|edge", "Microsoft Edge", ""],
    ["firefox|фаерфокс|файрфокс", "firefox", "Firefox", ""],
    ["opera|опера", "opera", "Opera", ""],
    ["yandex browser|яндекс браузер|яндекс.браузер", "яндекс браузер|yandex", "Яндекс Браузер", ""],
    ["vscode|vs code|вс код|вижуал студио код|visual studio code", "visual studio code|vscode", "Visual Studio Code", ""],
    ["cursor|курсор ide", "cursor", "Cursor", ""],
    ["powerpoint|пауэрпоинт|поверпоинт", "powerpoint", "PowerPoint", ""],
    ["outlook|аутлук", "outlook", "Outlook", ""],
    ["photoshop|фотошоп", "photoshop", "Photoshop", ""],
    ["premiere|премьер", "premiere", "Premiere", ""],
    ["after effects|афтер эффектс", "after effects", "After Effects", ""],
    ["illustrator|иллюстратор", "illustrator", "Illustrator", ""],
    ["adobe|адоб|creative cloud|креатив клауд", "adobe|creative cloud", "Adobe", ""],
    ["blender|блендер", "blender", "Blender", ""],
    ["vlc|влц", "vlc", "VLC", ""],
    ["zoom|зум", "zoom", "Zoom", ""],
    ["teams|тимс", "teams", "Teams", ""],
    ["slack|слак", "slack", "Slack", ""],
    ["notion app", "notion", "Notion", ""],
    ["figma app", "figma", "Figma", ""],
    ["epic|эпик|epic games", "epic games", "Epic Games", ""],
    ["battle.net|батлнет", "battle.net", "Battle.net", ""],
    ["capcut|капкат", "capcut", "CapCut", ""],
    ["davinci|давинчи", "davinci", "DaVinci Resolve", ""],
    ["winrar|винрар", "winrar", "WinRAR", ""],
    ["7-zip|7zip|7 зип", "7-zip", "7-Zip", ""],
    ["spotify app|спотифай", "spotify", "Spotify", "https://open.spotify.com"],
    ["yandex music app|яндекс музыка", "яндекс музыка|yandex music", "Яндекс Музыка", "https://music.yandex.ru"]
  ];

  const norm = (s) => String(s || "").toLowerCase().replace(/ё/g, "е").replace(/[«»"'!?]/g, " ").replace(/\s+/g, " ").trim();
  const word = (re) => new RegExp("(^|[^a-zа-я0-9])(" + re + ")($|[^a-zа-я0-9])", "i");

  const TR = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
  const translit = (s) => norm(s).replace(/[а-я]/g, (c) => TR[c]);

function domain(text) {
  let t = norm(text).replace(/\s*(точка|dot|точк)\s*/g, ".").replace(/\s+(com|ком|кам)\b/g, ".com").replace(/\s+(ru|ру)\b/g, ".ru");
  t = t.replace(/\.(ком|com|кам|кум)(?![a-zа-я])/g, ".com").replace(/\.ру(?![a-zа-я])/g, ".ru").replace(/\.орг(?![a-zа-я])/g, ".org").replace(/\.нет(?![a-zа-я])/g, ".net").replace(/\.ио|\.ай ?о/g, ".io").replace(/\.аи|\.эй ?ай/g, ".ai");
  t = t.replace(/(^|[^a-zа-я])[гк][\s-]?ро[гк](?=\.)/, "$1грок").replace(/(^|[^a-zа-я])([a-zа-я])[\s-]([a-zа-я]{2,}\.)/, "$1$2$3").replace(/(чат|тик|дип|гит)[\s-](гпт|ток|сик|хаб)(?=\.)/, "$1$2");
    const m = t.match(/([a-zа-я0-9-]+)\.(com|ru|org|net|io|ai|dev|gg|tv|me|app|рф|ua|by|kz|co|xyz|pro|info|fm)(\/[^\s]*)?(?![a-zа-я])/);
    if (!m) return null;
    for (const [re, url, name] of SITES) if (new RegExp("^(" + re + ")$").test(m[1])) return { url: m[3] ? url.replace(/\/$/, "") + m[3] : url, name };
    const host = translit(m[1]) + "." + m[2];
    return { url: "https://" + host + (m[3] || ""), name: host };
  }

  const NUM = { один: 1, одну: 1, одна: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, пятнадцать: 15, двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60, семьдесят: 70, восемьдесят: 80, девяносто: 90, сто: 100, ноль: 0 };
  function num(t) {
    const m = t.match(/\d+/); if (m) return +m[0];
    let v = null;
    for (const w of t.split(/[^а-я]+/)) if (w in NUM) v = (v || 0) + NUM[w];
    return v;
  }

  /* Быстрый разбор простых команд без обращения к модели. Возвращает список шагов или null. */
  function parse(text, name = "Альтрон") {
    let raw = String(text).trim();
    let t = norm(raw).replace(new RegExp("^(эй |окей |слушай )?(альтрон|алтрон|ultron|altron|джарвис|" + norm(name).replace(/[^a-zа-я0-9 ]/g, "") + ")[,.! ]*", "i"), "");
    t = t.replace(/[,.!]+$/, "").replace(/(^|\s)(пожалуйста|плиз|будь добр|можешь|можешь ли ты|давай)(?=[\s,]|$)/g, " ").replace(/^[\s,]+|[\s,]+$/g, "").replace(/\s+/g, " ");
    if (!t) return null;
    if (/^(стоп|остановись|хватит|отмена|замолчи)$/.test(t)) return [{ do: "stop" }];
    if (/перевед\S*\s+(весь\s+|мой\s+)?экран|перевод\s+(всего\s+)?экрана|переведи\s+экран/.test(t)) return [{ do: "screenTranslate", to: /англ|english/.test(t) ? "en" : /русск/.test(t) ? "ru" : "" }];
    if (/убери перевод|выключи перевод|верни экран|останови перевод/.test(t)) return [{ do: "screenTranslate", off: true }];
    const pic = t.match(/^(?:нарисуй|сгенерируй картинку|создай картинку|сделай картинку|нарисуй мне)\s+(.+)/);
    if (pic) return [{ do: "image", q: pic[1] }];
    const vid = t.match(/^(?:сгенерируй видео|сделай видео|создай видео)\s+(.+)/);
    if (vid) return [{ do: "video", q: vid[1] }];
    if (/( и | затем | потом | после этого )/.test(t)) {
      const parts = t.split(/\s+(?:и|затем|потом|после этого)\s+/).map((p) => p.trim()).filter(Boolean);
      if (parts.length > 1 && parts.length <= 4) {
        const steps = [];
        for (const p of parts) { const s = parse(p, name); if (!s) { steps.length = 0; break; } steps.push(...s); }
        if (steps.length) return steps;
      }
      if (/( и | затем | потом | после этого )(нажми|напиши|введи|открой|найди|включи|кликни|напечатай|вставь|отправь|зайди|выбери|перейди|закрой)/.test(t)) return null;
    }

    const mouse = /(курсор|мыш[ьик]|мышкой|мышью|указател)/.test(t);
    const click = /(нажми|нажать|кликни|кликнуть|щелкни|щёлкни|тыкни|клик|тапни)/.test(t);
    const kind = /двойн|дважды|два раза/.test(t) ? "double" : /прав(ой|ый|ая) (кнопк|клик)|пкм/.test(t) ? "right" : "left";
    const stripped = t.replace(/(курсор\S*|мыш\S*|с помощью|при помощи|используя|через|мне|свой|экран\S*|монитор\S*)/g, " ").replace(/\s+/g, " ").trim();

    if (mouse && /(круг|покрути|покружи)/.test(t)) return [{ do: "circle" }];
    if (mouse && !click) {
      const pos = position(t);
      if (pos && t.split(" ").length <= 9 && !/ на (кнопк|знач|иконк)/.test(t)) return [{ do: "move", ...pos }];
    }
    if (/^(клик|кликни|нажми|щелкни|кликни сюда|нажми сюда|кликни здесь|двойной клик|правый клик|кликни правой кнопкой|сделай клик|кликни дважды)$/.test(stripped.replace(/^(на|левой кнопкой)\s*/, "")) || /^(нажми|кликни) (левой )?кнопк\S*( мыши)?$/.test(t)) return [{ do: "click", kind }];
    if (click && /^(нажми|кликни|щелкни)/.test(stripped)) {
      const pos = position(t);
      if (pos && pos.at && t.split(" ").length <= 7) return [{ do: "click", kind, ...pos }];
    }

    if (/(прокрути|пролистай|листай|скролл|проскролль|скролль)/.test(t) && t.split(" ").length <= 5) return [{ do: "scroll", dir: /вверх|наверх|выше/.test(t) ? "up" : "down" }];

    const tm = raw.match(/(?:напиши|напечатай|введи|набери)\s+(?:текст\s+)?[:\s]*[«"]?(.+?)[»"]?$/i);
    if (tm && /^(напиши|напечатай|введи|набери)/.test(t) && !/(стих|код|сочинени|рассказ|письмо|эссе|программ|скрипт|мне|сообщени|в телеграм|в чат|маме|папе)/.test(t)) return [{ do: "type", text: tm[1].replace(/\.$/, "") }];

    const KEYS = [[/^(нажми )?(enter|энтер|ввод|интер)$/, "enter"], [/^(нажми )?(esc|escape|эскейп|эскейп|искейп)$/, "esc"], [/^(нажми )?(пробел|space)$/, "space"], [/^(скопируй|копировать|копируй)( это)?$/, "ctrl+c"], [/^(вставь|вставить)( это)?$/, "ctrl+v"], [/^(отмени|отменить)( действие)?$/, "ctrl+z"], [/^выдели все$/, "ctrl+a"], [/^сохрани( файл)?$/, "ctrl+s"], [/^(открой )?нов(ую|ая) вкладк[уа]$/, "ctrl+t"], [/^закрой (эту )?вкладку$/, "ctrl+w"], [/^обнови( страницу)?$/, "f5"], [/^(вернись )?назад$/, "alt+left"], [/^(сверни все( окна)?|покажи рабочий стол)$/, "win+d"], [/^(переключи окно|следующее окно)$/, "alt+tab"], [/^(открой )?(меню )?пуск$/, "win"], [/^(нажми )?(backspace|бэкспейс|сотри)$/, "backspace"]];
    for (const [re, k] of KEYS) if (re.test(t)) return [{ do: "keys", k }];

    if (/^(сверни|свернуть)( это)?( окно)?$/.test(t)) return [{ do: "window", op: "min" }];
    if (/^(разверни|развернуть)( это)?( окно)?( на весь экран)?$/.test(t)) return [{ do: "window", op: "max" }];
    if (/^(закрой|закрыть)( это| текущее)? окно$/.test(t)) return [{ do: "window", op: "close" }];

    if (/^(пауза|поставь на паузу|останови музыку|выключи музыку|останови видео|поставь (музыку|видео) на паузу)$/.test(t)) return [{ do: "media", c: "pause" }];
    if (/^(продолжи|продолжай|играй|включи музыку|сними с паузы|воспроизведи|продолжи музыку)$/.test(t)) return [{ do: "media", c: "play" }];
    if (/^(следующ(ий|ая|ую)( трек| песн[яю])?|переключи( трек| песню)?|дальше|скипни)$/.test(t)) return [{ do: "media", c: "next" }];
    if (/^(предыдущ(ий|ая|ую)( трек| песн[яю])?)$/.test(t)) return [{ do: "media", c: "prev" }];
    if (/громк|звук/.test(t) && t.split(" ").length <= 7) {
      if (/(выключи|отключи|убери) звук|без звука/.test(t)) return [{ do: "volume", mute: true }];
      if (/включи звук/.test(t)) return [{ do: "volume", mute: false }];
      const n = num(t);
      if (n != null && !/^(сделай )?(громче|тише)/.test(t)) return [{ do: "volume", v: n }];
    }
    if (/^(сделай )?(по)?громче$|^прибавь( звук| громкость)?$/.test(t)) return [{ do: "volume", d: 10 }];
    if (/^(сделай )?(по)?тише$|^убавь( звук| громкость)?$/.test(t)) return [{ do: "volume", d: -10 }];
    if (/яркост/.test(t) && num(t) != null && t.split(" ").length <= 7) return [{ do: "brightness", v: num(t) }];
    if (/(скриншот|снимок экрана)/.test(t) && t.split(" ").length <= 5 && !/что/.test(t)) return [{ do: "screenshot" }];
    if (/таймер/.test(t) && t.split(" ").length <= 7) {
      let n = num(t) || 1; let sec = /секунд/.test(t) ? n : /час/.test(t) ? n * 3600 : n * 60;
      if (/полчаса/.test(t)) sec = 1800;
      return [{ do: "timer", sec }];
    }
    if (/^(который час|сколько (сейчас )?времени|сколько время)$/.test(t)) return [{ do: "time" }];
    if (/погод/.test(t) && t.split(" ").length <= 6 && !/ в [а-я]/.test(t) && !/завтра|недел/.test(t)) return [{ do: "weather" }];
    if (/^(что|что сейчас) (сейчас )?(на|у меня на) (моем )?экране|опиши (мой )?экран|что ты видишь/.test(t)) return [{ do: "look" }];
    if (/^(заблокируй)( компьютер| экран| пк)?$/.test(t)) return [{ do: "power", a: "lock" }];

    // YouTube / поиск
    const yt = /(на|в|во)?\s*(youtube|ютубе|ютуб|ютьюбе|ютьюб|ютубчике)/;
    if (yt.test(t) && /(найди|найти|включи|открой|покажи|поищи|запусти|поставь)/.test(t)) {
      const q = clean(t.replace(yt, " "));
      if (q) return [{ do: "youtube", q, play: /(включи|запусти|поставь|воспроизведи)/.test(t) }];
    }
    let m = t.match(/^(?:включи|поставь|запусти|вруби)\s+(?:мне\s+)?(?:песню|трек|музыку|клип|видео|ролик)\s+(.+)/);
    if (m) return [{ do: "youtube", q: clean(m[1]), play: true }];
    m = t.match(/^(?:загугли|погугли|найди в (?:интернете|гугле|google|яндексе)|поищи в (?:интернете|гугле))\s+(.+)/);
    if (m) return [{ do: "search", q: m[1].replace(/^мне /, ""), engine: /яндекс/.test(t) ? "yandex" : "google" }];

    if (mouse && !click && t.split(" ").length <= 8 && !/(переведи|наведи|перемести)/.test(t)) { const a = findApp(t); if (a) return [{ do: "app", name: a.name, via: true }]; }
    // Открытие приложений и сайтов
    const open = /(открой|открыть|запусти|запустить|зайди|зайти|войди|войти|перейди|перейти|вруби|включи|включить|покажи|показать)/.test(t);
    if (open) {
      const via = mouse;
      const d = domain(t);
      if (d) return [{ do: "url", url: d.url, name: d.name }];
      const target = t.replace(/^.*?(открой|открыть|запусти|запустить|зайди|зайти|войди|войти|перейди|перейти|вруби|включи|включить|покажи|показать)\s*/, "").replace(/^(мне |в |во |на |сайт |приложение |программу |приложении )+/g, "").replace(/\s*(с помощью|при помощи|через|используя)?\s*(курсор\S*|мыш\S*).*$/, "").trim();
      if (target && target.split(" ").length <= 4) {
        const s = findSite(target); if (s) return [{ do: "url", url: s.url, name: s.name }];
        const a = findApp(target); if (a) return [{ do: "app", name: a.name, via }];
      }
    }

    if (click || (mouse && /(навед|навести|переведи|наведи|подведи|перемести)/.test(t))) {
      const q = stripped.replace(/^(.*?)(нажми|нажать|кликни|кликнуть|щелкни|тыкни|тапни|наведи|навести|переведи|подведи|перемести|сделай клик)\s*/, "").replace(/^((на|по|кнопку|кнопке|кнопка|значок|иконку|ссылку|вкладку|пункт|элемент|дважды|правой кнопкой|левой кнопкой)\s+)+/, "").replace(/[,.]/g, "").trim();
      if (q) return [{ do: click ? "click" : "move", target: q, kind }];
    }
    return null;
  }
  function clean(t) {
    return t.replace(/(^|\s)(найди|найти|включи|открой|покажи|поищи|запусти|поставь|мне|видео|ролик|видос|клип|песню|трек|про|какое-нибудь|любое)(?=\s|$)/g, " ").replace(/[,.]/g, " ").replace(/\s+/g, " ").trim();
  }
  function position(t) {
    if (/центр|середин/.test(t)) return { at: "center" };
    const L = /лев/.test(t), R = /прав/.test(t) && !/прав(ой|ый) (кнопк|клик)/.test(t), U = /верх|вверх/.test(t), Dn = /низ|нижн|вниз/.test(t);
    if (/угол|угл/.test(t) || ((L || R) && (U || Dn))) return { at: (U ? "top" : "bottom") + "-" + (L ? "left" : "right") };
    const dir = L ? "left" : R ? "right" : U ? "up" : Dn ? "down" : null;
    if (!dir) return null;
    if (/кра[йю]|част|сторон|в самый|до упора|вверх экрана|вниз экрана|наверх/.test(t) || /(левую|правую|верхнюю|нижнюю)/.test(t)) return { at: dir };
    return { dir, px: num(t) || 200 };
  }
  function findApp(q) {
    const t = norm(q); let best = null, len = 0;
    for (const [re, match, name, web] of APPS) { const m = t.match(word(re)); if (m && m[2].length > len) { best = { match, name, web }; len = m[2].length; } }
    return best;
  }
  function findSite(q) {
    const t = norm(q); let best = null, len = 0;
    for (const [re, url, name] of SITES) { const m = t.match(word(re)); if (m && m[2].length > len) { best = { url, name }; len = m[2].length; } }
    return best;
  }

  /* ---------- данные ---------- */
  const WX = (c, day = 1) => {
    if (c === 0) return [day ? "sun" : "moon", "Ясно"];
    if (c === 1) return [day ? "sun" : "moon", "Преимущественно ясно"];
    if (c === 2) return [day ? "cloud-sun" : "cloud-moon", "Переменная облачность"];
    if (c === 3) return ["cloud", "Пасмурно"];
    if (c <= 48) return ["cloud-fog", "Туман"];
    if (c <= 57) return ["cloud-drizzle", "Морось"];
    if (c <= 67) return ["cloud-rain", "Дождь"];
    if (c <= 77) return ["cloud-snow", "Снег"];
    if (c <= 82) return ["cloud-rain", "Ливень"];
    if (c <= 86) return ["cloud-snow", "Снегопад"];
    return ["cloud-lightning", "Гроза"];
  };
  async function weather(lat, lon) {
    return json(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,pressure_msl,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset,precipitation_probability_max,uv_index_max&wind_speed_unit=ms&timezone=auto&forecast_days=7`);
  }
  async function cities(q) {
    const d = await json(`https://geocoding-api.open-meteo.com/v1/search?name=${enc(q)}&count=6&language=ru`);
    return (d.results || []).map((r) => ({ city: r.name, sub: [r.admin1, r.country].filter(Boolean).join(", "), lat: r.latitude, lon: r.longitude }));
  }
  async function locate() {
    const d = await json("https://ipwho.is/?lang=ru");
    if (!d.success) throw new Error("geo");
    return { city: d.city, lat: d.latitude, lon: d.longitude };
  }
  const unent = (s) => String(s || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&amp;/g, "&").trim();
  const FEEDS = { main: ["Главное", ""], world: ["В мире", "WORLD"], tech: ["Технологии", "TECHNOLOGY"], sci: ["Наука", "SCIENCE"], sport: ["Спорт", "SPORTS"], fun: ["Культура", "ENTERTAINMENT"], biz: ["Экономика", "BUSINESS"] };
  async function news(topic = "main", direct = true) {
    const code = (FEEDS[topic] || FEEDS.main)[1];
    const url = code ? `https://news.google.com/rss/headlines/section/topic/${code}?hl=ru&gl=RU&ceid=RU:ru` : "https://news.google.com/rss?hl=ru&gl=RU&ceid=RU:ru";
    const split = (title, src) => { const i = title.lastIndexOf(" - "); return i > 0 ? { title: title.slice(0, i), src: src || title.slice(i + 3) } : { title, src: src || "" }; };
    if (direct) {
      try {
        const xml = await get(url);
        const tag = (s, n) => unent((s.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`)) || [])[1]);
        const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 30).map(([, s]) => ({ ...split(tag(s, "title"), tag(s, "source")), link: tag(s, "link"), date: tag(s, "pubDate") }));
        if (items.length) return items;
      } catch {}
    }
    const alt = { main: "", world: "world", tech: "science", sci: "science", sport: "sport", fun: "culture", biz: "economics" }[topic] || "";
    const feed = alt ? `https://lenta.ru/rss/news/${alt}` : "https://lenta.ru/rss/news";
    if (direct) {
      const xml = await get(feed);
      const tag = (s, n) => unent((s.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`)) || [])[1]);
      return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 30).map(([, s]) => ({ title: tag(s, "title"), src: "Lenta.ru", link: tag(s, "link"), date: tag(s, "pubDate"), img: (s.match(/<enclosure[^>]*url="([^"]+)"/) || [])[1] }));
    }
    const d = await json("https://api.rss2json.com/v1/api.json?rss_url=" + enc(feed));
    return (d.items || []).map((i) => ({ title: unent(i.title), src: "Lenta.ru", link: i.link, date: i.pubDate.replace(" ", "T") + "Z", img: i.thumbnail || (i.enclosure && i.enclosure.link) }));
  }
  async function lyrics(title, artist) {
    const clean = String(title).replace(/\s*[\(\[].*?(official|video|audio|lyric|клип|премьера|remaster|hd|4k).*?[\)\]]/gi, "").replace(/\s*\|.*$/, "").trim();
    const a = String(artist || "").replace(/ - Topic$|VEVO$/i, "");
    let list = await json(`https://lrclib.net/api/search?q=${enc((a + " " + clean).trim())}`).catch(() => []);
    if (!list.length) list = await json(`https://lrclib.net/api/search?q=${enc(clean)}`).catch(() => []);
    const hit = list.find((x) => x.syncedLyrics) || list.find((x) => x.plainLyrics);
    if (!hit) return null;
    if (hit.syncedLyrics) {
      const lines = [];
      for (const l of hit.syncedLyrics.split("\n")) { const m = l.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)/); if (m) lines.push({ t: +m[1] * 60 + +m[2], s: m[3] }); }
      return { synced: true, lines };
    }
    return { synced: false, lines: hit.plainLyrics.split("\n").map((s) => ({ s })) };
  }
  async function tracks(q) {
    const d = await json(`https://itunes.apple.com/search?term=${enc(q)}&limit=20&entity=song&country=ru`);
    return (d.results || []).filter((r) => r.previewUrl).map((r) => ({ title: r.trackName, artist: r.artistName, art: (r.artworkUrl100 || "").replace("100x100", "300x300"), src: r.previewUrl, link: r.trackViewUrl, kind: "preview" }));
  }
  async function radio(q) {
    const base = "https://de1.api.radio-browser.info/json/stations/search?limit=40&hidebroken=true&order=clickcount&reverse=true&is_https=true";
    const d = await json(base + (q ? "&name=" + enc(q) : "&countrycode=RU"));
    return d.filter((s) => !s.hls && /^https:/.test(s.url_resolved)).slice(0, 24).map((s) => ({ title: s.name.trim(), artist: (s.tags || "Радио").split(",").slice(0, 2).join(", "), art: /^https:/.test(s.favicon) ? s.favicon : "", src: s.url_resolved, kind: "radio" }));
  }
  async function translate(text, to) {
    const tl = to || (/[а-я]/i.test(text) ? "en" : "ru");
    const d = await json(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${tl}&dt=t&q=${enc(text.slice(0, 1800))}`);
    return d[0].map((x) => x[0]).join("");
  }

  /* ---------- модели ---------- */
  async function chat(cfg, messages, opt = {}) {
    const model = cfg.model || "cloud";
    const signal = opt.signal;
    if (model === "custom" && cfg.apiUrl) {
      const d = await post(cfg.apiUrl.replace(/\/+$/, "") + "/chat/completions", { model: cfg.apiModel, messages }, { headers: { Authorization: "Bearer " + cfg.apiKey }, timeout: 90000, signal });
      return d.choices[0].message.content || "";
    }
    if (model !== "cloud" && model !== "custom") {
      const body = { model, messages, stream: false, keep_alive: "15m", options: { temperature: opt.json ? 0.1 : 0.5, num_ctx: 6144, num_predict: 700 } };
      if (opt.json) body.format = "json";
      const d = await post("http://127.0.0.1:11434/api/chat", body, { timeout: 120000, signal });
      return (d.message && d.message.content) || "";
    }
    let err;
    for (let round = 0; round < (opt.quick ? 1 : 3); round++) {
      for (const [url, m] of FREE) {
        const key = url + m;
        if ((cool[key] || 0) > Date.now()) continue;
        try {
          const d = await post(url, { model: m, messages, max_tokens: 1500 }, { timeout: 45000, signal });
          const c = d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
          if (c && c.trim()) return c.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
          throw new Error("HTTP empty");
        } catch (e) {
          if (signal && signal.aborted) throw e;
          err = e; cool[key] = Date.now() + (e.status === 404 || e.status === 400 ? 600000 : 30000);
        }
      }
      if (!opt.quick && round < 2) { await new Promise((r) => setTimeout(r, 12000)); for (const k in cool) if (cool[k] - Date.now() < 60000) cool[k] = 0; }
    }
    throw err || new Error("HTTP 429");
  }
  const OVH = "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions";
  const FREE = [[OVH, "DeepSeek-V4.1-Flash-1017"], [OVH, "gemma-4-26b-a4b"], ["https://text.pollinations.ai/openai", "openai"], [OVH, "gpt-oss-120b"], [OVH, "Mistral-Small-3.2-24B-Instruct-2506"], [OVH, "Meta-Llama-3_3-70B-Instruct"], [OVH, "Qwen3.5-397B-A17B"]];
  const cool = {};
  const PRESETS = [["OpenRouter", "https://openrouter.ai/api/v1", "https://openrouter.ai/keys"], ["Groq", "https://api.groq.com/openai/v1", "https://console.groq.com/keys"], ["Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "https://aistudio.google.com/apikey"], ["OpenAI", "https://api.openai.com/v1", "https://platform.openai.com/api-keys"]];
  async function pickModel(url, key) {
    const d = await json(url.replace(/\/+$/, "") + "/models", { headers: { Authorization: "Bearer " + key } });
    const ids = (d.data || []).map((m) => String(m.id).replace(/^models\//, "")).filter((i) => !/embed|whisper|tts|audio|image|guard|moderation|realtime|transcri|veo|imagen|dall|live|vision-only/i.test(i));
    if (/openrouter/.test(url)) { const free = (d.data || []).filter((m) => /:free$/.test(m.id)); const f = free.find((m) => /deepseek|qwen|gemma|llama/i.test(m.id)) || free[0]; return f ? f.id : "openrouter/auto"; }
    for (const re of [/^gemini-[\d.]+-flash$/, /gemini.*flash/, /gpt-oss-120b/, /llama.*70b/, /^gpt-[\d.]+o?-mini$/, /mini/, /flash/]) { const h = ids.filter((i) => re.test(i)).sort().pop(); if (h) return h; }
    return ids[0] || "";
  }
  function parseJson(s) {
    s = String(s).replace(/<think>[\s\S]*?<\/think>/g, "");
    const a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a < 0 || b < a) return null;
    try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
  }

  /* ---------- текст ---------- */
  const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`QWERTYUIOP{}ASDFGHJKL:\"ZXCVBNM<>~";
  const RU = "йцукенгшщзхъфывапролджэячсмитьбюёЙЦУКЕНГШЩЗХЪФЫВАПРОЛДЖЭЯЧСМИТЬБЮЁ";
  function layout(s) {
    const toRu = (s.match(/[a-z]/gi) || []).length >= (s.match(/[а-яё]/gi) || []).length;
    const [f, t] = toRu ? [EN, RU] : [RU, EN];
    return [...s].map((c) => { const i = f.indexOf(c); return i < 0 ? c : t[i]; }).join("");
  }
  const FIX = { превет: "привет", привед: "привет", спосибо: "спасибо", спс: "спасибо", пажалуйста: "пожалуйста", пж: "пожалуйста", севодня: "сегодня", сигодня: "сегодня", музка: "музыка", пагода: "погода", компютер: "компьютер", кампьютер: "компьютер", тилеграм: "телеграм", алтрон: "альтрон", щас: "сейчас", ща: "сейчас", че: "что", чо: "что", извени: "извини", извените: "извините", здраствуй: "здравствуй", здраствуйте: "здравствуйте", кароче: "короче", ваще: "вообще", вобще: "вообще", вобщем: "в общем", канешно: "конечно", канечно: "конечно", харашо: "хорошо", хорошоо: "хорошо", нормальна: "нормально", нармально: "нормально", скока: "сколько", скоко: "сколько", токо: "только", тока: "только", ниче: "ничего", ничо: "ничего", типо: "типа", агенство: "агентство", зделать: "сделать", зделай: "сделай", зделал: "сделал", исчо: "ещё", ещо: "ещё", тож: "тоже", патаму: "потому", пачему: "почему", патом: "потом", завтро: "завтра", вчира: "вчера", симпотичный: "симпатичный", интиресно: "интересно", интирнет: "интернет", интернэт: "интернет", придти: "прийти", будующий: "будущий", следущий: "следующий", расчитать: "рассчитать", координально: "кардинально", сдесь: "здесь", чуствую: "чувствую", учавствовать: "участвовать", девчёнка: "девчонка", жы: "жи" };
  const WORDS = ("привет приветствую пока спасибо пожалуйста сегодня завтра вчера сейчас потом музыка погода компьютер телеграм настройки время город москва работа учёба игра видео песня открыть открой найди включи запусти нажми покажи напиши громкость яркость таймер скриншот хорошо отлично конечно наверное возможно обязательно интересно прекрасно замечательно здравствуйте извините извини понимаю понятно думаю кажется кажется можешь можно нужно надо хочу будет было будет который которая которые потому поэтому почему когда сколько никогда всегда иногда обычно например вообще совсем очень только тоже также вместе встреча встретимся сообщение сообщения приложение программа интернет браузер страница документ домашнее задание проект презентация вопрос ответ проблема решение информация телефон деньги магазин доставка заказ билеты выходные понедельник вторник среда четверг пятница суббота воскресенье неделя месяц минута секунда утром вечером днём ночью человек друзья родители учитель курсор центр экрана влево вправо вверх вниз прокрути переведи расскажи объясни помоги сделай добавь закрой сверни следующий предыдущий калькулятор блокнот проводник дискорд спотифай ютуб яндекс википедия").split(" ");
  const cap = (src, w) => (src[0] && src[0] !== src[0].toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w);
  const fixWord = (w) => { const f = FIX[w.toLowerCase()]; return f ? cap(w, f) : w; };
  const fixText = (s) => s.replace(/[а-яё]+/gi, fixWord);
  function suggest(w) {
    const l = w.toLowerCase(); if (l.length < 2) return [];
    const out = new Set(); if (FIX[l]) out.add(cap(w, FIX[l]));
    for (const x of WORDS) { if (out.size >= 4) break; if (x.startsWith(l) && x !== l) out.add(cap(w, x)); }
    return [...out];
  }
  function calc(expr) {
    const e = expr.replace(/,/g, ".").replace(/[×хx]/g, "*").replace(/÷/g, "/").replace(/\^/g, "**").replace(/\s/g, "");
    if (!/^[\d+\-*/().%]+$/.test(e) || !/\d[+\-*/%]/.test(e)) return null;
    let i = 0;
    const peek = () => e[i];
    const atom = () => { if (peek() === "(") { i++; const v = add(); if (e[i++] !== ")") throw 0; return v; } if (peek() === "-") { i++; return -atom(); } const m = e.slice(i).match(/^\d+(\.\d+)?/); if (!m) throw 0; i += m[0].length; return +m[0]; };
    const pw = () => { const v = atom(); if (e.substr(i, 2) === "**") { i += 2; return v ** pw(); } return v; };
    const mul = () => { let v = pw(); while ("*/%".includes(peek() || "!")) { const o = e[i++]; const r = pw(); v = o === "*" ? v * r : o === "/" ? v / r : v % r; } return v; };
    const add = () => { let v = mul(); while ("+-".includes(peek() || "!")) { const o = e[i++]; const r = mul(); v = o === "+" ? v + r : v - r; } return v; };
    try { const v = add(); return i === e.length && isFinite(v) ? +v.toPrecision(12) : null; } catch { return null; }
  }

  return { PRESETS, pickModel, setHttp, get, json, SERVICES, SITES, APPS, FEEDS, WX, norm, translit, domain, parse, position, findApp, findSite, weather, cities, locate, lyrics, news, tracks, radio, translate, chat, parseJson, layout, fixWord, fixText, suggest, calc, unent };
});
