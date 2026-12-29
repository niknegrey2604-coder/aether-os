(function () {
  const eyes = (y = 34, dx = 9, r = 5.2, c = "#fff", p = "#15161c") => [-1, 1].map((s) => `<g class="ceye"><ellipse cx="${32 + s * dx}" cy="${y}" rx="${r}" ry="${r * 1.12}" fill="${c}"/><g class="pupil"><circle cx="${32 + s * dx}" cy="${y}" r="${r * 0.58}" fill="${p}"/><circle cx="${32 + s * dx + r * 0.2}" cy="${y - r * 0.22}" r="${r * 0.2}" fill="#fff"/></g></g>`).join("");
  const head = (c, rx = 22, ry = 19, y = 36) => `<ellipse cx="32" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
  const ears = (c, i) => `<path d="M12 30 L13 10 L28 20Z M52 30 L51 10 L36 20Z" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/><path d="M16 24 L16 15 L23 20Z M48 24 L48 15 L41 20Z" fill="${i}"/>`;
  const round = (c, i, y = 20, r = 8) => `<circle cx="15" cy="${y}" r="${r}" fill="${c}"/><circle cx="49" cy="${y}" r="${r}" fill="${c}"/><circle cx="15" cy="${y}" r="${r / 2}" fill="${i}"/><circle cx="49" cy="${y}" r="${r / 2}" fill="${i}"/>`;
  const smile = (y = 44, c = "#2a1a14") => `<path d="M27 ${y} q2.5 3.5 5 0 q2.5 3.5 5 0" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
  const nose = (c = "#2a1a14", y = 41) => `<ellipse cx="32" cy="${y}" rx="3" ry="2.2" fill="${c}"/>`;
  const blush = `<ellipse cx="17" cy="42" rx="4" ry="2.5" fill="#ff7a9a" opacity=".5"/><ellipse cx="47" cy="42" rx="4" ry="2.5" fill="#ff7a9a" opacity=".5"/>`;
  const hat = `<g class="hat"><path d="M14 22 Q24 2 46 8 Q54 10 54 20 L50 22Z" fill="#e8323c"/><rect x="11" y="18" width="42" height="8" rx="4" fill="#fff"/><circle cx="55" cy="20" r="4.5" fill="#fff"/></g>`;

  const C = {
    none: ["Без персонажа", ""],
    eyes: ["Глазки", `<g class="pupil big"><g class="ceye"><rect x="15" y="18" width="12" height="28" rx="6" fill="#fff"/><rect x="37" y="18" width="12" height="28" rx="6" fill="#fff"/></g></g>`],
    cat: ["Котик", ears("#f59a3c", "#ffc9a8") + head("#f59a3c") + `<ellipse cx="32" cy="45" rx="11" ry="8" fill="#ffe2c4"/>` + eyes(34, 9, 5.4, "#e9ffd0") + nose("#e8607a") + smile(44) + hat],
    fox: ["Лиса", ears("#ee6a24", "#3a2018") + head("#ee6a24") + `<path d="M10 38 Q22 40 32 50 Q42 40 54 38 Q48 56 32 56 Q16 56 10 38Z" fill="#fff4ea"/>` + eyes(34) + nose("#2a1a14", 46) + hat],
    frog: ["Лягушка", `<circle cx="20" cy="24" r="10" fill="#5cc85a"/><circle cx="44" cy="24" r="10" fill="#5cc85a"/>` + head("#5cc85a", 24, 16, 40) + eyes(24, 12, 6.5) + `<path d="M18 42 Q32 52 46 42" fill="none" stroke="#1f5a24" stroke-width="2.5" stroke-linecap="round"/>` + blush],
    panda: ["Панда", round("#222", "#444") + head("#f6f6f6") + `<ellipse cx="22" cy="35" rx="8" ry="9" fill="#222" transform="rotate(20 22 35)"/><ellipse cx="42" cy="35" rx="8" ry="9" fill="#222" transform="rotate(-20 42 35)"/>` + eyes(35, 10, 4.2) + nose("#222", 44) + smile(47) + hat],
    penguin: ["Пингвин", head("#2c3e5c", 22, 21) + `<ellipse cx="32" cy="39" rx="16" ry="15" fill="#fff"/>` + eyes(35, 7, 4.6, "#fff") + `<path d="M27 42 L37 42 L32 48Z" fill="#ffa62b" stroke="#ffa62b" stroke-width="2" stroke-linejoin="round"/>` + hat],
    robot: ["Робот", `<path d="M32 18 V9" stroke="#9fb3c8" stroke-width="3"/><circle cx="32" cy="8" r="4" fill="#ff5a5a"/><rect x="9" y="17" width="46" height="38" rx="11" fill="#b8c7d9"/><rect x="14" y="24" width="36" height="22" rx="7" fill="#16202e"/>` + eyes(35, 9, 5, "#5ef2ff", "#0b6b8a")],
    ghost: ["Призрак", `<path d="M12 56 V30 A20 20 0 0 1 52 30 V56 l-6.7-5 -6.7 5 -6.6-5 -6.6 5 -6.7-5Z" fill="#eef0ff"/>` + eyes(31, 8, 5.5, "#2a2c44", "#2a2c44") + blush],
    shroom: ["Грибок", `<rect x="17" y="28" width="30" height="28" rx="12" fill="#ffe9cf"/><path d="M6 32 A26 22 0 0 1 58 32Z" fill="#e8433a"/><circle cx="20" cy="23" r="4" fill="#fff"/><circle cx="34" cy="17" r="4.5" fill="#fff"/><circle cx="46" cy="25" r="3.5" fill="#fff"/>` + eyes(41, 7, 4.2) + smile(49)],
    slime: ["Слайм", `<path d="M8 52 Q6 40 20 26 Q32 8 44 26 Q58 40 56 52 Q32 60 8 52Z" fill="#45b8ff"/><ellipse cx="24" cy="28" rx="5" ry="3" fill="#fff" opacity=".6" transform="rotate(-35 24 28)"/>` + eyes(40, 9, 5) + smile(48, "#0b3d66")],
    owl: ["Сова", ears("#8a5a3c", "#c79a70") + head("#8a5a3c") + `<circle cx="22" cy="34" r="10" fill="#f3dcc0"/><circle cx="42" cy="34" r="10" fill="#f3dcc0"/>` + eyes(34, 10, 6.5, "#ffd23f") + `<path d="M29 42 L35 42 L32 48Z" fill="#ff9f1c"/>`],
    bunny: ["Зайчик", `<ellipse cx="23" cy="16" rx="6" ry="14" fill="#f4eef8"/><ellipse cx="41" cy="16" rx="6" ry="14" fill="#f4eef8"/><ellipse cx="23" cy="16" rx="2.5" ry="9" fill="#ffb3c7"/><ellipse cx="41" cy="16" rx="2.5" ry="9" fill="#ffb3c7"/>` + head("#f4eef8", 20, 17, 40) + eyes(38, 8, 4.6, "#3a2a40", "#3a2a40") + nose("#ff7a9a", 45) + smile(48)],
    bear: ["Мишка", round("#a8703f", "#e0b088") + head("#a8703f") + `<ellipse cx="32" cy="45" rx="10" ry="8" fill="#e8c09a"/>` + eyes(33) + nose("#2a1a14", 42) + smile(46) + hat],
    dragon: ["Дракончик", `<path d="M18 22 L14 6 L27 18Z M46 22 L50 6 L37 18Z" fill="#ffe08a"/>` + head("#9b6bff") + `<ellipse cx="32" cy="46" rx="13" ry="8" fill="#c9b0ff"/>` + eyes(33, 10, 5.4, "#fff6b0") + `<circle cx="28" cy="45" r="1.8" fill="#4a2a90"/><circle cx="36" cy="45" r="1.8" fill="#4a2a90"/>`],
    duck: ["Утёнок", head("#ffd23f") + eyes(32) + `<ellipse cx="32" cy="44" rx="10" ry="5" fill="#ff8a1c"/>` + blush],
    alien: ["Пришелец", `<path d="M10 30 A22 20 0 0 1 54 30 Q52 48 32 57 Q12 48 10 30Z" fill="#8be36b"/>` + eyes(34, 10, 7, "#101820", "#101820") + `<path d="M28 48 h8" stroke="#2a5a20" stroke-width="2" stroke-linecap="round"/>`],
    snowman: ["Снеговик", head("#f4f8ff", 20, 19, 38) + `<rect x="16" y="20" width="32" height="5" rx="2" fill="#2b2f3a"/><rect x="21" y="6" width="22" height="16" rx="2" fill="#2b2f3a"/><rect x="21" y="16" width="22" height="4" fill="#e8323c"/>` + eyes(36, 8, 4, "#2b2f3a", "#2b2f3a") + `<path d="M31 41 L44 44 L31 46Z" fill="#ff8a1c"/>`],
    santa: ["Дед Мороз", head("#ffd2b0") + `<path d="M10 38 Q14 62 32 62 Q50 62 54 38 Q44 46 32 44 Q20 46 10 38Z" fill="#fff"/>` + eyes(34, 8, 4.4) + `<circle cx="32" cy="42" r="4" fill="#ff8a80"/>` + hat.replace('class="hat"', "")],
    bullfinch: ["Снегирь", head("#ff5a4e") + `<path d="M10 34 A22 19 0 0 1 54 34 Q32 28 10 34Z" fill="#22252e"/>` + eyes(35, 9, 4.6) + `<path d="M28 42 L36 42 L32 47Z" fill="#22252e"/>`],
    ginger: ["Пряник", head("#b8703a", 21, 20) + `<path d="M16 26 q4-5 8 0 q4 5 8 0 q4-5 8 0 q4 5 8 0" fill="none" stroke="#fff" stroke-width="2"/>` + eyes(36) + smile(46, "#fff")],
    deer: ["Олень", `<path d="M22 22 L16 6 M18 13 L10 10 M42 22 L48 6 M46 13 L54 10" stroke="#e8c9a0" stroke-width="3.5" stroke-linecap="round"/>` + head("#9a6440") + eyes(34) + `<circle cx="32" cy="45" r="5" fill="#ff3b3b"/>`]
  };
  const P = {
    none: ["Нет"],
    coal: ["Уголёк", "#4a4d5a", "cat", "#ff5a5a"], mandarin: ["Мандарин", "#f59a3c", "cat", "#4aa8ff"], plombir: ["Пломбир", "#f2f2f7", "cat", "#ff8fb1"],
    bagel: ["Бублик", "#d9a066", "dog", "#ff5a5a"], banana: ["Банан", "#a8703f", "monkey", "#ffd23f"], topty: ["Топтыжка", "#7a5236", "bear", "#5cc85a"]
  };
  function char(id) { const c = C[id] || C.eyes; return c[1] ? `<svg class="char" viewBox="0 0 64 64">${c[1]}</svg>` : ""; }
  function pet(id) {
    const p = P[id]; if (!p || !p[1]) return "";
    const [, c, k, s] = p;
    const face = k === "monkey" ? "#f0c9a0" : k === "dog" ? "#f6e2c8" : c;
    const top = k === "cat" ? ears(c, "#ffb3c7") : k === "dog" ? "" : round(c, face, k === "monkey" ? 34 : 20, 9);
    const tail = k === "bear" ? "" : `<path class="tail" d="M46 88 Q70 84 64 62" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`;
    return `<svg class="pet" viewBox="-6 0 80 100">${tail}<g class="pbody"><ellipse cx="32" cy="76" rx="17" ry="18" fill="${c}"/><ellipse cx="32" cy="80" rx="9" ry="11" fill="#fff" opacity=".25"/><ellipse class="leg l" cx="23" cy="93" rx="7" ry="5" fill="${c}"/><ellipse class="leg r" cx="41" cy="93" rx="7" ry="5" fill="${c}"/></g>
    <g class="phead">${top}${head(c)}${k === "monkey" ? `<ellipse cx="32" cy="39" rx="16" ry="13" fill="${face}"/>` : ""}${k === "dog" ? `<ellipse cx="32" cy="45" rx="11" ry="8" fill="${face}"/><ellipse cx="12" cy="34" rx="7" ry="14" fill="#8a5a30"/><ellipse cx="52" cy="34" rx="7" ry="14" fill="#8a5a30"/>` : ""}${k === "bear" ? `<ellipse cx="32" cy="45" rx="10" ry="8" fill="#c79a70"/>` : ""}${eyes(34, 9, 5)}${nose()}${smile(45)}</g><rect x="17" y="54" width="30" height="7" rx="3.5" fill="${s}"/><rect x="36" y="56" width="7" height="14" rx="3" fill="${s}"/></svg>`;
  }
  window.Chars = { C, P, char, pet };
})();
