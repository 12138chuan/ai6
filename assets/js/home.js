/* 首页壁纸轮播：六张照片，自动切换 + 手动控制 */
(function () {
  const slides = Array.from(document.querySelectorAll(".wall-slide"));
  const dotsBox = document.getElementById("wallDots");
  const now = document.getElementById("wallNow");
  const prev = document.getElementById("wallPrev");
  const next = document.getElementById("wallNext");
  if (!slides.length) return;

  let index = 0;
  let timer = null;
  const INTERVAL = 7000;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const dots = slides.map((_, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", "第 " + (i + 1) + " 张壁纸");
    b.addEventListener("click", () => go(i, true));
    dotsBox.appendChild(b);
    return b;
  });

  function render() {
    slides.forEach((s, i) => s.classList.toggle("is-on", i === index));
    dots.forEach((d, i) => d.classList.toggle("is-on", i === index));
    now.textContent = String(index + 1).padStart(2, "0");
  }

  function go(i, manual) {
    index = (i + slides.length) % slides.length;
    render();
    if (manual) restart();
  }

  function start() {
    if (reduce) return;
    stop();
    timer = setInterval(() => go(index + 1), INTERVAL);
  }
  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }
  function restart() {
    stop();
    start();
  }

  prev && prev.addEventListener("click", () => go(index - 1, true));
  next && next.addEventListener("click", () => go(index + 1, true));

  document.addEventListener("visibilitychange", () => {
    document.hidden ? stop() : start();
  });

  // 悬停在介绍面板上时暂停，移开继续
  const intro = document.querySelector(".intro");
  if (intro) {
    intro.addEventListener("mouseenter", stop);
    intro.addEventListener("mouseleave", start);
  }

  render();
  start();
})();

/* 首页背景音乐：Gymnopédie No. 1（Kevin MacLeod · CC BY 4.0） */
(function () {
  const box = document.getElementById("bgm");
  const audio = document.getElementById("bgmAudio");
  const btn = document.getElementById("bgmToggle");
  const action = document.getElementById("bgmAction");
  if (!box || !audio || !btn) return;

  audio.volume = 0.5;

  function refresh() {
    const playing = !audio.paused && !audio.ended && !audio.error;
    box.classList.toggle("is-playing", playing);
    btn.setAttribute("aria-pressed", playing ? "true" : "false");
    btn.setAttribute("aria-label", playing ? "暂停背景音乐：Gymnopédie No. 1" : "播放背景音乐：Gymnopédie No. 1");
    if (action) action.textContent = playing ? "暂停" : "播放";
  }

  btn.addEventListener("click", function () {
    if (audio.error) return;
    if (audio.paused) {
      const p = audio.play();
      if (p && p.catch) p.catch(function () { refresh(); });
    } else {
      audio.pause();
    }
  });

  ["play", "playing", "pause", "ended"].forEach(function (evt) {
    audio.addEventListener(evt, refresh);
  });
  audio.addEventListener("error", function () {
    box.classList.add("is-error");
    box.classList.remove("is-playing");
    if (action) action.textContent = "音频缺失";
    btn.disabled = true;
    btn.setAttribute("aria-label", "背景音乐文件未找到");
  });

  refresh();

  // 浏览器通常会拦截自动播放；被拦截时保留按钮，用户点一下即可。
  try {
    const attempt = audio.play();
    if (attempt && attempt.catch) attempt.catch(function () { refresh(); });
  } catch (err) {
    refresh();
  }
})();
