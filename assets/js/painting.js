/* ==========================================================
   AI 画风实验室
   开源任意风格迁移 · TensorFlow.js + Magenta 模型
   ========================================================== */
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };

  const el = {
    studio: $('studio'),
    studioRoot: $('studioRoot'),
    compareLeft: $('compareLeft'),
    compareRight: $('compareRight'),
    styleDrop: $('styleDrop'),
    styleFile: $('styleFile'),
    styleEmpty: $('styleEmpty'),
    styleFilled: $('styleFilled'),
    styleThumb: $('styleThumb'),
    styleName: $('styleName'),
    styleState: $('styleState'),
    samples: $('samples'),
    dna: $('dna'),
    dnaLabel: $('dnaLabel'),
    dnaPalette: $('dnaPalette'),
    dnaStats: $('dnaStats'),

    prompt: $('prompt'),
    promptCount: $('promptCount'),
    chips: $('chips'),
    seed: $('seed'),
    dice: $('dice'),
    textPane: $('textPane'),
    imagePane: $('imagePane'),
    contentDrop: $('contentDrop'),
    contentFile: $('contentFile'),
    contentEmpty: $('contentEmpty'),
    contentFilled: $('contentFilled'),
    contentThumb: $('contentThumb'),
    contentName: $('contentName'),

    strength: $('strength'),
    vStrength: $('vStrength'),
    sizeSeg: $('sizeSeg'),
    qualitySeg: $('qualitySeg'),
    compareToggle: $('compareToggle'),
    compareToggleLabel: $('compareToggleLabel'),

    generateBtn: $('generateBtn'),
    generateLabel: $('generateLabel'),
    enginePill: $('enginePill'),

    canvasShell: $('canvasShell'),
    baseCanvas: $('baseCanvas'),
    art: $('art'),
    empty: $('empty'),
    loading: $('loading'),
    loadingText: $('loadingText'),
    loadingSub: $('loadingSub'),
    loadBar: $('loadBar'),
    compareUI: $('compareUI'),
    compareLine: $('compareLine'),
    canvasTag: $('canvasTag'),
    status: $('status'),
    liveDot: $('liveDot'),
    metaModel: $('metaModel'),
    metaTime: $('metaTime'),
    compareRow: $('compareRow'),
    compareRange: $('compareRange'),
    compareHint: $('compareHint'),
    compareBtn: $('compareBtn'),
    download: $('download'),
    history: $('history'),
    histCount: $('histCount'),
    toast: $('toast'),

    onlinePanel: $('onlinePanel'),
    onlineStatus: $('onlineStatus'),
    onlineTitle: $('onlineTitle'),
    onlineHint: $('onlineHint'),
    onlineServiceRow: $('onlineServiceRow'),
    onlineDot: $('onlineDot'),
    onlineConfigBtn: $('onlineConfigBtn'),
    onlineConfig: $('onlineConfig'),
    onlineProvider: $('onlineProvider'),
    onlineKey: $('onlineKey'),
    onlineKeyRow: $('onlineKeyRow'),
    onlineModel: $('onlineModel'),
    onlineModelRow: $('onlineModelRow'),
    onlineEndpoint: $('onlineEndpoint'),
    onlineEndpointRow: $('onlineEndpointRow'),
    onlineSave: $('onlineSave'),
    aiPlan: $('aiPlan'),
    aiPlanModel: $('aiPlanModel'),
    aiPlanAnalysis: $('aiPlanAnalysis'),
    aiPlanPrompt: $('aiPlanPrompt')
  };

  const MODELS = {
    style: 'assets/ai/style/model.json',
    fast: 'assets/ai/transform-sep/model.json',
    fine: 'assets/ai/transform/model.json'
  };
  const MODEL_LABEL = {
    fast: '本地 · 轻量内核',
    fine: '精细 · 本地迁移',
    online: '联网 · 在线底稿'
  };
  const ONLINE_STORAGE_KEY = 'yao-online-config-v1';
  const SAMPLE_META = {
    vangogh: { name: '星月夜', file: 'style-vangogh.jpg' },
    monet: { name: '日出·印象', file: 'style-monet.jpg' },
    hokusai: { name: '神奈川冲浪里', file: 'style-hokusai.jpg' }
  };

  const state = {
    styleImage: null,
    styleName: '',
    styleURL: null,
    styleToken: 0,
    styleKey: '',
    styleBottleneck: null,
    bottleneckToken: -1,
    styleDNA: null,
    aiPlan: null,
    contentImage: null,
    contentName: '',
    contentURL: null,
    mode: 'text',
    master: 'style',
    seed: 2026,
    size: 512,
    quality: 'fine',
    strength: 82,
    busy: false,
    comparing: false,
    lastBase: null,
    current: null,
    history: [],
    compareRequested: false
  };

  const engine = {
    ready: false,
    backend: '',
    styleNet: null,
    fast: null,
    fine: null,
    loading: null,
    warmed: false
  };

  const onlineConfig = {
    provider: 'deepseek',
    key: '',
    model: 'deepseek-flash',
    endpoint: ''
  };

  const aiConfig = window.YAO_AI_CONFIG || {};
  const STYLE_ONLINE_HINT = el.onlineHint ? el.onlineHint.innerHTML : '';
  const SKETCH_ONLINE_HINT = '使用同一个 DeepSeek Key（与画风大师共用），只保存在本机浏览器；联网模式会让 DeepSeek 看图生成 SVG 简笔画。';

  /* ---------- 小工具 ---------- */

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = 0;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('is-on'); }, 3200);
  }

  function setStatus(text, kind) {
    el.status.textContent = text;
    el.liveDot.className = 'live-dot' + (kind ? ' is-' + kind : '');
  }

  function setEngine(kind, text) {
    el.enginePill.className = 'engine-pill' + (kind ? ' is-' + kind : '');
    el.enginePill.lastElementChild.textContent = text;
  }

  function setLoading(text, sub, percent) {
    el.loading.hidden = false;
    el.loadingText.textContent = text;
    if (sub) el.loadingSub.textContent = sub;
    if (typeof percent === 'number') {
      el.loadBar.style.animation = 'none';
      el.loadBar.style.width = clamp(percent, 2, 100) + '%';
      el.loadBar.style.transform = 'none';
    } else {
      el.loadBar.style.animation = '';
      el.loadBar.style.width = '';
      el.loadBar.style.transform = '';
    }
  }

  function hideLoading(delay) {
    setTimeout(function () {
      if (!state.busy) el.loading.hidden = true;
    }, delay == null ? 0 : delay);
  }

  function setCanvasSize(canvas, size) {
    if (canvas.width !== size) canvas.width = size;
    if (canvas.height !== size) canvas.height = size;
  }

  function fitImage(img, size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#101014';
    ctx.fillRect(0, 0, size, size);
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(size / iw, size / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
    return canvas;
  }

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('图片读取失败')); };
      img.src = url;
    });
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('没有选择文件'));
      if (!/^image\//.test(file.type)) return reject(new Error('请选择图片文件'));
      if (file.size > 24 * 1024 * 1024) return reject(new Error('图片超过 24 MB，请先压缩'));
      const url = URL.createObjectURL(file);
      loadImage(url).then(function (img) {
        resolve({ img: img, url: url });
      }).catch(function (err) {
        URL.revokeObjectURL(url);
        reject(err);
      });
    });
  }

  function revoke(url) {
    if (url && url.indexOf('blob:') === 0) URL.revokeObjectURL(url);
  }

  /* ---------- 风格指纹 ---------- */

  function analyzeStyle(img) {
    const size = 120;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(size / iw, size / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
    const data = ctx.getImageData(0, 0, size, size).data;

    const points = [];
    let sumL = 0;
    let sumS = 0;
    let sumWarm = 0;
    const lums = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        lums[y * size + x] = l;
        sumL += l;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        sumS += mx === 0 ? 0 : (mx - mn) / mx;
        sumWarm += (r - b) / 255;
        if (x % 2 === 0 && y % 2 === 0) points.push([r, g, b, l]);
      }
    }
    const n = size * size;
    const brightness = sumL / n;
    const saturation = sumS / n;
    const warmth = sumWarm / n;
    let variance = 0;
    for (let i = 0; i < lums.length; i++) {
      const d = lums[i] - brightness;
      variance += d * d;
    }
    const contrast = Math.sqrt(variance / lums.length);

    // Sobel 边缘密度
    let edges = 0;
    let edgeTotal = 0;
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const i = y * size + x;
        const gx =
          -lums[i - size - 1] + lums[i - size + 1] +
          -2 * lums[i - 1] + 2 * lums[i + 1] +
          -lums[i + size - 1] + lums[i + size + 1];
        const gy =
          -lums[i - size - 1] - 2 * lums[i - size] - lums[i - size + 1] +
          lums[i + size - 1] + 2 * lums[i + size] + lums[i + size + 1];
        const mag = Math.sqrt(gx * gx + gy * gy);
        if (mag > 0.16) edges++;
        edgeTotal++;
      }
    }
    const edgeDensity = edgeTotal ? edges / edgeTotal : 0;

    const palette = kmeans(points, 5, 9);

    const warmTag = warmth > 0.07 ? '暖调' : warmth < -0.07 ? '冷调' : '中性调';
    const brightTag = brightness > 0.58 ? '明亮' : brightness < 0.34 ? '暗调' : '中间调';
    const edgeLabel = edgeDensity > 0.24 ? '细密' : edgeDensity < 0.1 ? '色块' : '中等';
    const edgeTag = edgeLabel + '笔触';

    return {
      palette: palette,
      brightness: brightness,
      saturation: saturation,
      contrast: contrast,
      warmth: warmth,
      edgeDensity: edgeDensity,
      edgeLabel: edgeLabel,
      tags: [warmTag, brightTag, edgeTag]
    };
  }

  function kmeans(points, k, iterations) {
    if (!points.length) {
      return ['#1a1a1e', '#3a3430', '#6b5c4e', '#a38d72', '#ded1bc'];
    }
    const sorted = points.slice().sort(function (a, b) { return a[3] - b[3]; });
    const centers = [];
    for (let i = 0; i < k; i++) {
      const idx = Math.min(sorted.length - 1, Math.floor((i + 0.5) * sorted.length / k));
      centers.push([sorted[idx][0], sorted[idx][1], sorted[idx][2]]);
    }

    for (let it = 0; it < iterations; it++) {
      const sums = [];
      const counts = [];
      for (let i = 0; i < k; i++) {
        sums.push([0, 0, 0]);
        counts.push(0);
      }
      for (let p = 0; p < points.length; p++) {
        const pt = points[p];
        let best = 0;
        let bestD = Infinity;
        for (let c = 0; c < k; c++) {
          const dr = pt[0] - centers[c][0];
          const dg = pt[1] - centers[c][1];
          const db = pt[2] - centers[c][2];
          const d = dr * dr + dg * dg + db * db;
          if (d < bestD) { bestD = d; best = c; }
        }
        sums[best][0] += pt[0];
        sums[best][1] += pt[1];
        sums[best][2] += pt[2];
        counts[best]++;
      }
      for (let c = 0; c < k; c++) {
        if (counts[c] > 0) {
          centers[c][0] = sums[c][0] / counts[c];
          centers[c][1] = sums[c][1] / counts[c];
          centers[c][2] = sums[c][2] / counts[c];
        } else {
          const pt = points[Math.floor((c + 0.5) * points.length / k)];
          centers[c][0] = pt[0];
          centers[c][1] = pt[1];
          centers[c][2] = pt[2];
        }
      }
    }

    const result = centers.map(function (c) {
      return [Math.round(c[0]), Math.round(c[1]), Math.round(c[2])];
    });
    result.sort(function (a, b) {
      return (0.2126 * b[0] + 0.7152 * b[1] + 0.0722 * b[2]) -
        (0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]);
    });
    return result.map(function (c) {
      return '#' + c.map(function (v) {
        return clamp(v, 0, 255).toString(16).padStart(2, '0');
      }).join('');
    });
  }

  function renderDNA(dna) {
    el.dna.hidden = false;
    el.dnaPalette.innerHTML = dna.palette.map(function (c) {
      return '<i style="background:' + c + '" title="' + c + '"></i>';
    }).join('');
    const cells = [
      ['明度', Math.round(dna.brightness * 100)],
      ['饱和', Math.round(clamp(dna.saturation, 0, 1) * 100)],
      ['对比', Math.round(clamp(dna.contrast * 3.2, 0, 1) * 100)],
      ['笔触', dna.edgeLabel]
    ];
    el.dnaStats.innerHTML = cells.map(function (c) {
      return '<span><b>' + c[0] + '</b>' + c[1] + '</span>';
    }).join('');
    el.dnaLabel.textContent = dna.tags.join(' · ');
  }

  /* ---------- 上传 ---------- */

  function updateGenerateState() {
    if (state.busy) {
      el.generateBtn.disabled = true;
      el.generateLabel.textContent = state.master === 'sketch' ? '正在生成…' : '正在迁移…';
      return;
    }
    if (!state.styleImage) {
      el.generateBtn.disabled = true;
      el.generateLabel.textContent = '先上传一幅画';
      return;
    }
    el.generateBtn.disabled = false;
    el.generateLabel.textContent = state.master === 'sketch' ? '生成简笔画 →' : '开始迁移 →';
  }

  async function setStyleFromFile(file) {
    if (state.busy) {
      toast('正在迁移，完成后再换参考画');
      return;
    }
    try {
      el.styleState.textContent = '读取中';
      const result = await readFile(file);
      setStyle(result.img, file.name.replace(/\.[^.]+$/, ''), '', result.url);
    } catch (err) {
      el.styleState.textContent = '读取失败';
      toast(err.message);
    }
  }

  function setStyle(img, name, key, url) {
    if (state.styleURL && state.styleURL !== url) revoke(state.styleURL);
    if (state.styleBottleneck) {
      state.styleBottleneck.dispose();
      state.styleBottleneck = null;
    }
    state.bottleneckToken = -1;
    state.styleDNA = null;
    state.aiPlan = null;
    renderAIPlan(null);
    state.styleImage = img;
    state.styleName = name || '参考画';
    state.styleURL = url || img.src;
    state.styleKey = key || '';
    state.styleToken++;

    el.styleThumb.src = state.styleURL;
    el.styleFilled.hidden = false;
    el.styleEmpty.hidden = true;
    el.styleName.textContent = state.styleName;
    el.styleState.textContent = '已就绪';
    el.styleState.classList.add('is-ready');

    Array.prototype.forEach.call(el.samples.querySelectorAll('.sample'), function (b) {
      b.classList.toggle('is-on', b.dataset.sample === key);
    });

    try {
      const dna = analyzeStyle(img);
      state.styleDNA = dna;
      renderDNA(dna);
    } catch (err) {
      state.styleDNA = null;
      el.dna.hidden = true;
      console.warn('DNA analysis failed', err);
    }

    updateGenerateState();
    setStatus(state.master === 'sketch' ? '画作已就绪 · 可以生成简笔画' : '画风已就绪 · 可以开始迁移', 'ready');
    if (state.current && state.master === 'style') {
      el.canvasTag.hidden = false;
      el.canvasTag.textContent = '画风：' + state.styleName;
    }
  }

  function setContent(img, name, url) {
    if (state.contentURL) revoke(state.contentURL);
    state.contentImage = img;
    state.contentName = name || '底稿';
    state.contentURL = url;
    el.contentThumb.src = url || img.src;
    el.contentFilled.hidden = false;
    el.contentEmpty.hidden = true;
    el.contentName.textContent = state.contentName;
    setStatus('底稿已就绪 · 可以开始迁移', 'ready');
  }

  async function loadSample(key) {
    const meta = SAMPLE_META[key];
    if (!meta) return;
    el.styleState.textContent = '读取中';
    try {
      const url = 'assets/ai/samples/' + meta.file;
      const img = await loadImage(url);
      setStyle(img, meta.name, key, url);
    } catch (err) {
      el.styleState.textContent = '读取失败';
      toast('示例画读取失败，请刷新试试');
    }
  }

  /* ---------- 模型 ---------- */

  async function ensureTransform(quality, stage) {
    if (engine[quality]) return engine[quality];
    const path = MODELS[quality];
    if (stage) {
      stage(quality === 'fast' ? '正在加载本地迁移网络…' : '正在加载精细迁移网络…',
        quality === 'fast' ? '384 · 轻量内核' : '512 · 精细内核',
        66);
    }
    engine[quality] = await tf.loadGraphModel(path);
    return engine[quality];
  }

  async function initEngine(stage) {
    const quality = localQuality();
    if (engine.ready && engine[quality]) return;
    if (engine.loading) { await engine.loading; return; }

    engine.loading = (async function () {
      if (location.protocol === 'file:') {
        throw new Error('FILE_PROTOCOL');
      }
      if (typeof tf === 'undefined') {
        throw new Error('TensorFlow.js 没有加载');
      }
      if (!engine.styleNet) {
        setEngine('busy', '连接 WebGL…');
        stage('正在连接 WebGL…', '模型运行在你的显卡上', 8);
        // 精细迁移网络在 512 输入时需要关闭 packed texture，否则会超过 WebGL 纹理上限。
        tf.env().set('WEBGL_PACK', false);
        let ok = true;
        try {
          await tf.setBackend('webgl');
          await tf.ready();
        } catch (err) {
          ok = false;
        }
        if (!ok || tf.getBackend() !== 'webgl') {
          try {
            await tf.setBackend('cpu');
            await tf.ready();
          } catch (err) {
            throw new Error('浏览器不支持 WebGL / CPU 推理');
          }
        }
        engine.backend = tf.getBackend();
        if (engine.backend !== 'webgl') {
          toast('没有 WebGL，已切到 CPU，速度会慢很多');
        }
      }

      if (!engine.styleNet) {
        setEngine('busy', '加载风格编码器…');
        stage('正在加载风格编码器…', 'MobileNet · 约 11 MB', 22);
        engine.styleNet = await tf.loadGraphModel(MODELS.style);
      }

      if (!engine[quality]) {
        setEngine('busy', '加载迁移网络…');
        await ensureTransform(quality, stage);
      }

      engine.ready = true;
      setEngine('ready', engine.backend.toUpperCase() + ' 引擎就绪');
      stage('模型就绪', '开始读取画风', 78);
    })();

    try {
      await engine.loading;
    } finally {
      engine.loading = null;
    }
  }

  async function getBottleneck(stage) {
    if (state.styleBottleneck && state.bottleneckToken === state.styleToken) {
      return state.styleBottleneck;
    }
    stage('正在读取这幅画的风格…', '编码成 100 维风格向量', 82);
    await tf.nextFrame();
    const c = fitImage(state.styleImage, 256);
    const bottleneck = tf.tidy(function () {
      return engine.styleNet.predict(
        tf.browser.fromPixels(c).toFloat().div(tf.scalar(255)).expandDims(0)
      );
    });
    if (state.styleBottleneck) state.styleBottleneck.dispose();
    state.styleBottleneck = bottleneck;
    state.bottleneckToken = state.styleToken;
    return bottleneck;
  }

  async function stylize(base, bottleneck, quality, size) {
    const net = engine[quality];
    if (!net) throw new Error('迁移网络尚未加载');
    const workSize = quality === 'fine' ? 512 : size;
    const input = workSize === size ? base : fitImage(base, workSize);
    const out = tf.tidy(function () {
      const x = tf.browser.fromPixels(input).toFloat().div(tf.scalar(255)).expandDims(0);
      const y = net.predict([x, bottleneck]);
      return y.squeeze();
    });
    const work = document.createElement('canvas');
    work.width = workSize;
    work.height = workSize;
    try {
      await tf.browser.toPixels(out, work);
    } finally {
      out.dispose();
    }
    return work;
  }

  /* ---------- 联网作画 ---------- */

  function onlineError(code, message) {
    const err = new Error(message);
    err.code = code;
    return err;
  }

  function promptForDeepSeekKey() {
    if (el.onlinePanel) el.onlinePanel.hidden = false;
    if (el.onlineConfig) el.onlineConfig.hidden = false;
    if (el.onlinePanel) el.onlinePanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (el.onlineKey) {
      el.onlineKey.focus();
    }
    toast('请先在「联网 → 设置」里输入一次 DeepSeek API Key');
  }

  function localQuality() {
    return state.size === 384 ? 'fast' : 'fine';
  }

  function getDeepSeekKey() {
    const typed = (state.master === 'sketch' && el.onlineKey) ? el.onlineKey.value.trim() : '';
    return String(aiConfig.deepseekKey || typed || onlineConfig.key || '').trim();
  }

  function defaultOnlineModel(provider) {
    if (provider === 'gemini') return 'gemini-2.5-flash-image';
    if (provider === 'custom') return 'gpt-image-1';
    if (provider === 'deepseek') return aiConfig.deepseekModel || 'deepseek-flash';
    return '';
  }

  function loadOnlineConfig() {
    try {
      const raw = localStorage.getItem(ONLINE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          onlineConfig.provider = (parsed.provider === 'gemini' || parsed.provider === 'custom' || parsed.provider === 'deepseek' || parsed.provider === 'pollinations')
            ? parsed.provider : 'deepseek';
          onlineConfig.key = typeof parsed.key === 'string' ? parsed.key : '';
          onlineConfig.model = typeof parsed.model === 'string' ? parsed.model : '';
          onlineConfig.endpoint = typeof parsed.endpoint === 'string' ? parsed.endpoint : '';
        }
      }
    } catch (err) {
      console.warn('online config read failed', err);
    }
    if (!onlineConfig.model) onlineConfig.model = defaultOnlineModel(onlineConfig.provider);
  }

  function syncOnlineForm() {
    if (!el.onlineProvider) return;
    el.onlineProvider.value = onlineConfig.provider;
    el.onlineKey.value = onlineConfig.key || '';
    el.onlineModel.value = onlineConfig.model || defaultOnlineModel(onlineConfig.provider);
    el.onlineEndpoint.value = onlineConfig.endpoint || '';
    updateOnlineVisibility();
  }

  function readOnlineForm() {
    return {
      provider: state.master === 'sketch' ? 'deepseek' : el.onlineProvider.value,
      key: el.onlineKey.value.trim(),
      model: el.onlineModel.value.trim(),
      endpoint: el.onlineEndpoint.value.trim()
    };
  }

  function updateOnlineVisibility() {
    if (!el.onlineProvider) return;
    const provider = el.onlineProvider.value;
    const sketch = state.master === 'sketch';
    el.onlineServiceRow.hidden = sketch;
    el.onlineKeyRow.hidden = sketch ? false : (provider === 'pollinations');
    el.onlineModelRow.hidden = sketch || provider === 'pollinations';
    el.onlineEndpointRow.hidden = sketch || provider !== 'custom';
    if (provider === 'gemini' && !el.onlineModel.value) {
      el.onlineModel.value = 'gemini-2.5-flash-image';
    }
    if (provider === 'custom' && !el.onlineModel.value) {
      el.onlineModel.value = 'gpt-image-1';
    }
    if (provider === 'deepseek' && !el.onlineModel.value) {
      el.onlineModel.value = 'deepseek-flash';
    }
    el.onlineModel.placeholder = provider === 'deepseek' ? 'deepseek-flash'
      : provider === 'custom' ? 'gpt-image-1' : 'gemini-2.5-flash-image';
    if (provider !== 'deepseek' && el.aiPlan) el.aiPlan.hidden = true;
    if (provider === 'deepseek' && state.aiPlan && state.master !== 'sketch') renderAIPlan(state.aiPlan);
    updateOnlineStatus();
  }

  function applyOnlinePanelMode() {
    if (!el.onlineTitle) return;
    const sketch = state.master === 'sketch';
    el.onlineTitle.textContent = sketch ? 'DeepSeek 简笔画' : '联网作画';
    if (el.onlineHint) el.onlineHint.innerHTML = sketch ? SKETCH_ONLINE_HINT : STYLE_ONLINE_HINT;
    updateOnlineVisibility();
  }

  function onlineStatusForForm() {
    const provider = state.master === 'sketch' ? 'deepseek' : el.onlineProvider.value;
    if (provider === 'pollinations') return '免费接口 · 无需 Key';
    if (provider === 'deepseek') {
      return getDeepSeekKey() ? 'DeepSeek 已配置' : 'DeepSeek · 需要 Key';
    }
    if (provider === 'gemini') return el.onlineKey.value.trim() ? 'Gemini · 已配置' : 'Gemini · 需要 Key';
    return el.onlineEndpoint.value.trim()
      ? (el.onlineKey.value.trim() ? '自定义 · 已配置' : '自定义 · 无 Key')
      : '需要接口地址';
  }

  function updateOnlineStatus(kind, text) {
    if (!el.onlineDot) return;
    el.onlineDot.className = 'online-dot' + (kind ? ' is-' + kind : '');
    el.onlineStatus.textContent = text || onlineStatusForForm();
  }

  function saveOnlineConfig() {
    const form = readOnlineForm();
    if (form.provider === 'gemini' && !form.key) {
      toast('Gemini 需要先填 API Key');
      el.onlineKey.focus();
      return;
    }
    if (form.provider === 'custom' && !form.endpoint) {
      toast('先填 OpenAI 兼容接口地址');
      el.onlineEndpoint.focus();
      return;
    }
    if (form.provider === 'deepseek' && !form.key) {
      toast('DeepSeek 需要先填 API Key');
      el.onlineKey.focus();
      return;
    }
    if (!form.model) form.model = defaultOnlineModel(form.provider);
    Object.assign(onlineConfig, form);
    syncOnlineForm();
    try {
      localStorage.setItem(ONLINE_STORAGE_KEY, JSON.stringify(onlineConfig));
      updateOnlineStatus('ready', '已保存到本机');
      toast('联网设置已保存 · 只存在这个浏览器');
    } catch (err) {
      toast('浏览器禁止了本地存储，设置只在本次有效');
      updateOnlineStatus();
    }
  }

  function buildOnlinePrompt(prompt, dna) {
    const tags = [];
    if (dna) {
      if (dna.warmth > 0.07) tags.push('warm palette');
      else if (dna.warmth < -0.07) tags.push('cool palette');
      if (dna.brightness > 0.58) tags.push('bright');
      else if (dna.brightness < 0.34) tags.push('moody');
      if (dna.contrast > 0.2) tags.push('high contrast');
      if (dna.edgeLabel === '细密') tags.push('fine brushwork');
      else if (dna.edgeLabel === '色块') tags.push('bold color blocks');
    }
    const style = tags.length ? tags.join(', ') : 'expressive brushwork, rich color';
    return prompt + '. A detailed painting with ' + style +
      ', natural light, high detail, no text, no watermark, no frame.';
  }

  function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, timeoutMs);
    const opts = Object.assign({}, options, { signal: controller.signal });
    return fetch(url, opts).catch(function (err) {
      if (err && err.name === 'AbortError') {
        throw onlineError('ONLINE_TIMEOUT', '联网超时，请稍后重试或换一个服务');
      }
      throw err;
    }).finally(function () {
      clearTimeout(timer);
    });
  }

  function base64ToBlob(base64, mime) {
    const clean = String(base64).replace(/\s/g, '');
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime || 'image/png' });
  }

  function blobToCanvas(blob, size) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = function () {
        try {
          const canvas = fitImage(img, size);
          URL.revokeObjectURL(url);
          resolve(canvas);
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(onlineError('ONLINE_IMAGE', '联网返回的图片无法读取'));
      };
      img.src = url;
    });
  }

  async function pollinationsBase(promptText, seed) {
    const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(promptText) +
      '?width=512&height=512&nologo=true&seed=' + (Math.abs(seed) % 1000000);
    const res = await fetchWithTimeout(url, { mode: 'cors', cache: 'no-store' }, 90000);
    if (!res.ok) {
      throw onlineError('ONLINE_HTTP', '免费接口返回 ' + res.status + '，可能正在排队');
    }
    const type = res.headers.get('content-type') || '';
    if (!type.startsWith('image/')) {
      throw onlineError('ONLINE_HTTP', '免费接口没有返回图片');
    }
    return blobToCanvas(await res.blob(), 512);
  }

  async function geminiBase(promptText) {
    if (!onlineConfig.key) {
      throw onlineError('ONLINE_KEY', 'Gemini 需要 API Key，请先在「设置」里填');
    }
    const model = onlineConfig.model || 'gemini-2.5-flash-image';
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(onlineConfig.key);
    const body = {
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
    };
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }, 90000);
    const data = await res.json().catch(function () { return null; });
    if (!res.ok) {
      throw onlineError('ONLINE_HTTP', (data && data.error && data.error.message) || ('Gemini 返回 ' + res.status));
    }
    const candidate = data && data.candidates && data.candidates[0];
    const parts = (candidate && candidate.content && candidate.content.parts) || [];
    const part = parts.find(function (p) {
      return (p.inlineData && p.inlineData.data) || (p.inline_data && p.inline_data.data);
    });
    const b64 = part && ((part.inlineData && part.inlineData.data) || (part.inline_data && part.inline_data.data));
    if (!b64) {
      const reason = candidate && candidate.finishReason ? ('（' + candidate.finishReason + '）') : '';
      throw onlineError('ONLINE_EMPTY', 'Gemini 没有返回图片' + reason);
    }
    const mime = (part.inlineData && part.inlineData.mimeType) ||
      (part.inline_data && part.inline_data.mime_type) || 'image/png';
    return blobToCanvas(base64ToBlob(b64, mime), 512);
  }

  async function customBase(promptText) {
    if (!onlineConfig.endpoint) {
      throw onlineError('ONLINE_ENDPOINT', '先填 OpenAI 兼容接口地址');
    }
    const headers = { 'Content-Type': 'application/json' };
    if (onlineConfig.key) headers.Authorization = 'Bearer ' + onlineConfig.key;
    const body = {
      model: onlineConfig.model || 'gpt-image-1',
      prompt: promptText,
      n: 1,
      size: '1024x1024',
      response_format: 'b64_json'
    };
    const res = await fetchWithTimeout(onlineConfig.endpoint, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(body)
    }, 90000);
    const data = await res.json().catch(function () { return null; });
    if (!res.ok) {
      throw onlineError('ONLINE_HTTP', (data && data.error && data.error.message) || ('接口返回 ' + res.status));
    }
    const item = (data && data.data && data.data[0]) || (data && data.images && data.images[0]) || null;
    const b64 = item && (item.b64_json || item.b64 || item.base64);
    if (b64) return blobToCanvas(base64ToBlob(b64, 'image/png'), 512);
    const imageURL = (item && item.url) || (data && data.url);
    if (imageURL) {
      const imgRes = await fetchWithTimeout(imageURL, { cache: 'no-store' }, 60000);
      if (!imgRes.ok) throw onlineError('ONLINE_IMAGE', '接口返回的图片地址无法读取');
      return blobToCanvas(await imgRes.blob(), 512);
    }
    throw onlineError('ONLINE_EMPTY', '接口没有返回图片');
  }

  function renderAIPlan(plan) {
    if (!el.aiPlan) return;
    if (!plan) {
      el.aiPlan.hidden = true;
      el.aiPlanAnalysis.textContent = '';
      el.aiPlanPrompt.textContent = '';
      return;
    }
    el.aiPlan.hidden = false;
    el.aiPlanModel.textContent = plan.model || 'deepseek-flash';
    el.aiPlanAnalysis.textContent = plan.analysis || '';
    el.aiPlanPrompt.textContent = plan.prompt || '';
  }

  async function deepseekPlan(prompt) {
    const key = getDeepSeekKey();
    if (!key) {
      throw onlineError('ONLINE_KEY', 'DeepSeek 策划需要 API Key');
    }
    const model = aiConfig.deepseekModel || onlineConfig.model || 'deepseek-flash';
    const styleCanvas = fitImage(state.styleImage, 512);
    const dataURL = styleCanvas.toDataURL('image/jpeg', 0.82);
    const tags = state.styleDNA ? state.styleDNA.tags.join('、') : '未知';
    const userText = '用户想画：' + prompt +
      '。参考画的本地风格标签：' + tags +
      '。请看这张参考画，分析它的颜色、笔触、对比和气质，然后写一段英文绘画提示词：保留用户想画的主体，借用参考画的画风，不要复制参考画里的具体物件。';
    const body = {
      model: model,
      messages: [
        {
          role: 'system',
          content: 'You are an art director for a style-transfer painting app. Return JSON only: {"analysis":"<简体中文，80字以内，说明你看到的画风>","prompt":"<English image prompt, 90 words max>"}. Do not use markdown fences.'
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: userText },
            { type: 'image_url', image_url: { url: dataURL, detail: 'low' } }
          ]
        }
      ],
      thinking: { type: 'disabled' },
      max_tokens: 700
    };
    const res = await fetchWithTimeout('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + key
      },
      body: JSON.stringify(body)
    }, 90000);
    const data = await res.json().catch(function () { return null; });
    if (!res.ok) {
      throw onlineError('ONLINE_HTTP', (data && data.error && data.error.message) || ('DeepSeek 返回 ' + res.status));
    }
    const content = data && data.choices && data.choices[0] && data.choices[0].message &&
      data.choices[0].message.content;
    if (!content) throw onlineError('ONLINE_EMPTY', 'DeepSeek 没有返回文字');
    let plan = null;
    try {
      plan = JSON.parse(content);
    } catch (err) {
      const match = String(content).match(/\{[\s\S]*\}/);
      if (match) {
        try { plan = JSON.parse(match[0]); } catch (err2) { plan = null; }
      }
    }
    if (!plan || !plan.prompt) {
      return {
        analysis: String(content).slice(0, 220),
        prompt: buildOnlinePrompt(prompt, state.styleDNA),
        model: model
      };
    }
    return {
      analysis: String(plan.analysis || '').slice(0, 240),
      prompt: String(plan.prompt || '').slice(0, 1200),
      model: model
    };
  }

  async function generateOnlineBase(prompt, seed, stage) {
    if (el.onlineProvider) {
      Object.assign(onlineConfig, readOnlineForm());
      if (!onlineConfig.model) onlineConfig.model = defaultOnlineModel(onlineConfig.provider);
    }
    const provider = onlineConfig.provider;
    const label = provider === 'gemini' ? 'Gemini'
      : provider === 'custom' ? '自定义接口'
        : provider === 'deepseek' ? 'DeepSeek + Pollinations' : 'Pollinations';
    if (navigator.onLine === false) {
      updateOnlineStatus('error', '当前离线 · 回落本地');
      throw onlineError('OFFLINE', '浏览器当前离线，已改用本地构图');
    }
    updateOnlineStatus('busy', '正在联网起稿…');
    stage('正在联网起稿…',
      provider === 'deepseek' ? 'DeepSeek 看图策划' : label + ' · 只发送文字', 88);
    try {
      let canvas;
      let imagePrompt = buildOnlinePrompt(prompt, state.styleDNA);
      if (provider === 'deepseek') {
        try {
          state.aiPlan = await deepseekPlan(prompt);
          renderAIPlan(state.aiPlan);
          imagePrompt = state.aiPlan.prompt || imagePrompt;
          updateOnlineStatus('busy', 'DeepSeek 已策划 · 正在绘图');
          stage('DeepSeek 已策划，正在联网绘图…', 'Pollinations 底稿', 88);
        } catch (planErr) {
          state.aiPlan = null;
          renderAIPlan(null);
          console.warn('DeepSeek plan failed', planErr);
          toast('DeepSeek 策划未成功，已改用普通联网底稿', 3600);
          updateOnlineStatus('error', 'DeepSeek 未成功 · 改用普通联网');
        }
      }
      if (provider === 'gemini') {
        canvas = await geminiBase(imagePrompt);
      } else if (provider === 'custom') {
        canvas = await customBase(imagePrompt);
      } else {
        canvas = await pollinationsBase(imagePrompt, seed);
      }
      updateOnlineStatus('ready', label + ' · 底稿已生成');
      return canvas;
    } catch (err) {
      updateOnlineStatus('error', '联网失败 · 回落本地');
      throw err;
    }
  }

  /* ---------- 生成 ---------- */

  function paintBase(base) {
    setCanvasSize(el.baseCanvas, state.size);
    setCanvasSize(el.art, state.size);
    const bctx = el.baseCanvas.getContext('2d');
    bctx.clearRect(0, 0, state.size, state.size);
    bctx.drawImage(base, 0, 0, state.size, state.size);

    const actx = el.art.getContext('2d');
    actx.clearRect(0, 0, state.size, state.size);
    actx.drawImage(base, 0, 0, state.size, state.size);
  }

  function paintArt(base, stylized, strength) {
    const ctx = el.art.getContext('2d');
    ctx.clearRect(0, 0, state.size, state.size);
    ctx.drawImage(base, 0, 0, state.size, state.size);
    if (strength > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(strength, 0, 1);
      ctx.drawImage(stylized, 0, 0, state.size, state.size);
      ctx.restore();
    }
  }

  function nextPaint() {
    return new Promise(function (resolve) {
      requestAnimationFrame(function () { resolve(); });
    });
  }

  function addPaperFinish(ctx, size) {
    const vignette = ctx.createRadialGradient(size / 2, size / 2, size * 0.22, size / 2, size / 2, size * 0.74);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(80,70,55,0.10)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);
    let seed = (size * 2654435761) >>> 0;
    function rnd() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    ctx.save();
    for (let i = 0; i < size * 1.4; i++) {
      ctx.fillStyle = 'rgba(80,70,55,' + (rnd() * 0.025) + ')';
      ctx.fillRect(rnd() * size, rnd() * size, 1, 1);
    }
    ctx.restore();
  }

  /* ---------- 简笔画大师 ---------- */

  function buildLineArt(source, size) {
    const canvas = fitImage(source, size);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const image = ctx.getImageData(0, 0, size, size);
    const data = image.data;
    const total = size * size;
    const gray = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const k = i * 4;
      gray[i] = (0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]) / 255;
    }

    const blur = new Float32Array(total);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = clamp(y + dy, 0, size - 1);
          for (let dx = -1; dx <= 1; dx++) {
            const xx = clamp(x + dx, 0, size - 1);
            sum += gray[yy * size + xx];
            count++;
          }
        }
        blur[y * size + x] = sum / count;
      }
    }

    const out = ctx.createImageData(size, size);
    const paper = [247, 243, 233];
    const ink = [38, 37, 42];
    const shadow = [190, 180, 165];
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const i = y * size + x;
        const gx =
          -blur[i - size - 1] + blur[i - size + 1] +
          -2 * blur[i - 1] + 2 * blur[i + 1] +
          -blur[i + size - 1] + blur[i + size + 1];
        const gy =
          -blur[i - size - 1] - 2 * blur[i - size] - blur[i - size + 1] +
          blur[i + size - 1] + 2 * blur[i + size] + blur[i + size + 1];
        const magnitude = Math.sqrt(gx * gx + gy * gy);
        let edge = clamp((magnitude - 0.03) / 0.22, 0, 1);
        edge = Math.pow(edge, 0.75);
        const shade = clamp((0.62 - gray[i]) * 0.45, 0, 0.35);
        let r = paper[0] * (1 - shade) + shadow[0] * shade;
        let g = paper[1] * (1 - shade) + shadow[1] * shade;
        let b = paper[2] * (1 - shade) + shadow[2] * shade;
        r = r * (1 - edge) + ink[0] * edge;
        g = g * (1 - edge) + ink[1] * edge;
        b = b * (1 - edge) + ink[2] * edge;
        const k = i * 4;
        out.data[k] = r;
        out.data[k + 1] = g;
        out.data[k + 2] = b;
        out.data[k + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
    addPaperFinish(ctx, size);
    return canvas;
  }

  function extractSVG(text) {
    const match = String(text || '').match(/<svg[\s\S]*?<\/svg>/i);
    if (!match) throw onlineError('SKETCH_SVG', 'DeepSeek 没有返回 SVG');
    return match[0];
  }

  function sanitizeSVG(svgText) {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    if (doc.querySelector('parsererror')) {
      throw onlineError('SKETCH_SVG', 'DeepSeek 返回的 SVG 无法解析');
    }
    const svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg') {
      throw onlineError('SKETCH_SVG', 'DeepSeek 返回的不是 SVG');
    }
    svg.querySelectorAll('script, foreignObject, iframe, image, object, embed, style').forEach(function (node) {
      node.remove();
    });
    const nodes = [svg].concat(Array.prototype.slice.call(svg.querySelectorAll('*')));
    nodes.forEach(function (node) {
      Array.prototype.slice.call(node.attributes || []).forEach(function (attr) {
        const name = attr.name.toLowerCase();
        if (name.indexOf('on') === 0 || name === 'href' || name === 'xlink:href' ||
          (name === 'style' && /url\(/i.test(attr.value))) {
          node.removeAttribute(attr.name);
        }
      });
    });
    svg.setAttribute('viewBox', '0 0 512 512');
    svg.setAttribute('width', '512');
    svg.setAttribute('height', '512');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return new XMLSerializer().serializeToString(svg);
  }

  function svgToCanvas(svgText, size) {
    return new Promise(function (resolve, reject) {
      const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#f7f3e9';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        addPaperFinish(ctx, size);
        URL.revokeObjectURL(url);
        resolve(canvas);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(onlineError('SKETCH_SVG', 'DeepSeek 返回的 SVG 无法渲染'));
      };
      img.src = url;
    });
  }

  async function deepseekSketch(stage) {
    const key = getDeepSeekKey();
    if (!key) throw onlineError('ONLINE_KEY', 'DeepSeek 简笔画需要先输入 DeepSeek Key');
    const model = aiConfig.deepseekModel || onlineConfig.model || 'deepseek-flash';
    const source = fitImage(state.styleImage, 512).toDataURL('image/jpeg', 0.82);
    if (stage) stage('DeepSeek 正在看图…', '生成 SVG 简笔画', 45);
    const body = {
      model: model,
      messages: [
        {
          role: 'system',
          content: 'You are an award-winning minimalist ink illustrator. Convert the input image into a beautiful hand-drawn line-art sketch. Return ONLY valid SVG code, no markdown fences, no explanation. Requirements: viewBox 0 0 512 512, warm cream paper background, dark sepia/ink strokes, no large filled areas except the background, no gradients, no text, no scripts, no raster images. Use organic, slightly wobbly hand-drawn contours, varied line weights, and a few hatching strokes for shadow. Make it look like a charming editorial illustration, not a CAD drawing. Preserve the main subject and composition; simplify tiny details.'
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Turn this image into a beautiful simple line drawing. Keep the main subject and composition, remove tiny details, use clean hand-drawn contours.' },
            { type: 'image_url', image_url: { url: source, detail: 'low' } }
          ]
        }
      ],
      thinking: { type: 'disabled' },
      max_tokens: 6000
    };
    const res = await fetchWithTimeout('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + key
      },
      body: JSON.stringify(body)
    }, 120000);
    const data = await res.json().catch(function () { return null; });
    if (!res.ok) {
      throw onlineError('ONLINE_HTTP', (data && data.error && data.error.message) || ('DeepSeek 返回 ' + res.status));
    }
    const content = data && data.choices && data.choices[0] && data.choices[0].message &&
      data.choices[0].message.content;
    if (!content) throw onlineError('ONLINE_EMPTY', 'DeepSeek 没有返回 SVG');
    const svgText = sanitizeSVG(extractSVG(content));
    return svgToCanvas(svgText, 512);
  }

  async function runSketchGenerate() {
    if (state.busy) return;
    if (!state.styleImage) {
      toast('先上传一幅画');
      el.styleDrop.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (state.quality === 'online' && !getDeepSeekKey()) {
      promptForDeepSeekKey();
      return;
    }

    state.busy = true;
    state.compareRequested = el.compareToggle.checked;
    state.current = null;
    state.aiPlan = null;
    renderAIPlan(null);
    updateGenerateState();
    setCompare(false);
    el.download.disabled = true;
    el.compareBtn.disabled = true;
    el.canvasTag.hidden = true;
    el.empty.hidden = true;
    setEngine('busy', '准备简笔画…');
    setStatus('正在准备简笔画…', 'busy');
    setLoading('正在准备简笔画…', '读取画作', 10);
    await nextPaint();

    const onlineMode = state.quality === 'online';
    const t0 = performance.now();
    try {
      const base = fitImage(state.styleImage, state.size);
      state.lastBase = base;
      paintBase(base);

      let sketch;
      let modelLabel;
      let onlineUsed = false;
      if (onlineMode) {
        setLoading('DeepSeek 正在看图…', '生成 SVG 简笔画', 40);
        await nextPaint();
        try {
          sketch = await deepseekSketch(function (text, sub, percent) {
            setLoading(text, sub, percent);
          });
          modelLabel = 'DeepSeek 简笔画';
          onlineUsed = true;
        } catch (err) {
          console.warn('deepseek sketch failed', err);
          toast('DeepSeek 简笔画未成功，改用本地线稿：' + String(err.message || err).slice(0, 48), 4200);
          setLoading('改用本地线稿…', 'DeepSeek 未成功', 65);
          await nextPaint();
          sketch = buildLineArt(base, state.size);
          modelLabel = '本地简笔画';
        }
      } else {
        setLoading('正在提取轮廓…', '本地线稿', 40);
        await nextPaint();
        sketch = buildLineArt(base, state.size);
        modelLabel = '本地简笔画';
      }

      paintArt(base, sketch, 1);
      const elapsed = (performance.now() - t0) / 1000;
      state.current = {
        baseURL: base.toDataURL('image/png'),
        artURL: el.art.toDataURL('image/png'),
        label: '简笔画 · ' + (state.styleName || '画作'),
        styleName: '简笔画',
        model: modelLabel,
        time: elapsed,
        strength: 100,
        size: state.size,
        online: onlineUsed,
        plan: null,
        master: 'sketch'
      };

      el.canvasTag.hidden = false;
      el.canvasTag.textContent = '简笔画 · ' + (onlineUsed ? 'DeepSeek 联网' : '本地线稿');
      el.metaModel.textContent = modelLabel;
      el.metaTime.textContent = elapsed.toFixed(1) + ' s';
      el.download.disabled = false;
      el.compareBtn.disabled = false;
      setStatus('简笔画完成 · ' + (onlineUsed ? 'DeepSeek 联网' : '本地线稿'), 'ready');
      setEngine('ready', onlineUsed ? 'DeepSeek 联网' : '本地线稿');
      pushHistory(state.current);
      if (state.compareRequested) {
        setCompare(true);
        el.compareToggle.checked = true;
      }
      toast('简笔画完成 · ' + elapsed.toFixed(1) + ' 秒' + (onlineUsed ? ' · DeepSeek' : ' · 本地'));
    } catch (err) {
      console.error(err);
      setStatus('简笔画失败：' + String(err && err.message || err).slice(0, 70), 'error');
      setEngine('error', '简笔画失败');
      toast('简笔画失败：' + String(err && err.message || err).slice(0, 90));
      if (!state.current) el.empty.hidden = false;
    } finally {
      state.busy = false;
      updateGenerateState();
      hideLoading(180);
    }
  }

  async function runGenerate(event) {
    if (event) event.preventDefault();
    if (state.busy) return;
    if (state.master === 'sketch') {
      await runSketchGenerate();
      return;
    }

    if (!state.styleImage) {
      toast('先上传一幅画，或点一张公版名画');
      el.styleDrop.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (state.mode === 'image' && !state.contentImage) {
      toast('切到了底稿模式，先上传一张底稿或照片');
      el.contentDrop.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (state.quality === 'online' && el.onlineProvider.value === 'deepseek' && !getDeepSeekKey()) {
      promptForDeepSeekKey();
      return;
    }
    if (location.protocol === 'file:') {
      setStatus('file:// 不能加载模型，请用 start.bat 打开', 'error');
      setEngine('error', '需要本地服务器');
      toast('直接双击打不开模型：请双击 start.bat，或放到 GitHub Pages 上');
      return;
    }

    state.busy = true;
    state.compareRequested = el.compareToggle.checked;
    state.current = null;
    state.aiPlan = null;
    renderAIPlan(null);
    updateGenerateState();
    setCompare(false);
    el.download.disabled = true;
    el.compareBtn.disabled = true;
    el.canvasTag.hidden = true;
    el.empty.hidden = true;
    setEngine('busy', '准备迁移…');
    setStatus('正在准备模型…', 'busy');
    setLoading('正在准备模型…', '第一次会慢一点', 5);

    const prompt = (el.prompt.value || '').trim() || '雪山日出，云海翻涌';
    const seed = parseInt(el.seed.value, 10) || 2026;

    try {
      await initEngine(function (text, sub, percent) {
        setLoading(text, sub, percent);
      });

      const bottleneck = await getBottleneck(function (text, sub, percent) {
        setLoading(text, sub, percent);
      });

      const useOnline = state.quality === 'online' && state.mode === 'text';
      let base = null;
      let onlineUsed = false;
      let onlineFailed = '';

      if (useOnline) {
        try {
          base = fitImage(await generateOnlineBase(prompt, seed, function (text, sub, percent) {
            setLoading(text, sub, percent);
          }), state.size);
          onlineUsed = true;
        } catch (err) {
          onlineFailed = String(err && err.message || err);
          console.warn('online base failed', err);
          state.aiPlan = null;
          renderAIPlan(null);
          updateOnlineStatus('error', '联网失败 · 回落本地');
          setStatus('联网失败，改用本地构图…', 'busy');
          toast('联网作画未成功，改用本地构图：' + onlineFailed.slice(0, 56), 4200);
        }
      }

      if (!base) {
        setLoading('正在铺构图底稿…', state.mode === 'text' ? '文字 → 构图' : '保留原图构图', 86);
        await tf.nextFrame();
        if (state.mode === 'image') {
          base = fitImage(state.contentImage, state.size);
        } else {
          base = window.YaoSketch.build(prompt, state.size, seed);
        }
      }
      state.lastBase = base;
      paintBase(base);

      setLoading('正在迁移笔触…',
        engine.warmed ? 'WebGL 推理 · ' + state.size + ' × ' + state.size
          : '首次推理要编译 WebGL 着色器，可能稍慢',
        92);
      await tf.nextFrame();
      const t0 = performance.now();
      const stylized = await stylize(base, bottleneck, localQuality(), state.size);
      engine.warmed = true;
      const elapsed = (performance.now() - t0) / 1000;

      let modelLabel = MODEL_LABEL[state.quality];
      if (state.quality === 'online') {
        if (onlineUsed) modelLabel = state.aiPlan ? 'DeepSeek 策划 · 联网底稿' : '联网 · 在线底稿';
        else if (state.mode === 'image') modelLabel = '照片底稿 · 本地迁移';
        else modelLabel = '联网失败 · 本地迁移';
      }
      const aiTag = onlineUsed ? (state.aiPlan ? ' · DeepSeek 策划' : ' · 联网底稿') : '';

      paintArt(base, stylized, state.strength / 100);
      state.current = {
        baseURL: base.toDataURL('image/png'),
        artURL: el.art.toDataURL('image/png'),
        label: state.mode === 'text' ? prompt : state.contentName,
        styleName: state.styleName,
        model: modelLabel,
        time: elapsed,
        strength: state.strength,
        size: state.size,
        online: onlineUsed,
        plan: state.aiPlan,
        master: 'style'
      };

      el.canvasTag.hidden = false;
      el.canvasTag.textContent = '画风：' + state.styleName + aiTag;
      el.metaModel.textContent = modelLabel;
      el.metaTime.textContent = elapsed.toFixed(1) + ' s';
      el.download.disabled = false;
      el.compareBtn.disabled = false;
      setStatus('画好了 · 画风强度 ' + state.strength + '%' + aiTag, 'ready');
      setEngine('ready', engine.backend.toUpperCase() + ' 引擎就绪');

      pushHistory(state.current);
      if (state.compareRequested) {
        setCompare(true);
        el.compareToggle.checked = true;
      }
      toast('迁移完成 · ' + elapsed.toFixed(1) + ' 秒' + aiTag);
    } catch (err) {
      console.error(err);
      const msg = String(err && err.message || err);
      if (msg === 'FILE_PROTOCOL' || location.protocol === 'file:') {
        setStatus('file:// 不能加载模型，请用 start.bat 打开', 'error');
        setEngine('error', '需要本地服务器');
        toast('请双击 start.bat，或把网站放到 GitHub Pages 上再试');
      } else {
        setStatus('迁移失败：' + msg.slice(0, 70), 'error');
        setEngine('error', '迁移失败');
        toast('迁移失败：' + msg.slice(0, 90));
        if (state.quality === 'online') updateOnlineStatus('error', '迁移失败');
      }
      if (!state.current) el.empty.hidden = false;
    } finally {
      state.busy = false;
      updateGenerateState();
      hideLoading(180);
    }
  }

  /* ---------- 历史 ---------- */

  function pushHistory(item) {
    state.history.unshift(item);
    if (state.history.length > 8) state.history.length = 8;
    renderHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      el.history.innerHTML = '<p class="history-empty">生成后会在这里留下缩略图，点一下就能回到那一张。</p>';
      el.histCount.textContent = '0 / 8';
      return;
    }
    el.history.innerHTML = state.history.map(function (item, i) {
      const label = escapeHTML((item.label || '未命名').slice(0, 16));
      return '<button type="button" class="history-item" data-index="' + i + '" title="' +
        escapeHTML(item.label || '') + ' · ' + escapeHTML(item.styleName) + '">' +
        '<img src="' + item.artURL + '" alt="第 ' + (i + 1) + ' 张迁移作品" loading="lazy" />' +
        '<em>' + (i + 1 < 10 ? '0' + (i + 1) : i + 1) + ' · ' + label + '</em>' +
        '</button>';
    }).join('');
    el.histCount.textContent = state.history.length + ' / 8';
  }

  async function restoreHistory(index) {
    const item = state.history[index];
    if (!item || state.busy) return;
    try {
      const itemMaster = item.master || 'style';
      if (state.master !== itemMaster) setMaster(itemMaster, true);
      const size = item.size || 512;
      state.size = size;
      setCanvasSize(el.baseCanvas, size);
      setCanvasSize(el.art, size);
      state.lastBase = await loadImage(item.baseURL);
      const artImg = await loadImage(item.artURL);
      const bctx = el.baseCanvas.getContext('2d');
      bctx.clearRect(0, 0, size, size);
      bctx.drawImage(state.lastBase, 0, 0, size, size);
      const actx = el.art.getContext('2d');
      actx.clearRect(0, 0, size, size);
      actx.drawImage(artImg, 0, 0, size, size);
      el.empty.hidden = true;
      el.download.disabled = false;
      el.compareBtn.disabled = false;
      state.aiPlan = item.plan || null;
      renderAIPlan(itemMaster === 'style' ? state.aiPlan : null);
      el.canvasTag.hidden = false;
      if (itemMaster === 'sketch') {
        el.canvasTag.textContent = '简笔画 · ' + (item.online ? 'DeepSeek 联网' : '本地线稿');
      } else {
        el.canvasTag.textContent = '画风：' + item.styleName +
          (item.plan ? ' · DeepSeek 策划' : (item.online ? ' · 联网底稿' : ''));
      }
      el.metaModel.textContent = item.model;
      el.metaTime.textContent = item.time.toFixed(1) + ' s';
      setStatus('回看 · ' + (index + 1) + ' / ' + state.history.length, 'ready');
      setCompare(true);
      el.compareToggle.checked = true;
      Array.prototype.forEach.call(el.history.querySelectorAll('.history-item'), function (b, i) {
        b.classList.toggle('is-on', i === index);
      });
      toast('已回到这一张 · ' + item.label.slice(0, 24));
    } catch (err) {
      toast('这张图读取失败');
    }
  }

  /* ---------- 对比 / 下载 ---------- */

  function updateCompare(value) {
    const amount = clamp(parseInt(value, 10) || 0, 0, 100);
    // value = 成画占比：0% 显示底稿，100% 显示成画。
    el.canvasShell.style.setProperty('--compare', String(amount / 100));
  }

  function setCompare(on) {
    const has = !!state.lastBase;
    state.comparing = !!on && has;
    el.canvasShell.classList.toggle('is-compare', state.comparing);
    el.compareUI.hidden = true;
    el.compareRow.hidden = !state.comparing;
    if (el.compareHint) {
      el.compareHint.hidden = !state.comparing;
      el.compareHint.textContent = state.master === 'sketch'
        ? '默认显示简笔画；往左拖，看原图'
        : '默认显示成画；往左拖，看底稿';
    }
    el.compareBtn.textContent = state.comparing ? '关闭对比' : (state.master === 'sketch' ? '原图对比' : '画风对比');
    if (state.comparing) updateCompare(el.compareRange.value);
  }

  function downloadArt() {
    if (!state.current) {
      toast('先生成一张画');
      return;
    }
    el.art.toBlob(function (blob) {
      if (!blob) { toast('导出失败，请重试'); return; }
      const a = document.createElement('a');
      const d = new Date();
      a.href = URL.createObjectURL(blob);
      a.download = 'yao-style-' +
        d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' +
        pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      toast('PNG 已开始下载');
    }, 'image/png');
  }

  /* ---------- 事件 ---------- */

  function bindDrop(label, input, handler) {
    ['dragenter', 'dragover'].forEach(function (type) {
      label.addEventListener(type, function (e) {
        e.preventDefault();
        e.stopPropagation();
        label.classList.add('is-drag');
      });
    });
    ['dragleave', 'dragend', 'drop'].forEach(function (type) {
      label.addEventListener(type, function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (type !== 'dragleave' || e.relatedTarget === null) label.classList.remove('is-drag');
      });
    });
    label.addEventListener('drop', function (e) {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handler(file);
    });
    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      if (file) handler(file);
      input.value = '';
    });
  }

  bindDrop(el.styleDrop, el.styleFile, setStyleFromFile);

  bindDrop(el.contentDrop, el.contentFile, async function (file) {
    if (state.busy) {
      toast('正在迁移，完成后再换底稿');
      return;
    }
    try {
      const result = await readFile(file);
      setContent(result.img, file.name.replace(/\.[^.]+$/, ''), result.url);
      switchMode('image');
    } catch (err) {
      toast(err.message);
    }
  });

  el.samples.addEventListener('click', function (e) {
    const btn = e.target.closest('.sample');
    if (!btn || state.busy) return;
    loadSample(btn.dataset.sample);
  });

  el.prompt.addEventListener('input', function () {
    el.promptCount.textContent = el.prompt.value.length + ' / 120';
  });
  el.chips.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-p]');
    if (!btn) return;
    el.prompt.value = btn.dataset.p;
    el.promptCount.textContent = el.prompt.value.length + ' / 120';
    el.prompt.focus();
  });

  el.dice.addEventListener('click', function () {
    el.seed.value = String(Math.floor(Math.random() * 999999) + 1);
  });

  el.strength.addEventListener('input', function () {
    state.strength = parseInt(el.strength.value, 10) || 0;
    el.vStrength.textContent = state.strength;
    el.strength.style.setProperty('--fill', state.strength + '%');
  });

  el.sizeSeg.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-size]');
    if (!btn || state.busy) return;
    state.size = parseInt(btn.dataset.size, 10);
    Array.prototype.forEach.call(el.sizeSeg.querySelectorAll('button'), function (b) {
      b.classList.toggle('is-on', b === btn);
    });
  });

  el.qualitySeg.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-quality]');
    if (!btn || state.busy) return;
    state.quality = btn.dataset.quality;
    Array.prototype.forEach.call(el.qualitySeg.querySelectorAll('button'), function (b) {
      b.classList.toggle('is-on', b === btn);
    });
    el.metaModel.textContent = state.master === 'sketch'
      ? (state.quality === 'online' ? 'DeepSeek 简笔画' : '本地简笔画')
      : MODEL_LABEL[state.quality];
    if (state.master === 'sketch') {
      setEngine('ready', state.quality === 'online' ? 'DeepSeek 联网' : '本地线稿');
    }
    el.onlinePanel.hidden = state.quality !== 'online';
    if (state.master === 'sketch') {
      updateOnlineStatus();
    }
    if (state.quality === 'online' && state.master === 'style') {
      updateOnlineStatus();
      if (state.mode === 'image') {
        updateOnlineStatus('', '照片底稿 · 本地迁移');
      }
    }
  });

  el.onlineConfigBtn.addEventListener('click', function () {
    el.onlineConfig.hidden = !el.onlineConfig.hidden;
  });
  el.onlineProvider.addEventListener('change', updateOnlineVisibility);
  el.onlineKey.addEventListener('input', function () {
    onlineConfig.key = el.onlineKey.value.trim();
    if (state.master === 'sketch') onlineConfig.provider = 'deepseek';
    updateOnlineStatus();
  });
  el.onlineModel.addEventListener('input', function () { updateOnlineStatus(); });
  el.onlineEndpoint.addEventListener('input', function () { updateOnlineStatus(); });
  el.onlineSave.addEventListener('click', saveOnlineConfig);

  Array.prototype.forEach.call(document.querySelectorAll('.master-tabs button'), function (btn) {
    btn.addEventListener('click', function () {
      if (state.busy) return;
      setMaster(btn.dataset.master);
    });
  });

  function setMaster(master, silent) {
    state.master = master === 'sketch' ? 'sketch' : 'style';
    el.studioRoot.dataset.master = state.master;
    Array.prototype.forEach.call(document.querySelectorAll('.master-tabs button'), function (b) {
      const on = b.dataset.master === state.master;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const sketch = state.master === 'sketch';
    el.onlinePanel.hidden = state.quality !== 'online';
    applyOnlinePanelMode();
    el.compareLeft.textContent = sketch ? '原图' : '底稿';
    el.compareRight.textContent = sketch ? '简笔画' : '成画';
    if (el.compareToggleLabel) {
      el.compareToggleLabel.textContent = sketch ? '生成后打开原图对比' : '生成后打开画风对比';
    }
    if (el.compareHint) {
      el.compareHint.textContent = sketch
        ? '默认显示简笔画；往左拖，看原图'
        : '默认显示成画；往左拖，看底稿';
    }
    if (sketch) {
      renderAIPlan(null);
      el.metaModel.textContent = state.quality === 'online' ? 'DeepSeek 简笔画' : '本地简笔画';
      setEngine('ready', state.quality === 'online' ? 'DeepSeek 联网' : '本地线稿');
    } else {
      renderAIPlan(state.aiPlan);
      el.metaModel.textContent = MODEL_LABEL[state.quality];
      if (engine.ready) setEngine('ready', engine.backend.toUpperCase() + ' 引擎就绪');
      else setEngine('', '引擎待命 · 首次点击加载');
    }
    updateGenerateState();
    if (state.lastBase) setCompare(state.comparing);
    if (!silent) {
      toast(sketch ? '已切到 简笔画大师' : '已切到 AI 迁移画风大师');
    }
  }

  Array.prototype.forEach.call(document.querySelectorAll('.mode-tabs button'), function (btn) {
    btn.addEventListener('click', function () {
      if (state.busy) return;
      switchMode(btn.dataset.mode);
    });
  });

  function switchMode(mode) {
    state.mode = mode;
    Array.prototype.forEach.call(document.querySelectorAll('.mode-tabs button'), function (b) {
      const on = b.dataset.mode === mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    el.textPane.hidden = mode !== 'text';
    el.imagePane.hidden = mode !== 'image';
    if (state.quality === 'online') {
      if (mode === 'image') updateOnlineStatus('', '照片底稿 · 本地迁移');
      else updateOnlineStatus();
    }
  }

  el.compareBtn.addEventListener('click', function () {
    setCompare(!state.comparing);
    el.compareToggle.checked = state.comparing;
  });

  el.compareToggle.addEventListener('change', function () {
    if (el.compareToggle.checked) {
      if (state.lastBase) {
        setCompare(true);
      } else {
        el.compareToggle.checked = false;
        toast('先生成一张画，才有底稿可以对比');
      }
    } else {
      setCompare(false);
    }
  });

  el.compareRange.addEventListener('input', function () {
    updateCompare(el.compareRange.value);
  });

  el.download.addEventListener('click', downloadArt);

  el.history.addEventListener('click', function (e) {
    const btn = e.target.closest('.history-item');
    if (!btn) return;
    restoreHistory(parseInt(btn.dataset.index, 10));
  });

  el.studio.addEventListener('submit', runGenerate);

  // 防止在页面上误拖文件时浏览器直接打开
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) { e.preventDefault(); });

  /* ---------- 初始化 ---------- */

  el.promptCount.textContent = el.prompt.value.length + ' / 120';
  el.strength.style.setProperty('--fill', el.strength.value + '%');
  el.vStrength.textContent = el.strength.value;
  state.strength = parseInt(el.strength.value, 10);
  loadOnlineConfig();
  syncOnlineForm();
  setCompare(false);
  setMaster('style', true);
  updateGenerateState();
  el.metaModel.textContent = MODEL_LABEL[state.quality];

  if (location.protocol === 'file:') {
    setEngine('error', 'file:// 不能加载模型');
    setStatus('请双击 start.bat 打开', 'error');
  } else {
    setEngine('', '引擎待命 · 首次点击加载');
    setStatus('等待第一张画');
  }

  console.log('%c AI 画风实验室 ', 'background:#c9a87c;color:#08080a', 'Magenta arbitrary style transfer · TFJS');
})();
