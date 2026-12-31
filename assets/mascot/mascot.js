/* ==========================================================
   小然 · 全站悬浮吉祥物
   点一下：弹跳一下 + 冒出一句“我是小然”
   ========================================================== */
(function () {
  if (window.__xiaoranMascotLoaded) return;
  window.__xiaoranMascotLoaded = true;

  function mount() {
    const script = document.currentScript || Array.from(document.querySelectorAll('script[src*="mascot.js"]')).pop();
    const src = script && script.src ? script.src : 'assets/mascot/mascot.js';
    const base = src.replace(/mascot\.js(?:\?.*)?$/, '');
    if (document.querySelector('.xiaoran-mascot')) return;

    const wrap = document.createElement('div');
    wrap.className = 'xiaoran-mascot';
    wrap.innerHTML =
      '<button class="xiaoran-mascot__btn" type="button" aria-label="小然，点我一下" title="点我一下">' +
        '<span class="xiaoran-mascot__bubble" role="status" aria-live="polite">我是小然</span>' +
        '<img class="xiaoran-mascot__img" alt="小然" draggable="false" decoding="async" />' +
      '</button>';
    const btn = wrap.querySelector('.xiaoran-mascot__btn');
    const img = wrap.querySelector('.xiaoran-mascot__img');
    if (!btn || !img) return;
    img.src = base + 'xiaoran.png';

    let hopTimer = null;
    let talkTimer = null;
    btn.addEventListener('click', function () {
      wrap.classList.remove('is-hop', 'is-talking');
      // 让动画可以连续触发
      void wrap.offsetWidth;
      wrap.classList.add('is-hop', 'is-talking');
      if (hopTimer) clearTimeout(hopTimer);
      if (talkTimer) clearTimeout(talkTimer);
      hopTimer = setTimeout(function () { wrap.classList.remove('is-hop'); }, 980);
      talkTimer = setTimeout(function () { wrap.classList.remove('is-talking'); }, 2500);
    });

    document.body.appendChild(wrap);
  }

  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
})();
