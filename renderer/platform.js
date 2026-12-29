/* Слой платформы: Electron на Windows, нативный мост на Android, браузер в веб-версии */
(function () {
  const A = window.AndroidBridge;
  if (window.aether) { window.P = { kind: "desktop", desk: true, call: window.aether.invoke, send: window.aether.send, on: window.aether.on }; }
  else {
    const DEF = { v: 2, clipboard: [], shelf: [], notes: "", todos: [], widgets: {}, chats: [], settings: { character: "eyes", pet: "none", holiday: "dates", snow: 0, t9: true, city: "Москва", lat: 55.7558, lon: 37.6173, model: "cloud", assistantName: "Альтрон", theme: "midnight", voice: "altron", speak: true, opacity: 70, autoCollapse: false } };
    let st; try { st = JSON.parse(localStorage.getItem("aether") || "{}"); } catch { st = {}; }
    st = { ...DEF, ...st, settings: { ...DEF.settings, ...st.settings } };
    const save = () => { try { localStorage.setItem("aether", JSON.stringify(st)); } catch {} };
    const subs = {};
    const emit = (c, d) => (subs[c] || []).forEach((f) => f(d));
    let seq = 0; const wait = {};
    window.__native = (id, ok, data) => { const w = wait[id]; if (!w) return; delete wait[id]; ok ? w[0](data) : w[1](new Error(data)); };
    window.__nativeEvent = (c, d) => emit(c, d);
    const nat = (m, a = {}) => new Promise((res, rej) => { const id = ++seq; wait[id] = [res, rej]; A.call(id, m, JSON.stringify(a)); });
    if (A) Core.setHttp((url, o = {}) => nat("http", { url, method: o.method || "GET", headers: o.headers || {}, body: o.body || "", timeout: o.timeout || 20000 }));
    const cfg = () => ({ model: st.settings.model === "custom" ? "custom" : "cloud", apiUrl: st.settings.apiUrl, apiModel: st.settings.apiModel, apiKey: localStorage.getItem("aether.key") || "" });
    const open = (u) => (A ? nat("open", { url: u }) : window.open(u, "_blank", "noopener"));
    const copy = (t) => (A ? nat("copy", { text: t }) : navigator.clipboard.writeText(t));
    const paste = async () => (A ? nat("paste") : navigator.clipboard.readText());
    const H = {
      init: () => ({ state: st, hasKey: !!localStorage.getItem("aether.key"), version: "2.1.0" }),
      save: (p) => { const { clipboard, ...r } = p; st = { ...st, ...r, settings: { ...st.settings, ...r.settings } }; save(); },
      open, copy, paste,
      "clip:add": (text) => { const item = { id: Date.now(), type: "text", text, at: Date.now() }; st.clipboard = [item, ...st.clipboard.filter((c) => c.text !== text)].slice(0, 80); save(); return st.clipboard; },
      "clip:use": async ({ id }) => { const c = st.clipboard.find((x) => x.id === id); if (c) await copy(c.text); return true; },
      "clip:del": (id) => { st.clipboard = st.clipboard.filter((c) => c.id !== id); save(); return st.clipboard; },
      "clip:pin": (id) => { const c = st.clipboard.find((x) => x.id === id); if (c) c.pin = !c.pin; save(); return st.clipboard; },
      "clip:clear": () => { st.clipboard = st.clipboard.filter((c) => c.pin); save(); return st.clipboard; },
      service: ({ id, q }) => { const s = Core.SERVICES.find((x) => x.id === id); return open(q ? s.search + encodeURIComponent(q) : s.home); },
      models: () => [],
      apikey: (k) => { k ? localStorage.setItem("aether.key", k) : localStorage.removeItem("aether.key"); return !!k; },
      chat: ({ messages }) => Core.chat(cfg(), messages),
      apps: () => (A ? nat("apps") : []),
      launch: (a) => nat("launch", { id: a.id }),
      sysopen: (k) => nat("settings", { k }),
      device: async () => { if (A) return nat("device"); const b = navigator.getBattery ? await navigator.getBattery() : null; return { battery: b ? Math.round(b.level * 100) : -1, charging: b && b.charging, online: navigator.onLine }; },
      torch: () => nat("torch"),
      vol: (a) => nat("vol", a || {}),
      media: ({ c }) => nat("media", { c }),
      listen: () => nat("listen"),
      unlisten: () => nat("unlisten"),
      say: (text) => nat("say", { text, voice: st.settings.voice }),
      hush: () => nat("hush"),
      alarm: (sec) => nat("alarm", { sec }),
      stop: () => {},
      agent: async ({ text, history }) => {
        let steps = Core.parse(text, st.settings.assistantName), say = "";
        try {
          if (!steps) {
            const sys = `Ты — ${st.settings.assistantName}, голосовой ассистент на ${A ? "телефоне Android" : "веб-странице"}. Сейчас ${new Date().toLocaleString("ru-RU")}. Ответь ТОЛЬКО JSON {"say":"краткий ответ полным предложением по-русски без markdown","steps":[]}. Для обычного вопроса steps пустой. Не утверждай, что выполнил действие, без шага. Шаги: {"do":"url","url":"https://..."}, {"do":"search","q":"..."}, {"do":"youtube","q":"..."}, {"do":"timer","sec":300}, {"do":"weather"}, {"do":"time"}, {"do":"todo","text":"..."}` + (A ? `, {"do":"app","name":"название приложения"}, {"do":"torch"}, {"do":"volume","v":50}, {"do":"media","c":"play|pause|next|prev"}, {"do":"settings","k":"wifi|bluetooth|display|sound"}` : "") + `. Если действие недоступно, честно скажи об этом.`;
            const out = await Core.chat(cfg(), [{ role: "system", content: sys }, ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })), { role: "user", content: text }], { json: true });
            const j = Core.parseJson(out); if (!j) return { text: out };
            steps = Array.isArray(j.steps) ? j.steps : []; say = String(j.say || ""); if (!steps.length) return { text: say };
          }
          const done = [];
          for (const s of steps.slice(0, 6)) {
            switch (s.do) {
              case "url": await open(/^https?:/.test(s.url) ? s.url : "https://" + s.url); done.push(`Открыл ${s.name || s.url}.`); break;
              case "search": await open("https://www.google.com/search?q=" + encodeURIComponent(s.q)); done.push(`Ищу: ${s.q}.`); break;
              case "youtube": await open("https://www.youtube.com/results?search_query=" + encodeURIComponent(s.q)); done.push(`Открыл YouTube: ${s.q}.`); break;
              case "app": {
                const k = Core.findApp(s.name), list = await H.apps();
                const qs = [Core.norm(s.name), Core.translit(s.name), k && k.name.toLowerCase()].filter(Boolean);
                const a = list.find((x) => qs.includes(x.n.toLowerCase())) || list.find((x) => qs.some((q) => x.n.toLowerCase().includes(q)));
                if (a) { await H.launch(a); done.push(`Открыл ${a.n}.`); }
                else if (k && k.web) { await open(k.web); done.push(`Открыл ${k.name}.`); }
                else { const site = Core.findSite(s.name); if (site) { await open(site.url); done.push(`Открыл ${site.name}.`); } else throw new Error(`Не нашёл приложение «${s.name}».`); }
                break;
              }
              case "timer": emit("agent", { type: "timer", data: s.sec }); done.push("Таймер запущен."); break;
              case "todo": emit("agent", { type: "todo", data: s.text }); done.push("Добавил в список дел."); break;
              case "time": done.push("Сейчас " + new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) + "."); break;
              case "weather": { const w = (await Core.weather(st.settings.lat, st.settings.lon)).current; done.push(`${st.settings.city}: ${Math.round(w.temperature_2m)}°, ${Core.WX(w.weather_code)[1].toLowerCase()}.`); say = ""; break; }
              case "torch": if (!A) throw 0; done.push((await H.torch()) ? "Включил фонарик." : "Выключил фонарик."); break;
              case "volume": { if (!A) throw 0; const c = (await H.vol()).v; const r = await H.vol({ v: s.mute ? 0 : s.v != null ? s.v : c + (s.d || 0) }); done.push(`Громкость ${r.v} процентов.`); break; }
              case "media": if (!A) throw 0; await H.media({ c: s.c }); done.push("Готово."); break;
              case "settings": if (!A) throw 0; await H.sysopen(s.k); done.push("Открыл настройки."); break;
              case "stop": done.push("Хорошо."); break;
              case "wait": break;
              default: throw 0;
            }
          }
          return { text: say || done.join(" ") || "Готово.", steps: done };
        } catch (e) {
          if (e === 0) return { text: "Это действие доступно только в версии для Windows.", error: true };
          return { text: /fetch|HTTP|Failed/i.test(e.message) ? "Модель сейчас недоступна. Подождите минуту или добавьте свой ключ в настройках." : e.message, error: true };
        }
      }
    };
    window.P = { kind: A ? "android" : "web", desk: false, android: !!A, call: async (c, p) => (H[c] ? H[c](p) : null), send: () => {}, on: (c, f) => (subs[c] = subs[c] || []).push(f) };
  }
  if (window.aether) Core.setHttp((url, opt = {}) => window.aether.invoke("http", { url, opt: { method: opt.method, headers: opt.headers, body: opt.body, timeout: opt.timeout } }));
})();
