/* ---------- BURAYI DÜZENLE ---------- */
const AYARLAR = {
  soru: "Benimle buluşmaya çıkar mısın?",
  // Dolu olursa son ekranda "WhatsApp'tan haber ver" butonu çıkar.
  // Ülke koduyla, boşluksuz: "905xxxxxxxxx". Site herkese açıksa numara da görünür.
  whatsapp: "",
};
const TAKILMALAR = [
  "Evet butonu biraz büyüdü sanki?",
  "Yok yok, kesin büyüyor.",
  "Yanlışlıkla bastın herhalde.",
  "Evet'e basmak artık daha kolay.",
  "Ekranda yer kalmıyor ama.",
];
const GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

const PX = 4; // bir "sanat pikseli" = 4 ekran pikseli
const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const choice = { day: "", time: "" };
let stage = "ask";

/* ---------- Ekranlar ---------- */
function go(next) {
  $(stage).hidden = true;
  stage = next;
  document.body.dataset.stage = next;
  document.querySelectorAll("[data-day]").forEach((el) => (el.textContent = choice.day));
  document.querySelectorAll("[data-time]").forEach((el) => (el.textContent = choice.time));
  $(next).hidden = false;
  (next === "time" ? $("hour") : $(next).querySelector("h1")).focus();
}
document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));

$("question").textContent = AYARLAR.soru;
const FULL_AFTER = 9; // kaç "Hayır"da Evet bütün ekranı kaplar
let noCount = 0;
function growYes() {
  if (!noCount || stage !== "ask") return;
  const yes = $("yes"), slot = $("yesSlot");
  if (!slot.style.height) { // butonun eski yerini koru ki Hayır kaymasın
    slot.style.width = slot.offsetWidth + "px";
    slot.style.height = slot.offsetHeight + "px";
  }
  const from = slot.getBoundingClientRect();
  const p = Math.min(1, noCount / FULL_AFTER), mix = (a, b) => a + (b - a) * p;
  Object.assign(yes.style, {
    position: "fixed",
    left: mix(from.left, PX) + "px",
    top: mix(from.top, PX) + "px",
    width: mix(from.width, innerWidth - 2 * PX) + "px",
    height: mix(from.height, innerHeight - 2 * PX) + "px",
    fontSize: mix(22, Math.min(innerWidth * 0.3, innerHeight * 0.22)) + "px",
  });
}
$("no").addEventListener("click", () => {
  noCount++;
  $("tease").textContent = TAKILMALAR[Math.min(noCount, TAKILMALAR.length) - 1];
  growYes();
});
addEventListener("resize", growYes);
$("yes").addEventListener("click", () => go("day"));

GUNLER.forEach((name) => {
  const b = document.createElement("button");
  b.className = "btn";
  b.textContent = name;
  b.addEventListener("click", () => { choice.day = name; go("time"); });
  $("days").append(b);
});

const hour = $("hour"), minute = $("minute");
[hour, minute].forEach((input) => input.addEventListener("input", () => {
  const digits = input.value.replace(/\D/g, "");
  input.value = digits.slice(0, 2);
  $("timeError").textContent = "";
  if (input === hour && digits.length >= 2) {
    if (digits.length > 2) minute.value = digits.slice(2, 4); // "1930" tek seferde yazılırsa
    minute.focus();
  }
}));
$("timeForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const h = hour.value, m = minute.value || "00";
  if (h === "" || +h > 23 || +m > 59) {
    $("timeError").textContent = h === "" ? "Önce bir saat yaz." : "Böyle bir saat yok. Örnek: 19:30";
    (h === "" || +h > 23 ? hour : minute).focus();
    return;
  }
  choice.time = h.padStart(2, "0") + ":" + m.padStart(2, "0");
  go("check");
  // İnternet çok kötüyse bile burada takılıp kalmasın
  if ($("confirm").disabled && !waitTimer) waitTimer = setTimeout(enableConfirm, 40000);
});

/* ---------- Kutlama ---------- */
const video = $("video"), cat = $("cat");
let catTimer;
// Video, o soruları cevaplarken arkada tamamen iner; inmeden Onayla açılmaz.
function enableConfirm() { $("confirm").disabled = false; $("confirm").textContent = "Onayla"; }
let waitTimer;
fetch("kedi.mp4")
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
  .then((blob) => { video.src = URL.createObjectURL(blob); })
  .catch(() => { video.src = "kedi.mp4"; })
  .finally(() => {
    clearTimeout(waitTimer);
    enableConfirm();
    if (stage === "party") video.play().catch(() => {}); // çok geç indiyse
  });
function startParty() {
  go("party");
  // Telefonlar sesi yalnızca dokunma anında başlatmaya izin verir:
  // müzik hemen, kedi havai fişeklerden sonra gelir.
  if (video.currentTime) video.currentTime = 0;
  video.play().catch(() => {});
  startFireworks();
  catTimer = setTimeout(() => cat.classList.add("show"), 2500);
}
$("confirm").addEventListener("click", startParty);
$("replay").addEventListener("click", startParty);
$("close").addEventListener("click", () => {
  clearTimeout(catTimer);
  video.pause();
  cat.classList.remove("show");
  stopFireworks();
  if (AYARLAR.whatsapp) {
    const text = `Evet! ${choice.day}, saat ${choice.time}. Görüşürüz :)`;
    $("whatsapp").href = `https://wa.me/${AYARLAR.whatsapp}?text=${encodeURIComponent(text)}`;
    $("whatsapp").hidden = false;
  }
  go("end");
});

/* ---------- Yeşil ekranı canlı olarak sil ---------- */
const catCtx = cat.getContext("2d", { willReadFrequently: true });
// Kedinin 1280x720 videoda dolaştığı alan; gerisi boş yeşil
const CROP = { x: 440, y: 20, w: 480, h: 700 };
cat.width = 360; cat.height = 525;
let lastFrame = -1;
function drawCat() {
  if (video.readyState < 2 || video.currentTime === lastFrame) return;
  lastFrame = video.currentTime;
  const w = cat.width, h = cat.height;
  catCtx.drawImage(video, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, w, h);
  const frame = catCtx.getImageData(0, 0, w, h), d = frame.data;
  for (let i = 0; i < d.length; i += 4) {
    const other = Math.max(d[i], d[i + 2]);
    const green = d[i + 1] - other;
    if (green > 0) {
      d[i + 3] = 255 * (1 - Math.min(1, Math.max(0, (green - 20) / 50)));
      d[i + 1] = other; // kenarlardaki yeşil yansımayı al
    }
  }
  catCtx.putImageData(frame, 0, 0);
}

/* ---------- Piksel gökyüzü ve bulutlar ---------- */
const sky = $("sky"), skyCtx = sky.getContext("2d");
const fw = $("fireworks"), fwCtx = fw.getContext("2d");
let W, H;

// Her adımda gün biraz daha batar; kutlama gece olur
const NIGHT = { bands: ["#14123a", "#1b1a4b", "#25235f", "#322c74", "#443887"], cloud: "#6d62ad", shade: "#51468f" };
const SKIES = {
  ask:   { bands: ["#4fb0e6", "#6fc3ee", "#8fd3f3", "#afe2f6", "#cfeff8"], cloud: "#ffffff", shade: "#c4e3f4" },
  day:   { bands: ["#5aa5e0", "#86bce6", "#b5d0e6", "#e6dcd4", "#ffdfb0"], cloud: "#fffaf0", shade: "#f2d3b8" },
  time:  { bands: ["#6a6fc0", "#9a7cc4", "#d088b8", "#f79a9c", "#ffc08a"], cloud: "#ffe9dc", shade: "#eda9ae" },
  check: { bands: ["#3a3580", "#574294", "#8150a0", "#b5639f", "#e88292"], cloud: "#e5b8d8", shade: "#a974b4" },
  party: NIGHT, end: NIGHT,
};
const SHAPES = [
  ["....####......", "..########....", ".##########.##", "##############", "++++##########", ".++++++++++++."],
  ["...###....", ".######.#.", "##########", "+++#######", ".++++++++."],
  [".......####.......", "..###.#######.....", ".##############...", "################.#", "##################", "+++++####++++#####", ".++++++++++++++++."],
  ["..##...", ".#####.", "#######", ".+++++."],
];
const rand = (a, b) => a + Math.random() * (b - a);
let clouds = [], stars = [];

function resize() {
  W = Math.ceil(innerWidth / PX);
  H = Math.ceil(innerHeight / PX);
  for (const c of [sky, fw]) { c.width = W; c.height = H; }
  const count = Math.round(Math.min(70, Math.max(32, (W * H) / 700)));
  clouds = Array.from({ length: count }, (_, i) => ({
    shape: SHAPES[i % SHAPES.length],
    x: rand(-8, W - 6),
    y: ((i + Math.random()) / count) * (H - 6),
    range: rand(10, 34),                 // ne kadar sağa-sola gider
    speed: rand(0.12, 0.32) * (i % 2 ? 1 : -1),
    phase: rand(0, 6.28),
  }));
  stars = Array.from({ length: 60 }, () => [rand(0, W) | 0, rand(0, H) | 0, rand(0, 6.28)]);
}
addEventListener("resize", resize);
resize();

function drawSky(t) {
  const s = SKIES[stage];
  const band = Math.ceil(H / s.bands.length);
  s.bands.forEach((color, i) => {
    skyCtx.fillStyle = color;
    skyCtx.fillRect(0, i * band, W, band);
    // Bantların arasına dama deseni geçiş
    if (i) for (let x = 0; x < W; x += 2) {
      skyCtx.fillRect(x, i * band - 1, 1, 1);
      if (x % 4 === 0) skyCtx.fillRect(x + 1, i * band - 2, 1, 1);
    }
  });
  if (s === NIGHT) {
    skyCtx.fillStyle = "#fff3c4";
    for (const [x, y, p] of stars) if (calm || Math.sin(t * 2 + p) > -0.6) skyCtx.fillRect(x, y, 1, 1);
  }
  for (const c of clouds) {
    const ox = Math.round(c.x + (calm ? 0 : Math.sin(t * c.speed + c.phase) * c.range));
    const oy = Math.round(c.y);
    c.shape.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ".") continue;
        skyCtx.fillStyle = row[x] === "#" ? s.cloud : s.shade;
        skyCtx.fillRect(ox + x, oy + y, 1, 1);
      }
    });
  }
}

/* ---------- Piksel havai fişek ---------- */
const COLORS = ["#ff5d7d", "#ffe27a", "#7df0c8", "#7cc8ff", "#ff9d5c", "#ffffff"];
let rockets = [], sparks = [], partyTime = 0, nextRocket = 0, firing = false;

function startFireworks() {
  rockets = []; sparks = []; partyTime = 0; nextRocket = 0; firing = true;
  // Açılış: basar basmaz birkaç patlama
  for (let i = 0; i < (calm ? 1 : 4); i++) explode(rand(W * 0.15, W * 0.85), rand(H * 0.12, H * 0.6));
}
function stopFireworks() { firing = false; rockets = []; sparks = []; fwCtx.clearRect(0, 0, W, H); }

function explode(x, y) {
  const color = COLORS[(Math.random() * COLORS.length) | 0];
  const heart = Math.random() < 0.35;
  const n = heart ? 44 : 56;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let vx, vy;
    if (heart) {
      vx = 16 * Math.sin(a) ** 3 * 1.7;
      vy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 1.7;
    } else {
      const v = i % 2 ? 34 : 19;
      vx = Math.cos(a) * v; vy = Math.sin(a) * v;
    }
    sparks.push({ x, y, vx, vy, life: rand(1, 1.5), color: heart ? "#ff5d7d" : i % 2 ? color : "#ffffff" });
  }
}
function drawFireworks(dt) {
  if (!firing) return;
  partyTime += dt;
  fwCtx.clearRect(0, 0, W, H);
  if (partyTime > nextRocket) {
    rockets.push({ x: rand(W * 0.1, W * 0.9), y: H, top: rand(H * 0.1, H * 0.45) });
    // Önce yoğun patlama, kedi gelince sakinleşir
    nextRocket = partyTime + (calm ? 2.5 : partyTime < 5 ? rand(0.08, 0.25) : rand(0.8, 1.6));
  }
  rockets = rockets.filter((r) => {
    r.y -= H * 1.1 * dt;
    fwCtx.fillStyle = "#ffe27a";
    fwCtx.fillRect(r.x | 0, r.y | 0, 1, 3);
    if (r.y > r.top) return true;
    explode(r.x, r.y);
    return false;
  });
  sparks = sparks.filter((p) => {
    const drag = 1 - 1.6 * dt;
    p.vx *= drag; p.vy = p.vy * drag + 12 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life > 0.35 || Math.random() < 0.5) {
      fwCtx.fillStyle = p.color;
      const size = p.life > 0.6 ? 2 : 1;
      fwCtx.fillRect(Math.round(p.x), Math.round(p.y), size, size);
    }
    return p.life > 0;
  });
}

/* ---------- Ana döngü ---------- */
let last = 0;
function loop(ms) {
  const t = ms / 1000, dt = Math.min(0.1, t - last);
  last = t;
  drawSky(t);
  drawFireworks(dt);
  if (stage === "party") drawCat();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
