// ===== ① HTML에서 필요한 것들 찾기 =====
const startBtn = document.getElementById("start-btn");
const titleScreen = document.getElementById("title-screen");
const text = document.getElementById("text");
const dialog = document.querySelector(".dialog");
const hud = document.querySelector(".hud");
const budgetEl = document.getElementById("budget");          // 금액 칸
const world = document.querySelector(".world");
const player = document.getElementById("player");
const choices = document.getElementById("choices");          // 선택 버튼 상자
const rabbits = document.querySelectorAll(".rabbit");        // 토끼 세 마리 (목록)

// ===== 지금 장면 + 플레이어 선택 기록 =====
let scene = "title";
const game = {
  budget: 1500,   // 지금 가진 돈
  rabbit: "",     // white / brown / spot
  sex: "",        // m / f
  name: ""
};

// ===== 환영 장면 대사 =====
const lines = [
  "Welcome! Here's $1,500 to start your new life.",
  "I Know you've always wanted a rabbit.",
  "It's time to meet one!"
];
let lineIndex = 0;

// ===== 효과음 =====
let audio;
function tone(freq, start, dur) {
  if (!audio) audio = new AudioContext();
  const osc = audio.createOscillator();
  const vol = audio.createGain();
  const t = audio.currentTime + start;
  osc.type = "square";
  osc.frequency.value = freq;
  vol.gain.setValueAtTime(0.15, t);
  vol.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(vol);
  vol.connect(audio.destination);
  osc.start(t);
  osc.stop(t + dur);
}
function clickSound() { tone(784, 0, 0.08); }
function coinSound() {
  [988, 1319, 988, 1319, 1568].forEach(function (freq, i) {
    tone(freq, i * 0.1, 0.16);
  });
}

// ===== 돈자루 쏟아지기 =====
function moneyRain() {
  for (let i = 0; i < 14; i++) {
    const bag = document.createElement("span");
    bag.className = "bag";
    bag.textContent = "💰";
    bag.style.left = (15 + Math.random() * 32) + "%";
    bag.style.animationDelay = (Math.random() * 0.7) + "s";
    world.appendChild(bag);
    setTimeout(function () { bag.remove(); }, 3000);
  }
}

// ===== 캐릭터 한 바퀴 =====
function spinPlayer() {
  player.classList.add("spin");
  setTimeout(function () { player.classList.remove("spin"); }, 800);
}

// ===== 금액 카운트업: from에서 to까지, ms 동안 =====
function countUp(from, to, ms) {
  const startTime = performance.now();
  let lastTick = 0;

  function step(now) {
    const progress = Math.min(1, (now - startTime) / ms);    // 0 → 1
    const value = Math.round(from + (to - from) * progress);
    budgetEl.textContent = "$" + value.toLocaleString("en-US");

    if (now - lastTick > 60) {                 // 0.06초마다 틱
      tone(1400 + progress * 600, 0, 0.03);
      lastTick = now;
    }

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      budgetEl.classList.add("pop");           // 다 오르면 뿅
      setTimeout(function () { budgetEl.classList.remove("pop"); }, 400);
    }
  }
  requestAnimationFrame(step);
}

// ===== 선택 버튼 도우미 =====
// options: [{ label: "버튼 글자", value: "저장할 값" }, ...]
function showChoices(options, onPick) {
  choices.innerHTML = "";
  options.forEach(function (opt) {
    const btn = document.createElement("button");
    btn.className = "choice";
    btn.textContent = opt.label;
    btn.addEventListener("click", function (event) {
      event.stopPropagation();
      clickSound();
      choices.innerHTML = "";
      onPick(opt.value);
    });
    choices.appendChild(btn);
  });
}

// ===== ② 시작 버튼 =====
startBtn.addEventListener("click", function () {
  clickSound();
  scene = "welcome";
  titleScreen.style.display = "none";
  hud.style.display = "block";
  dialog.style.display = "block";
  text.textContent = lines[lineIndex];

  setTimeout(function () {
    spinPlayer();
    coinSound();
    moneyRain();
    countUp(0, game.budget, 1200);   // 1.2초 동안 0 → 1,500
  }, 300);
});

// ===== ③ 대화창 클릭: 환영 장면에서만 대사 넘기기 =====
dialog.addEventListener("click", function () {
  if (scene !== "welcome") return;

  clickSound();
  if (lineIndex < lines.length - 1) {
    lineIndex = lineIndex + 1;
    text.textContent = lines[lineIndex];
  } else {
    goToL1();
  }
});

// ===== L1: 토끼 고르기 =====
function goToL1() {
  scene = "l1";
  world.style.backgroundImage = 'url("assets/bg-adopt.png")';
  text.textContent = "Which rabbit will you adopt? Click one!";
  rabbits.forEach(function (r) { r.classList.add("pickable"); });
}

rabbits.forEach(function (r) {
  r.addEventListener("click", function () {
    if (scene !== "l1" || game.rabbit) return;

    clickSound();
    game.rabbit = r.id.replace("rabbit-", "");   // "rabbit-white" → "white"

    rabbits.forEach(function (other) {
      other.classList.remove("pickable");
      if (other !== r) other.classList.add("faded");
    });

    askSex();
  });
});

// ===== L1: 성별 고르기 =====
function askSex() {
  text.textContent = "Great choice! Is your rabbit a boy or a girl?";
  showChoices(
    [
      { label: "♂ Boy",  value: "m" },
      { label: "♀ Girl", value: "f" }
    ],
    function (value) {
      game.sex = value;
      askName();
    }
  );
}

// ===== L1: 이름 짓기 =====
function askName() {
  text.textContent = "What will you name your rabbit?";
  choices.innerHTML = "";

  const input = document.createElement("input");
  input.className = "name-input";
  input.placeholder = "Mochi";
  input.maxLength = 12;

  const ok = document.createElement("button");
  ok.className = "choice";
  ok.textContent = "OK";

  function done() {
    game.name = input.value.trim() || "Mochi";
    choices.innerHTML = "";
    clickSound();
    text.textContent = `${game.name} is coming home with you!`;
    scene = "l1-done";
    console.log(game);   // 콘솔에서 선택 기록 확인용
  }

  ok.addEventListener("click", function (event) { event.stopPropagation(); done(); });
  input.addEventListener("click", function (event) { event.stopPropagation(); });
  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter") done();
  });

  choices.appendChild(input);
  choices.appendChild(ok);
  input.focus();
}