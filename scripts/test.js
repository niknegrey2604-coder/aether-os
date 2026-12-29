const C = require("../renderer/core.js");
const { rank } = require("../electron/agent.js");
const cases = [
  "ссора мыши переведи в центр экрана", "у ссор мыши нажми в вела женить или", "основе сейчас знаешь какой сайт открой мне сайт г рог точка ком", "узор вправо",
  "ссора мыши войти в приложение телеграмм", "открой телеграм мышкой", "открой сайт grok.com", "открой грок точка ком", "зайди в сайт grok.com", "включи сайт грок точка ком", "Зайти в Яндекс и включи сайт Грок точка ком", "переведи экран на английский", "открой фотошоп",
  "включи на ютубе beautiful ones suede", "найди ролик на ютубе котики", "переведи курсор в левый верхний угол", "нажми на кнопку сохранить",
  "прокрути вниз", "напиши привет мир", "поставь громкость на пятьдесят", "сделай потише", "поставь таймер на 5 минут",
  "какая погода", "что на экране", "сверни окно", "пауза", "открой дискорд", "зайди в телеграм", "открой калькулятор",
  "кликни", "двойной клик", "нажми на первую ссылку", "переведи курсор на кнопку закрыть", "загугли рецепт борща",
  "напиши мне стих про зиму", "расскажи анекдот", "выключи звук", "яркость на 40", "сделай скриншот", "который час",
  "открой новую вкладку", "вернись назад", "покажи рабочий стол", "запусти спотифай", "открой вк", "войди в телеграмм"
];
for (const c of cases) console.log((C.parse(c) ? JSON.stringify(C.parse(c)) : "—").padEnd(78), c);
console.log("calc", C.calc("2+2*2"), C.calc("(10+5)/3"), C.calc("2**8"), C.calc("привет"));
console.log("dom", JSON.stringify(C.domain("открой г рог точка ком")), JSON.stringify(C.domain("сайт suede точка ком")));
console.log("rank", rank("закрыть", [{ n: "Закрыть", t: "Button" }, { n: "Сохранить документ", t: "Button" }, { n: "Close", t: "Button" }]).slice(0, 2));
console.log("rank2", rank("первая ссылка", [{ n: "Видео про котиков", t: "Hyperlink", y: 300, h: 40 }])[0]);
console.log("fix", C.fixText("превет севодня"), C.suggest("муз"));
new Function(require("fs").readFileSync("renderer/app.js", "utf8"));
new Function(require("fs").readFileSync("renderer/views.js", "utf8"));
new Function(require("fs").readFileSync("renderer/orb.js", "utf8"));
new Function(require("fs").readFileSync("renderer/voice.js", "utf8"));
new Function(require("fs").readFileSync("renderer/platform.js", "utf8"));
new Function(require("fs").readFileSync("renderer/chars.js", "utf8"));
console.log("syntax ok");
