// =========================================================
// Can You Afford a Rabbit? — game.js
// 흐름: 시작 → 환영 → L1 토끼 → L2 집 → L3 쇼핑 → 한 달 후
//       → L4 월간 비용 → L5 병원 → L6 위기 → 결말 → 기사
// =========================================================

// ===== HTML에서 필요한 것들 찾기 =====
const startBtn    = document.getElementById("start-btn");
const titleScreen = document.getElementById("title-screen");
const world       = document.querySelector(".world");
const hud         = document.querySelector(".hud");
const budgetEl    = document.getElementById("budget");
const dialog      = document.querySelector(".dialog");
const who         = document.getElementById("who");
const text        = document.getElementById("text");
const choices     = document.getElementById("choices");
const more        = document.getElementById("more");
const player      = document.getElementById("player");
const npc         = document.getElementById("npc");
const rabbits     = document.querySelectorAll(".rabbit");
const shop        = document.getElementById("shop");
const flash       = document.getElementById("flash");
const squeeze     = document.getElementById("squeeze");
const banner      = document.getElementById("banner");
const endCard     = document.getElementById("end");
const story       = document.getElementById("story");
const hero        = document.getElementById("hero");
const muteBtn     = document.getElementById("mute");

// ===== 플레이어 선택 기록 =====
const game = {
  budget: 1500,   // 지금 가진 돈
  rabbit: "",     // white / brown / spot
  sex: "",        // m / f
  name: "",
  home: "",       // A 펫 가능 아파트 / B 마당 집 / C 몰래 키우기
  fixed: false,   // 중성화 했는지
  event: "",      // L5 사건: preg / gi / dental
  choice: "",     // L6 결말: A / B / C / D
  log: []         // 쓴 돈 기록 [{ label, amount }]
};
let myRabbit = null;   // 고른 토끼 그림

// 아파트에 사는지 (A나 C면 아파트)
function isApt() { return game.home !== "B"; }

// =========================================================
// 효과음 (Web Audio: 소리 파일 없이 브라우저가 직접 만듦)
// =========================================================
let audio;
let muted = false;

function tone(freq, start, dur, type = "square", vol = 0.12) {
  if (muted) return;
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state !== "running") audio.resume();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const t = audio.currentTime + 0.01 + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

const sfx = {
  click: () => tone(784, 0, 0.06, "square", 0.06),
  coin:  () => [988, 1319, 988, 1319, 1568].forEach((f, i) => tone(f, i * 0.1, 0.16)),
  spend: () => { tone(523, 0, 0.1); tone(370, 0.09, 0.18); },
  love:  () => [784, 988, 1175].forEach((f, i) => tone(f, i * 0.08, 0.14, "triangle", 0.1)),
  happy: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.22, "triangle", 0.12)),
  knock: () => [0, 0.18].forEach(t => tone(110, t, 0.12, "triangle", 0.4)),
  siren: () => [0, 1, 2, 3, 4, 5].forEach(i => tone(i % 2 ? 660 : 880, i * 0.22, 0.2, "sawtooth", 0.06)),
  sad:   () => [392, 349, 311, 262].forEach((f, i) => tone(f, i * 0.28, 0.4, "triangle", 0.12)),
  bill:  () => tone(220, 0, 0.12, "square", 0.06)
};

muteBtn.addEventListener("click", function () {
  muted = !muted;
  muteBtn.textContent = muted ? "×" : "♪";
  muteBtn.setAttribute("aria-label", muted ? "Turn sound on" : "Turn sound off");
});

// =========================================================
// 작은 도우미 함수들
// =========================================================
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// 배경 바꾸기: bg("room") → assets/bg-room.png (검은 막으로 부드럽게 전환)
const fade = document.getElementById("fade");
let currentBg = "town";

function bg(name) {
  if (name === currentBg) return;
  currentBg = name;

  world.classList.add("no-move");                                // ⭐ 이동 애니메이션 잠깐 끄기
  setTimeout(() => world.classList.remove("no-move"), 100);      // ⭐ 0.1초 뒤 다시 켜기

  fade.className = "cover";
  world.style.backgroundImage = `url("assets/bg-${name}.png")`;
  void fade.offsetWidth;
  fade.className = "reveal";
}

// 집 배경: 마당 집이면 yard, 아파트면 room
function homeBg() { return game.home === "B" ? "yard" : "room"; }

// 주인공 표정: face("worried")
function face(m) { player.src = `assets/person-${m}.png`; }

// 내 토끼 표정: mood("sad") — 아기들도 같은 표정
function mood(m) {
  myRabbit.src = `assets/rabbit-${game.rabbit}-${m}.png`;
  babies.forEach(b => { b.src = myRabbit.src; });
}

// 그림 보이기/숨기기, 위치 정하기 (엄마 토끼면 아기들도 같이)
function place(el, left) {
  el.hidden = false;
  el.style.left = left + "%";
  if (el === myRabbit) syncBabies();
}
function hide(el) {
  el.hidden = true;
  if (el === myRabbit) syncBabies();
}

// NPC 등장: showNpc("vet")
function showNpc(name, left = 88) {
  npc.src = `assets/npc-${name}.png`;
  place(npc, left);
}

// NPC가 화면 오른쪽 밖에서 걸어 들어오기: await walkIn("landlord", 80)
async function walkIn(name, left = 88, ms = 1200) {
  npc.src = `assets/npc-${name}.png`;
  npc.style.transition = "none";
  npc.style.left = "110%";
  npc.hidden = false;
  void npc.offsetWidth;

  npc.style.transition = `left ${ms}ms ease-out`;
  npc.classList.add("walking");
  npc.style.left = left + "%";
  tone(180, 0, 0.05, "triangle", 0.2);
  tone(180, 0.4, 0.05, "triangle", 0.2);
  tone(180, 0.8, 0.05, "triangle", 0.2);

  await wait(ms);
  npc.classList.remove("walking");
  npc.style.transition = "";
}
// ===== 아기 토끼 =====
let babies = [];

// 아기 n마리 만들기
function addBabies(n = 2) {
  for (let i = 0; i < n; i++) {
    const b = document.createElement("img");
    b.className = "sprite baby";
    b.src = myRabbit.src;               // 엄마와 같은 그림
    b.alt = "";
    world.appendChild(b);
    babies.push(b);
  }
  syncBabies();
}

// 아기들을 엄마 오른쪽에 나란히
function syncBabies() {
  babies.forEach((b, i) => {
    b.hidden = myRabbit.hidden;
        b.style.left = (parseFloat(myRabbit.style.left) + 7 + i * 4) + "%";
  });
}

// 화면 흔들기
function shake() {
  world.classList.remove("shake");
  void world.offsetWidth;            // 애니메이션 다시 시작시키는 요령
  world.classList.add("shake");
}

// 큰 글자 배너: showBanner("BUSTED!")
async function showBanner(msg, calm = false, ms = 1400) {
  banner.textContent = msg;
  banner.className = "show" + (calm ? " calm" : "");
  await wait(ms);
  banner.className = "";
}
// 병원비 경고: 팝업 + 사이렌 + 빨간 깜빡임. 멈출 때는 돌려받은 함수를 부르기
function startAlarm(amount, label) {
  const box = document.createElement("div");
  box.id = "alarm";
  box.innerHTML = `<span class="amt">−${money(amount)}</span><span class="what">${esc(label)}</span>`;
  world.appendChild(box);

  flash.classList.add("loop");          // 화면 빨갛게 깜빡
  shake();
  sfx.siren();
  const siren = setInterval(sfx.siren, 1400);   // 사이렌 반복

  // 멈추는 함수
  return function stop() {
    clearInterval(siren);
    flash.classList.remove("loop");
    box.remove();
  };
}

// 하트가 토끼 위로 뿅
function hearts(el) {
  for (let i = 0; i < 3; i++) {
    const h = document.createElement("span");
    h.className = "heart";
    h.textContent = "♥";
    h.style.left = (parseFloat(el.style.left) + (i - 1) * 2.5) + "%";
    h.style.bottom = "45%";
    h.style.animationDelay = (i * 0.12) + "s";
    world.appendChild(h);
    setTimeout(() => h.remove(), 1500);
  }
}

// 이름 안전하게 넣기 (특수문자 막기)
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// =========================================================
// 돈
// =========================================================
let shown = 0;   // 화면에 보이는 숫자 (애니메이션 중간값)

// 금액 글자: 센트가 있으면 소수점 둘째 자리까지 ($4,660.86)
function money(n) {
  return (n < 0 ? "−$" : "$") + Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
}
function drawBudget(n) {
  budgetEl.textContent = money(n);
  hud.classList.toggle("neg", n < 0);   // 마이너스면 빨간색
}

// 숫자가 to까지 ms 동안 올라가거나 내려가기
function animateBudget(to, ms, ticks = false) {
  const from = shown;
  const t0 = performance.now();
  let lastTick = 0;
  function step(now) {
    const p = Math.min(1, (now - t0) / ms);
        shown = p < 1 ? Math.round(from + (to - from) * p) : to;
    drawBudget(shown);
    if (ticks && now - lastTick > 60) {
      tone(1400 + p * 600, 0, 0.03, "square", 0.05);
      lastTick = now;
    }
    if (p < 1) {
      requestAnimationFrame(step);
    } else {
      budgetEl.classList.add("pop");
      setTimeout(() => budgetEl.classList.remove("pop"), 400);
    }
  }
  requestAnimationFrame(step);
}

// 돈 쓰기: spend(500, "Pet deposit")
function spend(amount, label) {
  game.budget -= amount;
  game.log.push({ label, amount });
  floatText("−" + money(amount), false);
  sfx.spend();
  animateBudget(game.budget, 600);
}

// 환불 (쇼핑에서 − 눌렀을 때)
function refund(amount, label) {
  game.budget += amount;
  const i = game.log.map(x => x.label).lastIndexOf(label);
  if (i >= 0) game.log.splice(i, 1);
  floatText("+" + money(amount), true);
  animateBudget(game.budget, 400);
}

function floatText(msg, plus) {
  const f = document.createElement("span");
  f.className = "float" + (plus ? " plus" : "");
  f.textContent = msg;
  world.appendChild(f);
  setTimeout(() => f.remove(), 1500);
}

// =========================================================
// 대화창: say(대사) / ask(질문, 선택지)
// =========================================================
let typing = null;      // 글자가 타이핑 중이면 "바로 끝내기" 함수가 들어 있음
let waitClick = null;   // 클릭 기다리는 중이면 "다음으로" 함수가 들어 있음

// 이름표 (누가 말하는지)
function setWho(name) {
  who.textContent = name || "";
  who.hidden = !name;
}

// 글자가 한 글자씩 나오기
function typeText(msg) {
  return new Promise(resolve => {
    const chars = [...msg];
    let i = 0;
    text.textContent = "";
    const id = setInterval(() => {
      text.textContent += chars[i] || "";
      i++;
      if (i >= chars.length) finish();
    }, 20);
    function finish() {
      clearInterval(id);
      text.textContent = msg;
      typing = null;
      resolve();
    }
    typing = finish;
  });
}

// 대사 하나 보여주고, 대화창 클릭을 기다리기
async function say(msg, speaker = "") {
  setWho(speaker);
  choices.innerHTML = "";
  await typeText(msg);
  dialog.classList.add("waiting");
  more.hidden = false;
  await new Promise(resolve => { waitClick = resolve; });
  more.hidden = true;
  dialog.classList.remove("waiting");
}

// 질문 + 선택 버튼. 누른 버튼의 value를 돌려줌
async function ask(msg, options, speaker = "") {
  setWho(speaker);
  choices.innerHTML = "";
  await typeText(msg);
  return new Promise(resolve => {
    choices.classList.add("cols");                        // ⭐ 나란히 칸 나누기
    choices.style.setProperty("--n", options.length);     // ⭐ 칸 개수 = 선택지 개수
    options.forEach(opt => {
      const btn = document.createElement("button");
      btn.className = "choice";
      btn.textContent = opt.label;
      btn.addEventListener("click", e => {
        e.stopPropagation();
        sfx.click();
        choices.innerHTML = "";
        choices.classList.remove("cols");                 // ⭐ 다른 장면(쇼핑 등)에 영향 없게 원래대로
        resolve(opt.value);
      });
      choices.appendChild(btn);
    });
  });
}
// 배경 속 영역 클릭으로 고르기. zones: [{ label, value, x, y, w, h }, ...]
function pickZone(msg, zones, speaker = "") {
  setWho(speaker);
  choices.innerHTML = "";
  return typeText(msg).then(() => new Promise(resolve => {
    const els = zones.map(z => {
      const b = document.createElement("button");
      b.className = "zone";
      b.style.left = z.x + "%";
      b.style.top = z.y + "%";
      b.style.width = z.w + "%";
      b.style.height = z.h + "%";
      b.setAttribute("aria-label", z.label.replace("\n", " "));

      const tag = document.createElement("span");
      tag.className = "zone-tag";
      tag.textContent = z.label;
      b.appendChild(tag);

      b.addEventListener("click", e => {
        e.stopPropagation();
        sfx.click();
        els.forEach(x => x.remove());      // 고르면 영역 전부 치우기
        resolve(z.value);
      });
      world.appendChild(b);
      return b;
    });
  }));
}

// 대화창 클릭: 타이핑 중이면 바로 끝내고, 기다리는 중이면 다음으로
dialog.addEventListener("click", function () {
  if (typing) { typing(); return; }
  if (waitClick) {
    const next = waitClick;
    waitClick = null;
    sfx.click();
    next();
  }
});

// =========================================================
// 시작 버튼
// =========================================================
startBtn.addEventListener("click", function () {
  sfx.click();
  titleScreen.style.display = "none";
  hud.style.display = "block";
  dialog.style.display = "block";
  play();
});

// 게임 전체 순서
async function play() {
  await welcome();
  await l1();
  await l2();
  await l3();
  await montage();
  await l4();
  await l5();
  const c = await l6();
  await outcome(c);
  showEnd(c);
}

// =========================================================
// 환영: $1,500 받기
// =========================================================
function moneyRain() {
  for (let i = 0; i < 14; i++) {
    const bag = document.createElement("span");
    bag.className = "bag";
    bag.textContent = "💰";
    bag.style.left = (15 + Math.random() * 32) + "%";
    bag.style.animationDelay = (Math.random() * 0.7) + "s";
    world.appendChild(bag);
    setTimeout(() => bag.remove(), 3000);
  }
}
function spinPlayer() {
  player.classList.add("spin");
  setTimeout(() => player.classList.remove("spin"), 800);
}

async function welcome() {
  setTimeout(() => {
    spinPlayer();
    sfx.coin();
    moneyRain();
    animateBudget(game.budget, 1200, true);   // $0 → $1,500
  }, 300);

  await say("Welcome! Here's $1,500 to start your new life.");
  await say("I know you've always wanted a rabbit.");
  await say("It's time to meet one!");
}

// =========================================================
// L1: 토끼 고르기 → 성별 → 이름
// =========================================================
let pickResolve = null;

rabbits.forEach(r => {
  r.addEventListener("click", () => {
    if (!pickResolve) return;            // 고르는 장면이 아니면 무시
    sfx.love();
    const done = pickResolve;
    pickResolve = null;
    done(r);
  });
});

async function l1() {
  bg("adopt");
  place(rabbits[0], 46);
  place(rabbits[1], 58);
  place(rabbits[2], 70);
  showNpc("staff", 88);

  await say("Hi! These three are all looking for a home.", "Shelter staff");

  // 토끼 클릭 기다리기
  setWho("");
  await typeText("Which rabbit will you adopt? Click one!");
  rabbits.forEach(r => r.classList.add("pickable"));
  const picked = await new Promise(resolve => { pickResolve = resolve; });

  myRabbit = picked;
  game.rabbit = picked.id.replace("rabbit-", "");   // "rabbit-white" → "white"
  rabbits.forEach(r => {
    r.classList.remove("pickable");
    if (r !== picked) r.classList.add("faded");
  });
    spend(50, "Adoption fee");             // 토끼 고르자마자 −$50

    game.sex = await ask("Great choice! The adoption fee is $50. Is your rabbit a boy or a girl?", [
    { label: "♂ Boy",  value: "m" },
    { label: "♀ Girl", value: "f" }
  ], "Shelter staff");

  game.name = await askName();

  sfx.happy();
  hearts(myRabbit);
  await say(`${game.name} is coming home with you!`, "Shelter staff");

  // 정리: 다른 토끼 숨기기
  rabbits.forEach(r => {
    if (r !== myRabbit) hide(r);
    r.classList.remove("faded");
  });
  hide(npc);
}

function askName() {
  setWho("Shelter staff");
  return typeText("What will you name your rabbit?").then(() => new Promise(resolve => {
    choices.innerHTML = "";

    const input = document.createElement("input");
    input.className = "name-input";
    input.placeholder = "Mochi";
    input.maxLength = 12;
    input.setAttribute("aria-label", "Rabbit name");

    const ok = document.createElement("button");
    ok.className = "choice";
    ok.textContent = "OK";

    function done() {
      sfx.click();
      choices.innerHTML = "";
      resolve(input.value.trim() || "Mochi");   // 비워 두면 Mochi
    }
    ok.addEventListener("click", e => { e.stopPropagation(); done(); });
    input.addEventListener("click", e => e.stopPropagation());
    input.addEventListener("keydown", e => { if (e.key === "Enter") done(); });

    choices.appendChild(input);
    choices.appendChild(ok);
    input.focus();
  }));
}

// =========================================================
// L2: 집 고르기
// =========================================================
async function l2() {
  bg("house");
    place(player, 44);
  place(myRabbit, 56);
  face("happy");

  game.home = await ask(`First, you need a place to live. Where will you and ${game.name} live?`, [
    { label: "🏢 Pet-friendly apartment\n$500 deposit", value: "A" },
    { label: "🏡 House with a backyard\n$40 fence",     value: "B" },
    { label: `🤫 No-pets apartment\nHide ${game.name}`, value: "C" }
  ]);

  if (game.home === "A") {
    bg("room");
        await walkIn("landlord", 80);
    spend(500, "Pet deposit");
    await say("Pets are welcome here. I just need a $500 pet deposit.", "Landlord");
    hide(npc);
  }

  if (game.home === "B") {
    bg("yard");
    spend(40, "Fence");
    await say(`A house with a backyard! You buy a little fence so ${game.name} can play outside.`);
  }

  if (game.home === "C") {
    bg("room");
    await say(`It's cheaper, but pets aren't allowed. You'll just have to keep ${game.name} quiet...`);
    sfx.knock();
    await wait(500);
    showNpc("landlord", 80);
    face("shocked");
    shake();
    showBanner("BUSTED!");
    spend(200, "Fine");
    await wait(400);
    spend(500, "Pet deposit");
    await say(`I can hear a rabbit in there. That's a $200 fine, plus a $500 pet deposit if ${game.name} stays.`, "Landlord");
    face("worried");
    hide(npc);
  }

  face("happy");
}

// =========================================================
// L3: 쇼핑
// =========================================================
const SHOP = [
  // 선반 맨 위: 음식 3개
  { name: "Hay",     price: 30, img: "item-hay.png",       x: 9,    y: 81, w: 8.5 },
  { name: "Pellets", price: 20, img: "item-pellets.png",   x: 18,   y: 81, w: 8.5},
  { name: "Greens",  price: 50, img: "item-greens.png",    x: 27,   y: 81, w: 8.5 },
  // 선반 둘째 칸: 용품 4개
  { name: "Cage",    price: 50, img: "item-cage.png",      x: 7.5,  y: 66 },
  { name: "Litter",  price: 30, img: "item-litterbox.png", x: 14.5, y: 66 },
  { name: "Bowl",    price: 10, img: "item-bowl.png",      x: 21.5, y: 66 },
  { name: "Toys",    price: 15, img: "item-toy.png",       x: 28.5, y: 66 }
];

async function l3() {
  bg("shop");
  hide(player);
     place(myRabbit, 42);
  myRabbit.classList.add("still");
  showNpc("clerk", 63);

  await say(`Welcome! Let's get everything ${game.name} needs.`, "Clerk");

  await shopping();

  // 중성화 / 중성화 수술
  const cost = game.sex === "m" ? 250 : 400;
  const word = game.sex === "m" ? "neutering" : "spaying";
  const fix = await ask(`One more thing: vets recommend ${word} rabbits. Book it for ${game.name}?`, [
    { label: `Yes · $${cost}`, value: true },
    { label: "Not now",        value: false }
  ], "Clerk");

  if (fix) {
    game.fixed = true;
    spend(cost, game.sex === "m" ? "Neuter" : "Spay");
  }

  shop.innerHTML = "";
  hide(npc);
    myRabbit.classList.remove("still", "hop-once");   // 쇼핑용 설정 둘 다 떼기
}

function shopping() {
  return new Promise(resolve => {
    const cart = {};

    SHOP.forEach(item => {
      cart[item.name] = 0;

      const el = document.createElement("button");
      el.className = "item";
      el.style.left = item.x + "%";
      el.style.bottom = item.y + "%";
            el.style.width = (item.w || 5.5) + "%";    // w가 있으면 그 크기, 없으면 기본 5.5%
      el.setAttribute("aria-label", `${item.name}, $${item.price}`);

      // 그림 또는 이모지
      if (item.img) {
        const img = document.createElement("img");
        img.src = "assets/" + item.img;
        img.alt = "";
        el.appendChild(img);
      } else {
        const em = document.createElement("span");
        em.className = "emoji";
        em.textContent = item.emoji;
        el.appendChild(em);
      }

      // 수량 배지
      const qty = document.createElement("span");
      qty.className = "qty";
      el.appendChild(qty);

      // 이름표 + 빼기 버튼
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = `${item.name} $${item.price}`;
      const minus = document.createElement("span");
      minus.className = "minus";
      minus.textContent = "−";
      minus.setAttribute("role", "button");
      minus.setAttribute("aria-label", `Remove one ${item.name}`);
      tag.appendChild(minus);
      el.appendChild(tag);

      // 아이템 클릭 → 하나 담기
      el.addEventListener("click", () => {
        cart[item.name]++;
        qty.textContent = "×" + cart[item.name];
        spend(item.price, item.name);
        sfx.love();
        myRabbit.classList.remove("hop-once");
        void myRabbit.offsetWidth;
        myRabbit.classList.add("hop-once");
        hearts(myRabbit);
      });

      // − 클릭 → 하나 빼기
      minus.addEventListener("click", e => {
        e.stopPropagation();
        if (cart[item.name] === 0) return;
        cart[item.name]--;
        qty.textContent = cart[item.name] ? "×" + cart[item.name] : "";
        refund(item.price, item.name);
        sfx.click();
      });

      shop.appendChild(el);
    });

    // 대화창: 설명 + 계산 버튼
    setWho("Clerk");
    typeText("Click items to shop. Done? Check out.").then(() => {
      const btn = document.createElement("button");
      btn.className = "choice";
      btn.textContent = "🧾 Check out";

      btn.addEventListener("click", e => {
        e.stopPropagation();

        // 장바구니가 비어 있으면 못 넘어감
        const count = Object.values(cart).reduce((sum, n) => sum + n, 0);
        if (count === 0) {
          tone(200, 0, 0.15, "square", 0.08);
          text.textContent = `Your cart is empty! ${game.name} will need at least a few things.`;
          btn.classList.remove("nope");
          void btn.offsetWidth;
          btn.classList.add("nope");
          return;
        }

        sfx.click();
        choices.innerHTML = "";
        resolve(cart);
      });

      choices.appendChild(btn);
    });
  });
}

// =========================================================
// 한 달 후: 어두운 막 + 달력 휘리릭 + 뒤에서 걸어 다니기
// =========================================================
async function montage() {
  bg(homeBg());
  place(player, 30);
  place(myRabbit, 45);
  mood("happy");
  face("happy");

  const montageEl = document.getElementById("montage");
  const calDay = document.getElementById("cal-day");
  const label = montageEl.querySelector(".cal-label");

  dialog.style.display = "none";          // 몽타주 동안 대화창 숨기기
  label.classList.remove("show");
  calDay.textContent = "1";
  montageEl.hidden = false;

  player.classList.add("stroll");          // 뒤에서 왔다 갔다
  myRabbit.classList.add("stroll-rabbit");

  await wait(600);

  // DAY 1 → 30: 처음엔 빠르게, 끝으로 갈수록 천천히
  for (let d = 2; d <= 30; d++) {
    calDay.textContent = d;
    calDay.classList.remove("flip");
    void calDay.offsetWidth;
    calDay.classList.add("flip");
    tone(1200 + d * 10, 0, 0.03, "square", 0.05);   // 틱
    await wait(50 + d * 3);
  }

  label.classList.add("show");             // "One month later..."
  sfx.happy();
  await wait(1400);

  // 정리
  montageEl.hidden = true;
  player.classList.remove("stroll");
  myRabbit.classList.remove("stroll-rabbit");
  place(player, 30);
  place(myRabbit, 45);
  dialog.style.display = "block";

  await say(`Time flies. ${game.name} is settling in.`);
}

// =========================================================
// L4: 매달 드는 돈
// =========================================================
const MONTHLY = [
  { name: "Hay",     price: 30, emoji: "🌾" },
  { name: "Veggies", price: 25, emoji: "🥬" },
  { name: "Pellets", price: 10, emoji: "🫘" },
  { name: "Litter",  price: 20, emoji: "🧻" }
];

async function l4() {
  // 마당 집: 사고 발생
  if (!isApt()) {
    bg("yard-damage");                 // 망가진 마당으로 바꾸기
    sfx.siren();
    flash.classList.remove("on");
    void flash.offsetWidth;
    flash.classList.add("on");
    shake();
    face("shocked");
    showBanner("YARD DAMAGE!");
    spend(250, "Yard repair");
    await say(`Oh no! ${game.name} dug under the fence and tore up the yard. Repairs: $250.`);
    face("worried");
    bg("yard");                        // 수리비를 냈으니 원래 마당으로
  }
  const picked = await monthlyShopping();

  if (!picked.includes("Hay")) {
    mood("sad");
    await say(`No hay this month... ${game.name} looks hungry.`);
  } else {
    mood("happy");
    await say(`${game.name} munches happily.`);
  }
  face("happy");
}

function monthlyShopping() {
  return new Promise(resolve => {
    setWho("");
    typeText("Time to restock for the month. What will you buy?").then(() => {
      const on = {};
      choices.innerHTML = "";

      // 아이템 토글 버튼 (처음엔 아무것도 선택 안 됨)
      MONTHLY.forEach(item => {
        on[item.name] = false;
        const btn = document.createElement("button");
        btn.className = "choice toggle";
        btn.textContent = `${item.emoji} ${item.name} · $${item.price}`;
        btn.addEventListener("click", e => {
          e.stopPropagation();
          sfx.click();
          on[item.name] = !on[item.name];
          btn.classList.toggle("on", on[item.name]);
          updateTotal();
        });
        choices.appendChild(btn);
      });

      // 아파트면 펫 월세가 꼭 붙음
      const rent = isApt() ? 75 : 0;
      if (rent) {
        const note = document.createElement("span");
        note.className = "note";
        note.textContent = "+ Pet rent $75 (required)";
        choices.appendChild(note);
      }

      // 결제 버튼
      const pay = document.createElement("button");
      pay.className = "choice";
      choices.appendChild(pay);

      function total() {
        return MONTHLY.filter(x => on[x.name]).reduce((sum, x) => sum + x.price, 0) + rent;
      }
      function updateTotal() { pay.textContent = `Pay $${total()}`; }
      updateTotal();

      pay.addEventListener("click", e => {
        e.stopPropagation();
        sfx.click();
        choices.innerHTML = "";
        if (rent) spend(rent, "Pet rent");
        const supplies = total() - rent;
        if (supplies > 0) setTimeout(() => spend(supplies, "Monthly supplies"), rent ? 350 : 0);
        resolve(MONTHLY.filter(x => on[x.name]).map(x => x.name));
      });
    });
  });
}

// =========================================================
// L5: 갑자기 병원
// =========================================================
async function l5() {
  mood("tired");
  hide(player);
  myRabbit.classList.add("closeup");
  sfx.sad();
  await say(`Wait... something's wrong with ${game.name}.`);

  // 중성화 안 한 암컷이면 임신, 아니면 어금니 또는 GI stasis 중 랜덤
  if (game.sex === "f" && !game.fixed) {
    game.event = "preg";
  } else {
    game.event = Math.random() < 0.5 ? "molar" : "gi";
  }

  bg("vet");
  showNpc("vet", 84);

  const cases = {
    preg: {
      cost: 800,                      // ⚠️ 임시 숫자 (자료 없음)
      label: "Pregnancy exam",
      msg: `Surprise! ${game.name} is pregnant. Babies are on the way, and every one of them will need care too.`
    },
    molar: {
      cost: 1500,                     // 취재 자료: 검진 + 어금니 트리밍 + 엑스레이
      label: "Molar trim",
      msg: `${game.name}'s back teeth have overgrown. A molar trim with an exam and X-ray costs $1,500, and many rabbits need one about twice a year.`
    },
    gi: {
      cost: 4660.86,                  // 취재 자료: 검진, 약, 엑스레이, 초음파, 혈액검사, 몇 시간 입원
      label: "GI stasis care",
      msg: `${game.name} has GI stasis. The gut has slowed down from gas or a small blockage. With the exam, medication, X-ray, ultrasound, blood work and a few hours in the hospital, the bill is $4,660.86.`
    }
  };
  const c = cases[game.event];

    const stopAlarm = startAlarm(c.cost, c.label);   // 경고 시작
  spend(c.cost, c.label);
  await say(c.msg, "Vet");                          // 대화창 누를 때까지 계속 울림
  stopAlarm();                                      // 넘어가면 멈춤

  // 정리: 클로즈업 끄고 의사 퇴장
  myRabbit.classList.remove("closeup");
  hide(npc);

  // 임신이었으면: 집으로 돌아와서 아기 토끼 등장
  if (game.event === "preg") {
    bg(homeBg());
    place(player, 30);
    place(myRabbit, 45);
    mood("happy");
    await wait(1000);
    addBabies(6);
    sfx.love();
    hearts(myRabbit);
    await say(`A few weeks later, ${game.name} has six babies. That's seven rabbits to feed now.`);
  }
}

// =========================================================
// L6: 앞으로 닥칠 비용 (상황에 따라 다르게)
// ✅ = 취재 자료 금액 / ⚠️ = 임시 숫자 (확인 필요)
// =========================================================
function upcomingBills() {
  const bills = [
    { label: "Molar trims this year", amount: 3000 }      // ✅ $1,500 × 2번
  ];

  if (game.event === "gi")   bills.push({ label: "GI stasis flare-up",   amount: 4660.86 });  // ✅
  if (game.event === "preg") bills.push({ label: "Food for 7 rabbits",   amount: 180 },       // ⚠️
                                        { label: "Spay/neuter 6 babies", amount: 1500 });     // ⚠️

  if (isApt()) {
    bills.push({ label: "Moving truck",      amount: 400 },   // ⚠️
               { label: "New pet deposit",   amount: 500 },   // 게임 속 금액
               { label: "Chewed baseboards", amount: 150 });  // ⚠️
  } else {
    bills.push({ label: "Fence repair (again)", amount: 120 }); // ⚠️
  }

  bills.push({ label: "Abscess surgery (if it comes back)", amount: 3200 });  // ✅

  return bills.slice(0, 9);
}

// =========================================================
// L6: 위기 → 어두워지며 청구서 → 마지막 선택
// =========================================================
async function l6() {
  bg(homeBg());
  place(player, 30);
  place(myRabbit, 45);
  face("happy");
  mood("happy");

  // ① 평화로운 시간: 같이 뛰어놀기
  player.classList.add("stroll");
  myRabbit.classList.add("stroll-rabbit");
  await say(`A few calm weeks go by. You and ${game.name} play together every day.`);
  player.classList.remove("stroll");
  myRabbit.classList.remove("stroll-rabbit");
  place(player, 30);
  place(myRabbit, 45);
  await wait(500);

  if (isApt()) {
    // 아파트: 집주인 통보
    face("worried");
    sfx.knock();
    await wait(400);
    showNpc("landlord", 80);
    await say("A neighbor complained about the rabbit. Starting next month, this building is pet-free.", "Landlord");
    showBanner("NO PETS");
    hide(npc);
  } else {
    // 마당 집: ② 이상 신호 → 병원
    const blockage = game.event === "gi";

    mood("tired");
    myRabbit.classList.add("sick-spin");     // 토끼 빙글빙글
    await wait(800);
    face("shocked");
    player.classList.add("tremble");         // 주인공 덜덜
    sfx.sad();
    if (blockage) {
      await say(`Suddenly ${game.name} goes quiet and keeps turning in slow circles. The belly is hard and swollen.`);
    } else {
      await say(`Suddenly ${game.name} goes quiet and keeps turning in slow circles. There's a hard lump on the jaw.`);
    }
    myRabbit.classList.remove("sick-spin");
    player.classList.remove("tremble");

    bg("vet");
    showNpc("vet", 84);

    const cost  = blockage ? 12000 : 3200;
    const label = blockage ? "Blockage surgery" : "Abscess surgery";
    const msg   = blockage
      ? `It's a large blockage in the gut. ${game.name} needs surgery and three nights in the emergency ward. With exams, medication, X-ray, ultrasound and blood work, the bill is $12,000.`
      : `It's an abscess, and it has to be removed surgically. With the exam, X-ray, surgery, bacterial testing and medication, the bill is $3,200.`;

    const stopAlarm = startAlarm(cost, label);
    spend(cost, label);
    await say(msg, "Vet");
    stopAlarm();

    hide(npc);
    bg("yard");
  }

  // 어두워지기 + 청구서 쌓이기
  face("sad");
  mood("sad");
  squeeze.classList.add("on");
  sfx.sad();

  const stackEl = document.createElement("div");
  stackEl.id = "billstack";
  world.appendChild(stackEl);

    // 글자가 긴(= 박스가 큰) 청구서부터 떨어지게 정렬 → 피라미드처럼 안정적으로 쌓임
  const billText = x => `−${money(x.amount)} ${x.label}`;
  const stack = upcomingBills().sort((a, b) => billText(b).length - billText(a).length);
  for (let i = 0; i < stack.length; i++) {
    const b = document.createElement("span");
    b.className = "bill";
        b.textContent = billText(stack[i]);
    stackEl.appendChild(b);

    await wait(300);
    tone(90, 0, 0.25, "triangle", 0.35);
    world.classList.remove("thump");
    void world.offsetWidth;
    world.classList.add("thump");
    await wait(180);
  }
  await wait(700);

  game.choice = await ask(`And the bills keep coming. ${game.name} needs more than you can give right now. What will you do?`, [
    { label: `A · Keep ${game.name}`, value: "A" },
    { label: "B · Shelter",           value: "B" },
    { label: "C · Rehome",            value: "C" },
    { label: "D · Leave outside",     value: "D" }
  ]);

  stackEl.remove();
  squeeze.classList.remove("on");
  return game.choice;
}

// =========================================================
// 결말
// =========================================================
async function outcome(c) {
  if (c === "A") {
    bg(homeBg());
    place(player, 30);
    place(myRabbit, 45);
    mood("happy");
    face("worried");
    if (isApt()) {
      await say(`You keep ${game.name}. Now you have to find another pet-friendly place, and pay another deposit.`);
    } else {
      await say(`You keep ${game.name} and pay for the surgery. Your savings are gone.`);
    }
  }

  if (c === "B") {
    bg("rain");
    place(player, 30);
    place(myRabbit, 52);
    mood("sad");
    face("sad");
    showNpc("staff", 80);
    await say(`You bring ${game.name} back to the shelter.`);
    await say("We'll do our best to find a new home.", "Shelter staff");
  }

  if (c === "C") {
    bg("shelter");
    place(player, 30);
    place(myRabbit, 55);
    mood("happy");
    face("sad");
    showNpc("adopter", 75);
    await say(`Someone you know agrees to take ${game.name}.`);
    await say(`I'll take good care of ${game.name}.`, "New owner");
  }

  if (c === "D") {
    bg("night");
    hide(player);
    hide(npc);
    place(myRabbit, 50);
    mood("sad");
    sfx.sad();
    await say(`You leave ${game.name} outside at night.`);
    await say("Pet rabbits don't know how to survive outdoors on their own.");
  }

  hide(npc);
}

function showEnd(c) {
  const spent = game.log.reduce((sum, x) => sum + x.amount, 0);

  // 비싼 순서로 상위 4개
  const top = [...game.log].sort((a, b) => b.amount - a.amount).slice(0, 4);

  const titles = {
    A: `You kept ${game.name}`,
    B: `You surrendered ${game.name}`,
    C: `You rehomed ${game.name}`,
    D: `You abandoned ${game.name}`
  };

  endCard.innerHTML = `
    <h2>${esc(titles[c])}</h2>
    <p class="total">You spent ${money(spent)} in two months.<br>Budget left: ${money(game.budget)}</p>
    <ul>${top.map(x => `<li>${esc(x.label)}: ${money(x.amount)}</li>`).join("")}</ul>
        <ul>${top.map(x => `<li>${esc(x.label)}: ${money(x.amount)}</li>`).join("")}</ul>
    <p class="source">Vet cost estimates: House Rabbit Society. Other costs are estimates for this game.</p>
    <div class="buttons">
      <button class="choice" id="read-btn">Our reported story starts here ↓</button>
      <button class="choice ghost" id="again-btn">Play again</button>
    </div>
  `;
  endCard.hidden = false;
  dialog.style.display = "none";

  document.getElementById("again-btn").addEventListener("click", () => location.reload());
  document.getElementById("read-btn").addEventListener("click", () => {
    sfx.click();
    // A·C: 행복한 토끼 + 슬픈 토끼 / B·D: 슬픈 토끼 둘
    const other = ["white", "brown", "spot"].find(x => x !== game.rabbit);
    const own = c === "A" || c === "C";
    hero.innerHTML = `
      <img src="assets/rabbit-${game.rabbit}-${own ? "happy" : "sad"}.png" alt="">
      <img src="assets/rabbit-${other}-sad.png" alt="">
    `;
    story.hidden = false;
    document.body.classList.add("reading");
    story.scrollIntoView({ behavior: "smooth" });
  });
}
