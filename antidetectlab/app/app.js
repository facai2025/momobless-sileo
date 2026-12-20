(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  /* ------------------------------------------------------------------ *
   *  iOS 防双击放大（兜底）
   *  某些 iOS 版本会无视 viewport 的 user-scalable=no，也不完全遵守
   *  touch-action。这里再拦截一次同一位置的快速双击，避免 WebClip 页面
   *  被误放大；输入框/文本域/下拉框不拦截，保留正常输入和文本选择。
   * ------------------------------------------------------------------ */
  (function preventDoubleTapZoom() {
    let lastTapAt = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    document.addEventListener('touchend', (event) => {
      if (event.touches && event.touches.length) return;
      const touch = event.changedTouches && event.changedTouches[0];
      if (!touch) return;
      const target = event.target;
      const tag = target && target.tagName ? target.tagName.toUpperCase() : '';
      const isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      const now = Date.now();
      const near = Math.abs(touch.clientX - lastTapX) <= 30 && Math.abs(touch.clientY - lastTapY) <= 30;
      if (!isEditable && near && now - lastTapAt <= 300) {
        event.preventDefault();
      }
      lastTapAt = now;
      lastTapX = touch.clientX;
      lastTapY = touch.clientY;
    }, { passive: false });
  })();

  /* ------------------------------------------------------------------ *
   *  随机数：mulberry32 + Box-Muller 高斯
   * ------------------------------------------------------------------ */
  let rand = Math.random;
  let gaussSpare = null;

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seedRng(seed) {
    rand = mulberry32(seed >>> 0);
    gaussSpare = null;
  }

  function gauss() {
    if (gaussSpare !== null) {
      const v = gaussSpare;
      gaussSpare = null;
      return v;
    }
    let u = 0, v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    const r = Math.sqrt(-2 * Math.log(u));
    const th = 2 * Math.PI * v;
    gaussSpare = r * Math.sin(th);
    return r * Math.cos(th);
  }

  const rnd = (a, b) => a + (b - a) * rand();
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

  function makeCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    return { canvas, ctx };
  }

  /* ------------------------------------------------------------------ *
   *  配置
   * ------------------------------------------------------------------ */
  const TEXT_W = 600;
  const TEXT_H = 240;

  // 种子池：固定 10,000 个互不相同的种子（1 - 10000）
  const SEED_POOL_START = 1;
  const SEED_POOL_SIZE = 10000;

  const TEXT_PRESETS = {
    classic: { label: '经典验证码', noise: 35, distort: 55, lines: 45, dots: 50, blur: 0.4, contrast: 100, elastic: 0, patches: 0, squeeze: 0, fakes: 0, chromatic: 0 },
    fog: { label: '雾化低对比', noise: 24, distort: 30, lines: 25, dots: 40, blur: 0.8, contrast: 60, elastic: 0, patches: 0, squeeze: 0, fakes: 0, chromatic: 0 },
    heavy: { label: '强噪声干扰', noise: 72, distort: 48, lines: 65, dots: 72, blur: 0.3, contrast: 92, elastic: 20, patches: 18, squeeze: 25, fakes: 25, chromatic: 25 },
    minimal: { label: '极简细线', noise: 14, distort: 20, lines: 8, dots: 12, blur: 0, contrast: 100, elastic: 0, patches: 0, squeeze: 0, fakes: 0, chromatic: 0 },
    adversarial: { label: 'AI 对抗级（强化）', noise: 58, distort: 66, lines: 58, dots: 68, blur: 0.3, contrast: 90, elastic: 45, patches: 30, squeeze: 45, fakes: 45, chromatic: 45 }
  };

  const IMAGE_PRESETS = {
    subtle: { label: '细微纹理', imgNoise: 12, imgDistort: 10, imgColor: 12, imgBlock: 10, imgBlur: 0, imgContrast: 100, imgElastic: 0, imgChromatic: 0 },
    light: { label: '轻度扰动', imgNoise: 22, imgDistort: 20, imgColor: 25, imgBlock: 20, imgBlur: 0, imgContrast: 100, imgElastic: 0, imgChromatic: 0 },
    medium: { label: '中度扰动', imgNoise: 35, imgDistort: 40, imgColor: 35, imgBlock: 35, imgBlur: 0, imgContrast: 100, imgElastic: 0, imgChromatic: 0 },
    strong: { label: '强扰动', imgNoise: 60, imgDistort: 65, imgColor: 55, imgBlock: 60, imgBlur: 0.4, imgContrast: 95, imgElastic: 25, imgChromatic: 20 },
    adversarial: { label: 'AI 对抗级（强化）', imgNoise: 65, imgDistort: 70, imgColor: 55, imgBlock: 55, imgBlur: 0.3, imgContrast: 95, imgElastic: 50, imgChromatic: 45 }
  };

  const DEFAULT_PRESET = { text: 'adversarial', image: 'adversarial' };

  const TEXT_SLIDER_IDS = ['noise', 'distort', 'lines', 'dots', 'blur', 'contrast', 'elastic', 'patches', 'squeeze', 'fakes', 'chromatic'];
  const IMAGE_SLIDER_IDS = ['imgNoise', 'imgDistort', 'imgColor', 'imgBlock', 'imgBlur', 'imgContrast', 'imgElastic', 'imgChromatic'];
  const STORAGE_KEY = 'antidetectlab.state.v1';
  const IDB_NAME = 'antidetectlab';
  const IDB_STORE = 'images';

  const state = {
    mode: 'text',
    img: null,
    imgName: '',
    imgDemo: false,
    bgImg: null,
    bgName: '',
    lastSeed: 1
  };
  let persistenceReady = false;

  /* ------------------------------------------------------------------ *
   *  文字模式绘制
   * ------------------------------------------------------------------ */
  function drawLandscapeScene(ctx, W, H) {
    const palettes = [
      ['#0b2a5b', '#3f6fb5', '#f4a261'],
      ['#1e3c72', '#3a6fb0', '#bfe3ff'],
      ['#2b1055', '#7597de', '#ffb86b'],
      ['#0d3b4f', '#2a7f8f', '#f6d365']
    ];
    const pal = pick(palettes);
    const horizon = H * rnd(0.56, 0.66);

    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, pal[0]);
    sky.addColorStop(0.6, pal[1]);
    sky.addColorStop(1, pal[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    // 太阳
    const sunX = rnd(W * 0.15, W * 0.85);
    const sunY = rnd(horizon * 0.22, horizon * 0.55);
    const sunR = rnd(H * 0.06, H * 0.13);
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 210, 120, 0.5)');
    glow.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 3, sunY - sunR * 3, sunR * 6, sunR * 6);
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 248, 220, 0.95)';
    ctx.fill();

    // 云
    const clouds = Math.floor(rnd(2, 5));
    for (let i = 0; i < clouds; i++) {
      ctx.save();
      ctx.globalAlpha = rnd(0.12, 0.28);
      ctx.fillStyle = '#ffffff';
      const cx = rnd(0, W);
      const cy = rnd(horizon * 0.08, horizon * 0.55);
      const cw = rnd(W * 0.08, W * 0.22);
      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        ctx.ellipse(cx + rnd(-cw * 0.5, cw * 0.5), cy + rnd(-cw * 0.12, cw * 0.12), cw * rnd(0.3, 0.6), cw * rnd(0.12, 0.25), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 远山
    const mountainCols = ['#7484b3', '#4d5d8e', '#2b3660'];
    for (let l = 0; l < 3; l++) {
      const baseY = horizon - H * 0.02 - l * H * 0.04;
      const amp = H * (0.22 - l * 0.05) * rnd(0.8, 1.2);
      const peaks = Math.floor(rnd(3, 6));
      const step = (W / peaks) * rnd(0.7, 1.2);
      ctx.beginPath();
      ctx.moveTo(0, horizon + H * 0.04);
      ctx.fillStyle = mountainCols[l];
      let px = -rnd(0, W * 0.1);
      while (px < W + step) {
        ctx.lineTo(px + step * 0.5, baseY - amp * rnd(0.45, 1));
        px += step;
        ctx.lineTo(px, baseY + amp * rnd(0.15, 0.4));
      }
      ctx.lineTo(W, horizon + H * 0.04);
      ctx.closePath();
      ctx.fill();
    }

    // 水面
    const water = ctx.createLinearGradient(0, horizon, 0, H);
    water.addColorStop(0, pal[1]);
    water.addColorStop(1, '#081a33');
    ctx.fillStyle = water;
    ctx.fillRect(0, horizon, W, H - horizon);

    // 水面反光
    for (let i = 0; i < 16; i++) {
      ctx.globalAlpha = rnd(0.05, 0.18);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rnd(0, W), horizon + rnd(H * 0.03, H * 0.35), rnd(W * 0.05, W * 0.2), rnd(0.5, 2));
    }
    for (let i = 0; i < 9; i++) {
      ctx.globalAlpha = rnd(0.12, 0.32);
      ctx.fillStyle = 'rgb(255, 228, 160)';
      const w = sunR * (1.25 - i * 0.09) * rnd(0.7, 1.2);
      ctx.fillRect(sunX - w / 2 + rnd(-W * 0.03, W * 0.03), horizon + H * 0.02 + i * H * 0.032, w, rnd(1, 2.6));
    }
    ctx.globalAlpha = 1;

    // 前景草岸
    ctx.fillStyle = '#10261a';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H * 0.9);
    ctx.quadraticCurveTo(W * 0.4, H * 0.84, W, H * 0.93);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // 树
    const trees = Math.floor(rnd(2, 5));
    for (let i = 0; i < trees; i++) {
      const tx = rnd(W * 0.03, W * 0.97);
      const baseY = H * rnd(0.84, 0.96);
      const th = rnd(H * 0.16, H * 0.34);
      ctx.fillStyle = '#1a1410';
      ctx.fillRect(tx - th * 0.03, baseY - th * 0.45, th * 0.06, th * 0.5);
      ctx.fillStyle = `hsl(${rnd(95, 150)}, ${rnd(30, 55)}%, ${rnd(12, 26)}%)`;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.ellipse(tx + rnd(-th * 0.25, th * 0.25), baseY - th * rnd(0.55, 0.95), th * rnd(0.2, 0.35), th * rnd(0.15, 0.28), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 飞鸟
    ctx.strokeStyle = 'rgba(15, 15, 25, 0.55)';
    ctx.lineWidth = Math.max(1, H * 0.005);
    for (let i = 0; i < 4; i++) {
      const bx = rnd(W * 0.1, W * 0.9);
      const by = rnd(H * 0.08, horizon * 0.5);
      const bs = rnd(H * 0.015, H * 0.03);
      ctx.beginPath();
      ctx.moveTo(bx - bs, by);
      ctx.quadraticCurveTo(bx - bs * 0.4, by - bs * 0.6, bx, by);
      ctx.quadraticCurveTo(bx + bs * 0.4, by - bs * 0.6, bx + bs, by);
      ctx.stroke();
    }
  }

  function drawBuildingScene(ctx, W, H) {
    const palettes = [
      ['#0f2027', '#203a43', '#5a7d8a'],
      ['#1a2980', '#3a6fb0', '#c9e4ff'],
      ['#2b1055', '#6a6fd0', '#f9c74f'],
      ['#232526', '#4a4a52', '#ffb347']
    ];
    const pal = pick(palettes);
    const horizon = H * rnd(0.76, 0.84);

    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, pal[0]);
    sky.addColorStop(0.55, pal[1]);
    sky.addColorStop(1, pal[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    // 太阳 / 月亮
    const sunX = rnd(W * 0.15, W * 0.85);
    const sunY = rnd(H * 0.08, horizon * 0.45);
    const sunR = rnd(H * 0.05, H * 0.11);
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.9)');
    glow.addColorStop(0.35, 'rgba(255, 190, 110, 0.45)');
    glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 3, sunY - sunR * 3, sunR * 6, sunR * 6);
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 246, 214, 0.92)';
    ctx.fill();

    // 远处楼群剪影
    const skyline = (baseY, minH, maxH, color, minW, maxW) => {
      ctx.fillStyle = color;
      let sx = -rnd(0, W * 0.05);
      while (sx < W) {
        const bw = rnd(minW, maxW);
        const bh = rnd(minH, maxH);
        ctx.fillRect(sx, baseY - bh, bw, bh);
        sx += bw + rnd(0, Math.max(1, W * 0.006));
      }
    };
    skyline(horizon, H * 0.2, H * 0.46, 'rgba(22, 32, 62, 0.68)', W * 0.04, W * 0.09);
    skyline(horizon, H * 0.14, H * 0.38, 'rgba(11, 18, 40, 0.9)', W * 0.05, W * 0.12);

    // 近景建筑（带窗户）
    let x = -rnd(0, W * 0.05);
    while (x < W) {
      const bw = rnd(W * 0.08, W * 0.19);
      const bh = rnd(H * 0.32, H * 0.62);
      const top = horizon - bh;
      ctx.fillStyle = `hsl(${rnd(205, 232)}, ${rnd(10, 26)}%, ${rnd(10, 26)}%)`;
      ctx.fillRect(x, top, bw, bh);

      const cols = Math.max(2, Math.floor(bw / (W * 0.022)));
      const rows = Math.max(3, Math.floor(bh / (H * 0.05)));
      const padX = bw / (cols * 5);
      const padY = bh / (rows * 7);
      const cw = (bw - padX * 2) / cols;
      const ch = (bh - padY * 2) / rows;
      for (let ry = 0; ry < rows; ry++) {
        for (let cx = 0; cx < cols; cx++) {
          if (rand() < 0.42) {
            ctx.fillStyle = `hsla(${rnd(30, 55)}, 85%, ${rnd(60, 85)}%, ${rnd(0.5, 0.95)})`;
            ctx.fillRect(x + padX + cx * cw + cw * 0.18, top + padY + ry * ch + ch * 0.22, cw * 0.64, ch * 0.5);
          }
        }
      }

      ctx.fillStyle = 'rgba(8, 12, 24, 0.92)';
      ctx.fillRect(x - 1, top - 3, bw + 2, 5);

      x += bw + rnd(W * 0.008, W * 0.035);
    }

    // 街面
    const street = ctx.createLinearGradient(0, horizon, 0, H);
    street.addColorStop(0, '#2c3440');
    street.addColorStop(1, '#0c1017');
    ctx.fillStyle = street;
    ctx.fillRect(0, horizon, W, H - horizon);

    // 路灯光斑
    const lights = Math.floor(rnd(3, 7));
    for (let i = 0; i < lights; i++) {
      const lx = rnd(W * 0.03, W * 0.97);
      const ly = horizon + rnd(H * 0.02, H * 0.12);
      const lr = rnd(H * 0.03, H * 0.07);
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
      g.addColorStop(0, 'rgba(255, 224, 150, 0.6)');
      g.addColorStop(1, 'rgba(255, 224, 150, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 路面车道线
    ctx.strokeStyle = 'rgba(230, 220, 180, 0.5)';
    ctx.lineWidth = Math.max(1.5, H * 0.008);
    ctx.setLineDash([W * 0.04, W * 0.035]);
    ctx.beginPath();
    ctx.moveTo(W * 0.5, horizon + H * 0.02);
    ctx.lineTo(W * 0.5 + W * 0.03, H);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function textBackground(ctx, W, H, p) {
    if (p.bg === 'custom') {
      const img = state.bgImg;
      if (img) {
        const sw = img.naturalWidth || img.width;
        const sh = img.naturalHeight || img.height;
        const scale = Math.max(W / sw, H / sh);
        const dw = sw * scale;
        const dh = sh * scale;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = `hsl(${rnd(20, 60)}, ${rnd(14, 38)}%, ${rnd(84, 94)}%)`;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    if (p.bg === 'landscape' || p.bg === 'building') {
      if (p.bg === 'landscape') drawLandscapeScene(ctx, W, H);
      else drawBuildingScene(ctx, W, H);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const dark = p.bg === 'dark';
    let base;
    if (dark) base = `hsl(${rnd(205, 260)}, ${rnd(20, 40)}%, ${rnd(8, 15)}%)`;
    else if (p.bg === 'color') base = `hsl(${rnd(0, 360)}, ${rnd(45, 75)}%, ${rnd(42, 66)}%)`;
    else base = `hsl(${rnd(20, 60)}, ${rnd(14, 38)}%, ${rnd(84, 94)}%)`;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);

    // 柔和色斑
    for (let i = 0; i < 6; i++) {
      const cx = rnd(0, W);
      const cy = rnd(0, H);
      const r = rnd(H * 0.25, H * 0.85);
      const hue = rnd(0, 360);
      const l = dark ? rnd(25, 55) : rnd(55, 92);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `hsla(${hue}, ${rnd(35, 85)}%, ${l}%, ${rnd(0.08, 0.24)})`);
      g.addColorStop(1, `hsla(${hue}, ${rnd(35, 85)}%, ${l}%, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    // 背景细线
    const n = 2 + Math.round((p.lines / 100) * 4);
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.globalAlpha = rnd(0.1, 0.28);
      ctx.strokeStyle = `hsl(${rnd(0, 360)}, ${rnd(30, 70)}%, ${dark ? rnd(45, 75) : rnd(25, 55)}%)`;
      ctx.lineWidth = rnd(0.7, 2.2);
      ctx.beginPath();
      ctx.moveTo(rnd(-0.05, 0.35) * W, rnd(0, 1) * H);
      ctx.bezierCurveTo(
        rnd(0.2, 0.5) * W, rnd(-0.2, 1.2) * H,
        rnd(0.5, 0.8) * W, rnd(-0.2, 1.2) * H,
        rnd(0.65, 1.05) * W, rnd(0, 1) * H
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  function addLines(ctx, W, H, p) {
    const n = Math.round((p.lines / 100) * 11);
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.globalAlpha = rnd(0.35, 0.78);
      ctx.strokeStyle = `hsl(${rnd(0, 360)}, ${rnd(45, 90)}%, ${rnd(25, 62)}%)`;
      ctx.lineWidth = rnd(0.8, 2.0);
      ctx.beginPath();
      ctx.moveTo(rnd(-0.1, 0.35) * W, rnd(0, 1) * H);
      ctx.bezierCurveTo(
        rnd(0.15, 0.45) * W, rnd(-0.25, 1.25) * H,
        rnd(0.55, 0.85) * W, rnd(-0.25, 1.25) * H,
        rnd(0.65, 1.1) * W, rnd(0, 1) * H
      );
      ctx.stroke();
      ctx.restore();
    }

    const m = Math.round((p.lines / 100) * 6);
    for (let i = 0; i < m; i++) {
      ctx.save();
      ctx.globalAlpha = rnd(0.3, 0.7);
      ctx.strokeStyle = `hsl(${rnd(0, 360)}, ${rnd(45, 85)}%, ${rnd(25, 60)}%)`;
      ctx.lineWidth = rnd(0.8, 1.6);
      const cx = rnd(0, W);
      const cy = rnd(0, H);
      const r = rnd(H * 0.12, H * 0.5);
      const a0 = rnd(0, Math.PI * 2);
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a0 + rnd(0.5, Math.PI * 1.2));
      ctx.stroke();
      ctx.restore();
    }
  }

  function addDots(ctx, W, H, p) {
    const n = Math.round((p.dots / 100) * (W * H) / 780);
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.globalAlpha = rnd(0.25, 0.8);
      ctx.fillStyle = `hsl(${rnd(0, 360)}, ${rnd(35, 90)}%, ${rnd(20, 70)}%)`;
      if (rand() < 0.25) {
        ctx.fillRect(rnd(0, W), rnd(0, H), rnd(1, 4), rnd(1, 4));
      } else {
        ctx.beginPath();
        ctx.arc(rnd(0, W), rnd(0, H), rnd(0.4, 1.7), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function addFakeChars(ctx, W, H, count, fontStack, fontSize, hues, dark, alphaMin, alphaMax) {
    if (count <= 0) return;
    const pool = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghjkmnpqrstuvwxyz防检测图片生成样本文本乱码测试';
    for (let i = 0; i < count; i++) {
      const ch = pool[Math.floor(rand() * pool.length)];
      const size = fontSize * rnd(0.4, 0.95);
      const hue = hues[Math.floor(rand() * hues.length)];
      ctx.save();
      ctx.translate(rnd(0, W), rnd(0, H));
      ctx.rotate(rnd(-0.9, 0.9));
      ctx.font = `${pick([500, 700])} ${size}px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = rnd(alphaMin, alphaMax);
      ctx.fillStyle = `hsl(${hue}, ${rnd(30, 75)}%, ${dark ? rnd(55, 85) : rnd(18, 45)}%)`;
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }
  }

  function addPatches(ctx, W, H, p) {
    const n = Math.round(((p.patches || 0) / 100) * 13);
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.globalAlpha = rnd(0.28, 0.66);
      ctx.fillStyle = `hsl(${rnd(0, 360)}, ${rnd(35, 85)}%, ${rnd(35, 75)}%)`;
      const kind = rand();
      const x = rnd(0, W);
      const y = rnd(0, H);
      if (kind < 0.5) {
        const w = rnd(W * 0.06, W * 0.35);
        const h = rnd(H * 0.05, H * 0.3);
        ctx.fillRect(x - w / 2, y - h / 2, w, h);
      } else if (kind < 0.82) {
        const rx = rnd(W * 0.03, W * 0.18);
        const ry = rnd(H * 0.03, H * 0.22);
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rnd(0, Math.PI), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = rnd(4, 12);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + rnd(-W * 0.3, W * 0.3), y + rnd(-H * 0.4, H * 0.4));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function renderText(p) {
    const W = TEXT_W;
    const H = TEXT_H;
    const base = makeCanvas(W, H);
    const ctx = base.ctx;

    textBackground(ctx, W, H, p);

    const source = (p.text || '').trim() || '示例';
    const family = p.font;
    const fontStack = `"${family}", "Microsoft YaHei", "PingFang SC", sans-serif`;
    const autoWrap = p.autoWrap !== false;
    const weight = pick([600, 700, 800]);
    const baseFont = 100;
    const squeeze = Math.max(0, Math.min(1, (p.squeeze || 0) / 100));
    const spacingFactor = 0.08 - 0.13 * squeeze;
    const maxWidth = W * 0.86;
    const lineHeightFactor = 1.18;

    // 以 100px 为基准测量字形宽度，之后按字号等比缩放
    ctx.font = `${weight} ${baseFont}px ${fontStack}`;
    const widthCache = new Map();
    const baseWidth = (ch) => {
      let w = widthCache.get(ch);
      if (w === undefined) {
        w = ctx.measureText(ch).width || baseFont * 0.5;
        widthCache.set(ch, w);
      }
      return w;
    };

    const explicitLines = source.split(/\r?\n/);

    // 连续的英文字母/数字视为一个单词，其余字符（包括中文）逐个成 token
    const tokenize = (chars) => {
      const tokens = [];
      let word = null;
      for (const ch of chars) {
        if (/[A-Za-z0-9]/.test(ch)) {
          if (!word) {
            word = [];
            tokens.push(word);
          }
          word.push(ch);
        } else {
          word = null;
          tokens.push([ch]);
        }
      }
      return tokens;
    };

    const wrapLine = (chars, fontSize) => {
      if (chars.length === 0) return [[]];
      if (!autoWrap) return [chars];
      const k = fontSize / baseFont;
      const sp = spacingFactor * fontSize;
      const tokens = tokenize(chars);
      const lines = [];
      let cur = [];
      let curW = 0;

      const tokenWidth = (tok) => {
        let w = 0;
        for (const ch of tok) w += baseWidth(ch) * k + sp;
        return w;
      };
      const pushLine = () => {
        while (cur.length) {
          const last = cur[cur.length - 1];
          if (last.length === 1 && last[0] === ' ') cur.pop();
          else break;
        }
        lines.push([].concat(...cur));
        cur = [];
        curW = 0;
      };

      for (const tok of tokens) {
        const tw = tokenWidth(tok);
        const isSpace = tok.length === 1 && tok[0] === ' ';
        if (cur.length === 0 && isSpace) continue;
        if (curW + tw <= maxWidth + 0.001) {
          cur.push(tok);
          curW += tw;
          continue;
        }
        if (cur.length > 0) pushLine();
        if (isSpace) continue;
        if (tw <= maxWidth + 0.001) {
          cur.push(tok);
          curW = tw;
          continue;
        }
        // 单词本身超宽时按字符强拆
        for (const ch of tok) {
          const cw = baseWidth(ch) * k + sp;
          if (cur.length > 0 && curW + cw > maxWidth + 0.001) pushLine();
          cur.push([ch]);
          curW += cw;
        }
      }
      if (cur.length > 0) pushLine();
      if (lines.length === 0) lines.push([]);
      return lines;
    };

    const lineWidth = (chars, fontSize) => {
      const k = fontSize / baseFont;
      const sp = spacingFactor * fontSize;
      let w = 0;
      for (const ch of chars) w += baseWidth(ch) * k + sp;
      return w;
    };

    // 二分搜索能放下的最大字号（行数越多字号自动越小）
    let lo = 2;
    let hi = Math.max(8, H * 0.62);
    let layout = null;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      const wrapped = [];
      for (const chars of explicitLines) {
        const parts = wrapLine(Array.from(chars), mid);
        for (const part of parts) wrapped.push(part);
      }
      const blockH = mid + (wrapped.length - 1) * mid * lineHeightFactor;
      let maxLW = 0;
      for (const lineChars of wrapped) maxLW = Math.max(maxLW, lineWidth(lineChars, mid));
      if (blockH <= H * 0.84 && maxLW <= maxWidth + 0.75) {
        layout = { fontSize: mid, lines: wrapped };
        lo = mid;
      } else {
        hi = mid;
      }
    }
    if (!layout) {
      const f = 2;
      const wrapped = [];
      for (const chars of explicitLines) {
        const parts = wrapLine(Array.from(chars), f);
        for (const part of parts) wrapped.push(part);
      }
      layout = { fontSize: f, lines: wrapped };
    }

    const fontSize = layout.fontSize;
    const lines = layout.lines;
    const k = fontSize / baseFont;
    const spacing = spacingFactor * fontSize;
    const lineHeight = fontSize * lineHeightFactor;
    const firstCenterY = H * 0.5 - ((lines.length - 1) * lineHeight) / 2;
    const amp = p.distort / 100;

    const dark = p.bg === 'dark' || p.bg === 'landscape' || p.bg === 'building' || p.bg === 'custom';
    const outlineLum = p.bg === 'dark' ? 88 : 16;
    const primaryHue = rnd(0, 360);
    const hues = [
      primaryHue,
      (primaryHue + rnd(90, 170)) % 360,
      (primaryHue + rnd(190, 280)) % 360
    ];
    const lumLow = dark ? 62 : (p.bg === 'color' ? 12 : 22);
    const lumHigh = dark ? 86 : (p.bg === 'color' ? 34 : 44);

    const fakeTotal = Math.round(((p.fakes || 0) / 100) * 40);
    const fakeBg = Math.ceil(fakeTotal * 0.55);
    const fakeFg = fakeTotal - fakeBg;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    addFakeChars(ctx, W, H, fakeBg, fontStack, fontSize, hues, dark, 0.1, 0.3);

    for (let li = 0; li < lines.length; li++) {
      const lineChars = lines[li];
      if (!lineChars.length) continue;
      const lineW = lineWidth(lineChars, fontSize);
      let cursor = (W - lineW) / 2;
      const lineCenterY = firstCenterY + li * lineHeight;

      for (const ch of lineChars) {
        const w = baseWidth(ch) * k;
        const cx = cursor + w / 2 + rnd(-1, 1) * fontSize * (0.06 + squeeze * 0.06) * amp;
        const cy = lineCenterY + rnd(-1, 1) * fontSize * 0.12 * amp;
        const rot = rnd(-1, 1) * 0.22 * amp;
        const scale = 1 + rnd(-1, 1) * 0.14 * amp;
        const hue = hues[Math.floor(rand() * hues.length)];
        const lum = rnd(lumLow, lumHigh);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.scale(scale, scale);
        ctx.font = `${weight} ${fontSize}px ${fontStack}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        // 重影
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = `hsl(${(hue + 35) % 360}, 70%, ${lum}%)`;
        ctx.fillText(ch, -w / 2 + rnd(-1, 1) * fontSize * 0.07, rnd(-1, 1) * fontSize * 0.07);

        // 描边
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = Math.max(1, fontSize * 0.022);
        ctx.strokeStyle = `hsl(${hue}, 60%, ${outlineLum}%)`;
        ctx.strokeText(ch, -w / 2, 0);

        // 主字
        ctx.globalAlpha = 1;
        ctx.fillStyle = `hsl(${hue}, ${rnd(55, 92)}%, ${lum}%)`;
        ctx.fillText(ch, -w / 2, 0);
        ctx.restore();

        cursor += w + spacing;
      }
    }

    addFakeChars(ctx, W, H, fakeFg, fontStack, fontSize, hues, dark, 0.08, 0.22);
    addPatches(ctx, W, H, p);
    addLines(ctx, W, H, p);
    addDots(ctx, W, H, p);

    let canvas = base.canvas;
    if (p.distort > 0) {
      sliceShift(canvas, (p.distort / 100) * 6);
      canvas = warpCanvas(canvas, (p.distort / 100) * 10 + 0.2);
    }
    if ((p.elastic || 0) > 0) {
      canvas = elasticWarp(canvas, (p.elastic / 100) * 8 + 0.3);
    }
    if ((p.chromatic || 0) > 0) {
      canvas = chromaticShift(canvas, (p.chromatic / 100) * 4);
    }
    if (p.blur > 0) boxBlurCanvas(canvas, p.blur);
    pixelFX(canvas, {
      contrast: p.contrast / 100,
      noise: (p.noise / 100) * 20,
      colorJitter: 0,
      bright: 0,
      block: { amp: (p.noise / 100) * 2.4, cell: 5 }
    });
    return canvas;
  }

  /* ------------------------------------------------------------------ *
   *  通用像素处理
   * ------------------------------------------------------------------ */
  function sliceShift(canvas, amount) {
    if (amount <= 0) return;
    const W = canvas.width;
    const H = canvas.height;
    const ctx = canvas.getContext('2d');
    const tmp = document.createElement('canvas');
    tmp.width = W;
    tmp.height = H;
    tmp.getContext('2d').drawImage(canvas, 0, 0);

    let y = 0;
    while (y < H) {
      const h = Math.min(H - y, Math.max(4, Math.round(rnd(6, 22))));
      const sh = Math.round((rand() - 0.5) * 2 * amount);
      if (sh !== 0) {
        ctx.drawImage(tmp, 0, y, W, h, sh, y, W, h);
        if (sh > 0) ctx.drawImage(tmp, W - sh, y, sh, h, 0, y, sh, h);
        else ctx.drawImage(tmp, 0, y, -sh, h, W + sh, y, -sh, h);
      } else {
        ctx.drawImage(tmp, 0, y, W, h, 0, y, W, h);
      }
      y += h;
    }
  }

  function warpCanvas(canvas, amp) {
    const W = canvas.width;
    const H = canvas.height;
    if (amp < 0.05) return canvas;
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, W, H);
    const src = img.data;
    const out = ctx.createImageData(W, H);
    const dst = out.data;

    const p1 = rnd(0, Math.PI * 2);
    const p2 = rnd(0, Math.PI * 2);
    const p3 = rnd(0, Math.PI * 2);
    const p4 = rnd(0, Math.PI * 2);
    const fy = rnd(0.02, 0.055);
    const fx = rnd(0.02, 0.055);
    const fd1 = rnd(0.012, 0.03);
    const fd2 = rnd(0.012, 0.03);
    const a1 = amp;
    const a2 = amp * 0.55;
    const b1 = amp * 0.75;
    const b2 = amp * 0.35;
    const maxX = W - 1.001;
    const maxY = H - 1.001;
    const rowBytes = W * 4;

    const sxY = new Float32Array(H);
    for (let y = 0; y < H; y++) sxY[y] = a1 * Math.sin(y * fy + p1);
    const syX = new Float32Array(W);
    for (let x = 0; x < W; x++) syX[x] = b1 * Math.sin(x * fx + p3);

    for (let y = 0; y < H; y++) {
      const rowOff = sxY[y];
      const outRow = y * W * 4;
      for (let x = 0; x < W; x++) {
        let sx = x + rowOff + a2 * Math.sin((x + y) * fd1 + p2);
        let sy = y + syX[x] + b2 * Math.sin((x - y) * fd2 + p4);
        if (sx < 0) sx = 0;
        else if (sx > maxX) sx = maxX;
        if (sy < 0) sy = 0;
        else if (sy > maxY) sy = maxY;

        const x0 = sx | 0;
        const y0 = sy | 0;
        const frx = sx - x0;
        const fry = sy - y0;
        const i00 = (y0 * W + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + rowBytes;
        const i11 = i01 + 4;
        const w00 = (1 - frx) * (1 - fry);
        const w10 = frx * (1 - fry);
        const w01 = (1 - frx) * fry;
        const w11 = frx * fry;
        const o = outRow + x * 4;

        dst[o] = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
        dst[o + 1] = src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
        dst[o + 2] = src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
        dst[o + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
    return canvas;
  }

  function elasticWarp(canvas, amp) {
    const W = canvas.width;
    const H = canvas.height;
    if (amp < 0.05) return canvas;
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, W, H);
    const src = img.data;
    const out = ctx.createImageData(W, H);
    const dst = out.data;

    // 用平滑随机位移场做弹性形变
    const cell = Math.max(14, Math.round(Math.min(W, H) / 9));
    const gw = Math.ceil(W / cell) + 2;
    const gh = Math.ceil(H / cell) + 2;
    const fieldX = new Float32Array(gw * gh);
    const fieldY = new Float32Array(gw * gh);
    for (let i = 0; i < fieldX.length; i++) {
      fieldX[i] = rnd(-1, 1) * amp;
      fieldY[i] = rnd(-1, 1) * amp;
    }

    const rowBytes = W * 4;
    const maxX = W - 1.001;
    const maxY = H - 1.001;

    for (let y = 0; y < H; y++) {
      const gyf = y / cell;
      const y0g = Math.floor(gyf);
      const ty = gyf - y0g;
      const syf = ty * ty * (3 - 2 * ty);
      const outRow = y * W * 4;
      for (let x = 0; x < W; x++) {
        const gxf = x / cell;
        const x0g = Math.floor(gxf);
        const tx = gxf - x0g;
        const sxf = tx * tx * (3 - 2 * tx);
        const g00 = y0g * gw + x0g;
        const g10 = g00 + 1;
        const g01 = g00 + gw;
        const g11 = g01 + 1;
        const dx = (fieldX[g00] * (1 - sxf) + fieldX[g10] * sxf) * (1 - syf) + (fieldX[g01] * (1 - sxf) + fieldX[g11] * sxf) * syf;
        const dy = (fieldY[g00] * (1 - sxf) + fieldY[g10] * sxf) * (1 - syf) + (fieldY[g01] * (1 - sxf) + fieldY[g11] * sxf) * syf;

        let sxp = x + dx;
        let syp = y + dy;
        if (sxp < 0) sxp = 0;
        else if (sxp > maxX) sxp = maxX;
        if (syp < 0) syp = 0;
        else if (syp > maxY) syp = maxY;

        const px0 = sxp | 0;
        const py0 = syp | 0;
        const frx = sxp - px0;
        const fry = syp - py0;
        const i00 = (py0 * W + px0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + rowBytes;
        const i11 = i01 + 4;
        const w00 = (1 - frx) * (1 - fry);
        const w10 = frx * (1 - fry);
        const w01 = (1 - frx) * fry;
        const w11 = frx * fry;
        const o = outRow + x * 4;

        dst[o] = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
        dst[o + 1] = src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
        dst[o + 2] = src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
        dst[o + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
    return canvas;
  }

  function chromaticShift(canvas, shiftPx) {
    const shift = Math.round(shiftPx);
    if (shift === 0) return canvas;
    const W = canvas.width;
    const H = canvas.height;
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, W, H);
    const src = img.data;
    const out = ctx.createImageData(W, H);
    const dst = out.data;
    const maxX = W - 1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        const xr = x + shift > maxX ? maxX : x + shift;
        const xb = x - shift < 0 ? 0 : x - shift;
        const ir = (y * W + xr) * 4;
        const ib = (y * W + xb) * 4;
        dst[o] = src[ir];
        dst[o + 1] = src[o + 1];
        dst[o + 2] = src[ib + 2];
        dst[o + 3] = src[o + 3];
      }
    }
    ctx.putImageData(out, 0, 0);
    return canvas;
  }

  function boxBlurCanvas(canvas, radiusPx) {
    const r = Math.max(1, Math.round(radiusPx));
    const W = canvas.width;
    const H = canvas.height;
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    const tmp = new Float32Array(W * H * 4);
    const win = r * 2 + 1;
    const inv = 1 / win;
    const xmax = W - 1;
    const ymax = H - 1;

    // 横向
    for (let y = 0; y < H; y++) {
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
      const row = y * W * 4;
      for (let k = -r; k <= r; k++) {
        const xx = k < 0 ? 0 : (k > xmax ? xmax : k);
        const idx = row + xx * 4;
        s0 += d[idx];
        s1 += d[idx + 1];
        s2 += d[idx + 2];
        s3 += d[idx + 3];
      }
      for (let x = 0; x < W; x++) {
        const o = row + x * 4;
        tmp[o] = s0 * inv;
        tmp[o + 1] = s1 * inv;
        tmp[o + 2] = s2 * inv;
        tmp[o + 3] = s3 * inv;
        let rx = x - r;
        if (rx < 0) rx = 0;
        let ax = x + r + 1;
        if (ax > xmax) ax = xmax;
        const ri = row + rx * 4;
        const ai = row + ax * 4;
        s0 += d[ai] - d[ri];
        s1 += d[ai + 1] - d[ri + 1];
        s2 += d[ai + 2] - d[ri + 2];
        s3 += d[ai + 3] - d[ri + 3];
      }
    }

    // 纵向
    for (let x = 0; x < W; x++) {
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
      for (let k = -r; k <= r; k++) {
        const yy = k < 0 ? 0 : (k > ymax ? ymax : k);
        const idx = (yy * W + x) * 4;
        s0 += tmp[idx];
        s1 += tmp[idx + 1];
        s2 += tmp[idx + 2];
        s3 += tmp[idx + 3];
      }
      for (let y = 0; y < H; y++) {
        const o = (y * W + x) * 4;
        d[o] = s0 * inv;
        d[o + 1] = s1 * inv;
        d[o + 2] = s2 * inv;
        d[o + 3] = s3 * inv;
        let ry = y - r;
        if (ry < 0) ry = 0;
        let ay = y + r + 1;
        if (ay > ymax) ay = ymax;
        const ri = (ry * W + x) * 4;
        const ai = (ay * W + x) * 4;
        s0 += tmp[ai] - tmp[ri];
        s1 += tmp[ai + 1] - tmp[ri + 1];
        s2 += tmp[ai + 2] - tmp[ri + 2];
        s3 += tmp[ai + 3] - tmp[ri + 3];
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function pixelFX(canvas, opts) {
    const noise = opts.noise || 0;
    const contrast = opts.contrast == null ? 1 : opts.contrast;
    const colorJitter = opts.colorJitter || 0;
    const bright = opts.bright || 0;
    const block = opts.block || null;

    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;

    let cols = 0;
    let cells = null;
    let cell = 1;
    if (block && block.amp > 0 && block.cell > 1) {
      cell = Math.max(2, Math.round(block.cell));
      cols = Math.ceil(W / cell);
      const rows = Math.ceil(H / cell);
      cells = new Float32Array(cols * rows);
      for (let i = 0; i < cells.length; i++) cells[i] = (rand() * 2 - 1) * block.amp;
    }

    const gainR = 1 + (rand() * 2 - 1) * colorJitter;
    const gainG = 1 + (rand() * 2 - 1) * colorJitter;
    const gainB = 1 + (rand() * 2 - 1) * colorJitter;

    let i = 0;
    for (let y = 0; y < H; y++) {
      const cellRow = cells ? Math.floor(y / cell) * cols : 0;
      for (let x = 0; x < W; x++, i += 4) {
        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];

        r = (r - 128) * contrast + 128;
        g = (g - 128) * contrast + 128;
        b = (b - 128) * contrast + 128;

        r = r * gainR + bright;
        g = g * gainG + bright;
        b = b * gainB + bright;

        if (cells) {
          const add = cells[cellRow + Math.floor(x / cell)];
          r += add;
          g += add;
          b += add;
        }

        if (noise > 0) {
          r += gauss() * noise;
          g += gauss() * noise;
          b += gauss() * noise;
        }

        d[i] = clamp255(r);
        d[i + 1] = clamp255(g);
        d[i + 2] = clamp255(b);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /* ------------------------------------------------------------------ *
   *  图片模式
   * ------------------------------------------------------------------ */
  function makeDemoCanvas() {
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 640;
    const x = c.getContext('2d');

    const sky = x.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, '#16265f');
    sky.addColorStop(0.5, '#e7645f');
    sky.addColorStop(1, '#f9c74f');
    x.fillStyle = sky;
    x.fillRect(0, 0, 960, 640);

    const sun = x.createRadialGradient(720, 240, 12, 720, 240, 110);
    sun.addColorStop(0, '#fff7d6');
    sun.addColorStop(0.7, '#ffd166');
    sun.addColorStop(1, 'rgba(255,183,3,0)');
    x.fillStyle = sun;
    x.beginPath();
    x.arc(720, 240, 110, 0, Math.PI * 2);
    x.fill();

    function mountain(color, pts) {
      x.fillStyle = color;
      x.beginPath();
      x.moveTo(0, 640);
      for (const pt of pts) x.lineTo(pt[0], pt[1]);
      x.lineTo(960, 640);
      x.closePath();
      x.fill();
    }
    mountain('#4a2f7a', [[0, 470], [160, 330], [310, 460], [470, 350], [620, 500]]);
    mountain('#2e2458', [[0, 560], [200, 430], [380, 540], [560, 420], [760, 560], [960, 500]]);

    x.fillStyle = '#193226';
    x.fillRect(0, 560, 960, 80);

    // 小房子
    x.fillStyle = '#f7e3c4';
    x.fillRect(150, 450, 150, 110);
    x.fillStyle = '#b8453a';
    x.beginPath();
    x.moveTo(130, 452);
    x.lineTo(225, 385);
    x.lineTo(320, 452);
    x.closePath();
    x.fill();
    x.fillStyle = '#5b3a29';
    x.fillRect(205, 500, 40, 60);
    x.fillStyle = '#f7c548';
    x.fillRect(165, 470, 30, 28);
    x.fillRect(255, 470, 30, 28);

    x.fillStyle = 'rgba(255,255,255,0.92)';
    x.font = '700 62px "Microsoft YaHei", "Arial", sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('示例图片 SAMPLE', 480, 86);

    return c;
  }

  function isLightHexColor(color) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color || '').trim());
    if (!m) return true;
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 150;
  }

  function wrapOverlayLines(ctx, text, autoWrap, maxWidth) {
    const lines = [];
    String(text).replace(/\r/g, '').split('\n').forEach((para) => {
      if (!para) {
        lines.push('');
        return;
      }
      if (!autoWrap) {
        lines.push(para);
        return;
      }
      let line = '';
      Array.from(para).forEach((ch) => {
        const next = line + ch;
        if (line && ctx.measureText(next).width > maxWidth) {
          lines.push(line);
          line = /\s/.test(ch) ? '' : ch;
        } else {
          line = next;
        }
      });
      if (line) lines.push(line);
      else if (!line && !lines.length) lines.push('');
    });
    return lines.length ? lines : [''];
  }

  function drawImageOverlay(ctx, W, H, p) {
    const text = String(p.overlayText || '').trim();
    if (!text) return;

    const family = p.overlayFont || 'Microsoft YaHei';
    const fontStack = `"${family}", "Microsoft YaHei", "PingFang SC", "Arial", sans-serif`;
    const maxSide = Math.max(W, H);
    let fontSize = Math.max(10, Number(p.overlayTextSize || 48) * (maxSide / 768));
    const margin = Math.max(12, Math.min(W, H) * 0.055);
    const maxWidth = Math.max(20, W - margin * 2);
    const maxHeight = Math.max(20, H - margin * 2);
    const autoWrap = p.overlayAutoWrap !== false;

    let lines = [];
    let lineWidth = 0;
    let lineHeight = 0;
    let blockHeight = 0;
    for (let i = 0; i < 24; i++) {
      ctx.font = `800 ${fontSize}px ${fontStack}`;
      lines = wrapOverlayLines(ctx, text, autoWrap, maxWidth);
      lineWidth = 0;
      lines.forEach((line) => {
        lineWidth = Math.max(lineWidth, ctx.measureText(line).width);
      });
      lineHeight = fontSize * 1.18;
      blockHeight = lines.length * lineHeight;
      if ((lineWidth <= maxWidth && blockHeight <= maxHeight) || fontSize <= 10) break;
      fontSize *= 0.88;
    }

    const pos = p.overlayTextPos || 'bottom-center';
    const align = pos.indexOf('left') !== -1 ? 'left' : pos.indexOf('right') !== -1 ? 'right' : 'center';
    const x = align === 'left' ? margin : align === 'right' ? W - margin : W / 2;
    let top;
    if (pos.indexOf('top') === 0) top = margin;
    else if (pos === 'center') top = (H - blockHeight) / 2;
    else top = H - margin - blockHeight;

    const fill = p.overlayTextColor || '#ffffff';
    const outline = isLightHexColor(fill) ? 'rgba(0, 0, 0, 0.92)' : 'rgba(255, 255, 255, 0.92)';

    ctx.save();
    ctx.font = `800 ${fontSize}px ${fontStack}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, fontSize * 0.13);
    ctx.strokeStyle = outline;
    ctx.fillStyle = fill;
    lines.forEach((line, idx) => {
      if (!line) return;
      const y = top + lineHeight * (idx + 0.5);
      ctx.strokeText(line, x, y);
      ctx.fillText(line, x, y);
    });
    ctx.restore();
  }

  function renderImage(p) {
    const img = state.img;
    if (!img) return null;
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;

    const scale = Math.min(1, p.size / Math.max(srcW, srcH));
    const W = Math.max(1, Math.round(srcW * scale));
    const H = Math.max(1, Math.round(srcH * scale));

    const base = makeCanvas(W, H);
    const ctx = base.ctx;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, W, H);

    const overlayText = String(p.overlayText || '').trim();
    if (overlayText && p.overlayBefore !== false) {
      drawImageOverlay(ctx, W, H, p);
    }

    let canvas = base.canvas;
    const distort = p.distort / 100;
    if (distort > 0) {
      sliceShift(canvas, distort * 3);
      canvas = warpCanvas(canvas, distort * 5.5);
    }
    if ((p.elastic || 0) > 0) canvas = elasticWarp(canvas, (p.elastic / 100) * 7 + 0.2);
    if ((p.chromatic || 0) > 0) canvas = chromaticShift(canvas, (p.chromatic / 100) * 4);
    if (p.blur > 0) boxBlurCanvas(canvas, p.blur);

    const colorAmt = p.color / 100;
    pixelFX(canvas, {
      contrast: p.contrast / 100,
      noise: (p.noise / 100) * 16,
      colorJitter: colorAmt * 0.08,
      bright: (rand() * 2 - 1) * colorAmt * 6,
      block: {
        amp: (p.block / 100) * 6.5 * (Math.max(W, H) / 768),
        cell: Math.max(4, Math.round(Math.max(W, H) / 110))
      }
    });
    if (overlayText && p.overlayBefore === false) {
      drawImageOverlay(canvas.getContext('2d'), W, H, p);
    }
    return canvas;
  }

  /* ------------------------------------------------------------------ *
   *  读取参数
   * ------------------------------------------------------------------ */
  function readSeed() {
    let v = Number.parseInt($('seedInput').value, 10);
    if (!Number.isFinite(v) || v < 0) v = 1;
    v = Math.min(v, 0xFFFFFFFF);
    $('seedInput').value = String(v);
    return v >>> 0;
  }

  function randomPoolSeed() {
    return SEED_POOL_START + Math.floor(Math.random() * SEED_POOL_SIZE);
  }

  function syncSeedPool() {
    const sel = $('seedPoolSelect');
    const seed = Number.parseInt($('seedInput').value, 10);
    const idx = Number.isFinite(seed) ? seed - SEED_POOL_START : -1;
    sel.selectedIndex = idx >= 0 && idx < SEED_POOL_SIZE ? idx : -1;
  }

  function populateSeedPool() {
    const sel = $('seedPoolSelect');
    const frag = document.createDocumentFragment();
    for (let i = 0; i < SEED_POOL_SIZE; i++) {
      const val = SEED_POOL_START + i;
      const opt = document.createElement('option');
      opt.value = String(val);
      opt.textContent = `种子 ${val}`;
      frag.appendChild(opt);
    }
    sel.appendChild(frag);
    syncSeedPool();
  }

  /* ------------------------------------------------------------------ *
   *  页面状态持久化（后台切回时不丢界面；图片放 IndexedDB）
   * ------------------------------------------------------------------ */
  function safeStorageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  function loadSavedState() {
    let raw = safeStorageGet(STORAGE_KEY);
    if (!raw) {
      try {
        if (window.name && window.name.indexOf('ADSTATE:') === 0) raw = window.name.slice(8);
      } catch (err) {
        raw = null;
      }
    }
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      return data && data.v === 1 ? data : null;
    } catch (err) {
      return null;
    }
  }

  function collectState() {
    const sliders = {};
    TEXT_SLIDER_IDS.concat(IMAGE_SLIDER_IDS).forEach((id) => {
      const el = $(id);
      if (el) sliders[id] = el.value;
    });
    return {
      v: 1,
      mode: state.mode,
      seed: $('seedInput').value,
      preset: $('presetSelect').value,
      text: $('textInput').value,
      font: $('fontSelect').value,
      bg: $('bgSelect').value,
      autoWrap: $('autoWrap').checked,
      imgSize: $('imgSize').value,
      sliders,
      imgName: state.imgName,
      imgDemo: !!state.imgDemo,
      bgName: state.bgName,
      imgText: $('imgText').value,
      imgFont: $('imgFontSelect').value,
      imgTextPos: $('imgTextPos').value,
      imgTextColor: $('imgTextColor').value,
      imgTextSize: $('imgTextSize').value,
      imgTextAutoWrap: $('imgTextAutoWrap').checked,
      imgTextBefore: $('imgTextBefore').checked
    };
  }

  function saveStateNow() {
    if (!persistenceReady) return;
    let data;
    try {
      data = JSON.stringify(collectState());
    } catch (err) {
      return;
    }
    if (!safeStorageSet(STORAGE_KEY, data)) {
      try {
        window.name = 'ADSTATE:' + data;
      } catch (err) {
        /* 完全禁止存储的环境（例如 data: 来源）只能退化为不记忆 */
      }
    }
  }

  function hasOption(select, value) {
    if (!select) return false;
    return Array.prototype.some.call(select.options, (opt) => opt.value === value);
  }

  function applySavedDom(saved) {
    if (typeof saved.text === 'string') $('textInput').value = saved.text;
    if (typeof saved.font === 'string' && hasOption($('fontSelect'), saved.font)) $('fontSelect').value = saved.font;
    if (typeof saved.bg === 'string' && hasOption($('bgSelect'), saved.bg)) $('bgSelect').value = saved.bg;
    if (typeof saved.autoWrap === 'boolean') $('autoWrap').checked = saved.autoWrap;
    if (typeof saved.imgSize === 'string' && hasOption($('imgSize'), saved.imgSize)) $('imgSize').value = saved.imgSize;
    if (typeof saved.imgText === 'string') $('imgText').value = saved.imgText;
    if (typeof saved.imgFont === 'string' && hasOption($('imgFontSelect'), saved.imgFont)) $('imgFontSelect').value = saved.imgFont;
    if (typeof saved.imgTextPos === 'string' && hasOption($('imgTextPos'), saved.imgTextPos)) $('imgTextPos').value = saved.imgTextPos;
    if (typeof saved.imgTextColor === 'string' && /^#[0-9a-f]{6}$/i.test(saved.imgTextColor)) $('imgTextColor').value = saved.imgTextColor;
    if (saved.imgTextSize !== undefined && saved.imgTextSize !== null) setSlider('imgTextSize', saved.imgTextSize);
    if (typeof saved.imgTextAutoWrap === 'boolean') $('imgTextAutoWrap').checked = saved.imgTextAutoWrap;
    if (typeof saved.imgTextBefore === 'boolean') $('imgTextBefore').checked = saved.imgTextBefore;
    const sliders = saved.sliders || {};
    TEXT_SLIDER_IDS.concat(IMAGE_SLIDER_IDS).forEach((id) => {
      if (sliders[id] !== undefined && sliders[id] !== null) setSlider(id, sliders[id]);
    });
    if (typeof saved.preset === 'string' && hasOption($('presetSelect'), saved.preset)) {
      $('presetSelect').value = saved.preset;
    }
  }

  let idbPromise = null;

  function openIdb() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB unavailable'));
    if (!idbPromise) {
      idbPromise = new Promise((resolve, reject) => {
        let req;
        try {
          req = indexedDB.open(IDB_NAME, 1);
        } catch (err) {
          reject(err);
          return;
        }
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
        req.onblocked = () => reject(new Error('IndexedDB blocked'));
      });
      idbPromise.catch(() => {
        idbPromise = null;
      });
    }
    return idbPromise;
  }

  async function idbSet(key, value) {
    try {
      const db = await openIdb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
        tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'));
      });
      return true;
    } catch (err) {
      return false;
    }
  }

  async function idbGet(key) {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result === undefined ? null : req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB read failed'));
      });
    } catch (err) {
      return null;
    }
  }

  function loadImageFromDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = dataUrl;
    });
  }

  async function restoreSavedImages(saved) {
    if (saved.imgDemo) {
      state.img = makeDemoCanvas();
      state.imgDemo = true;
      state.imgName = saved.imgName || '示例图片';
      $('fileName').textContent = '示例图片（程序生成）';
    } else if (saved.imgName) {
      const dataUrl = await idbGet('source');
      if (typeof dataUrl === 'string' && dataUrl) {
        try {
          const img = await loadImageFromDataUrl(dataUrl);
          state.img = img;
          state.imgDemo = false;
          state.imgName = saved.imgName;
          $('fileName').textContent = saved.imgName;
        } catch (err) {
          /* 图片解码失败时回退到未选择状态 */
        }
      }
    }

    if (saved.bgName) {
      const dataUrl = await idbGet('bg');
      if (typeof dataUrl === 'string' && dataUrl) {
        try {
          const img = await loadImageFromDataUrl(dataUrl);
          state.bgImg = img;
          state.bgName = saved.bgName;
          $('bgFileName').textContent = saved.bgName;
        } catch (err) {
          /* 图片解码失败时回退到未选择状态 */
        }
      }
    }
  }

  function readTextParams() {
    return {
      text: $('textInput').value,
      font: $('fontSelect').value,
      bg: $('bgSelect').value,
      noise: Number($('noise').value),
      distort: Number($('distort').value),
      lines: Number($('lines').value),
      dots: Number($('dots').value),
      blur: Number($('blur').value),
      contrast: Number($('contrast').value),
      autoWrap: $('autoWrap').checked,
      elastic: Number($('elastic').value),
      patches: Number($('patches').value),
      squeeze: Number($('squeeze').value),
      fakes: Number($('fakes').value),
      chromatic: Number($('chromatic').value)
    };
  }

  function readImageParams() {
    return {
      size: Number($('imgSize').value),
      noise: Number($('imgNoise').value),
      distort: Number($('imgDistort').value),
      color: Number($('imgColor').value),
      block: Number($('imgBlock').value),
      blur: Number($('imgBlur').value),
      contrast: Number($('imgContrast').value),
      elastic: Number($('imgElastic').value),
      chromatic: Number($('imgChromatic').value),
      overlayText: $('imgText').value,
      overlayFont: $('imgFontSelect').value,
      overlayTextPos: $('imgTextPos').value,
      overlayTextColor: $('imgTextColor').value,
      overlayTextSize: Number($('imgTextSize').value),
      overlayAutoWrap: $('imgTextAutoWrap').checked,
      overlayBefore: $('imgTextBefore').checked
    };
  }

  /* ------------------------------------------------------------------ *
   *  状态展示
   * ------------------------------------------------------------------ */
  let statusTimer = null;

  function setStatus(msg) {
    clearTimeout(statusTimer);
    statusTimer = null;
    $('statusMsg').textContent = msg;
  }

  function flash(msg, fallback) {
    clearTimeout(statusTimer);
    $('statusMsg').textContent = msg;
    statusTimer = setTimeout(() => {
      statusTimer = null;
      $('statusMsg').textContent = fallback || '';
    }, 2600);
  }

  function setMeta(text) {
    $('metaInfo').textContent = text;
  }

  function commitCanvas(src) {
    const preview = $('preview');
    preview.width = src.width;
    preview.height = src.height;
    const ctx = preview.getContext('2d');
    ctx.clearRect(0, 0, src.width, src.height);
    ctx.drawImage(src, 0, 0);
  }

  function drawImagePlaceholder() {
    const preview = $('preview');
    preview.width = 720;
    preview.height = 420;
    const ctx = preview.getContext('2d');
    ctx.fillStyle = '#0a1124';
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = 'rgba(232, 236, 255, 0.88)';
    ctx.font = '600 26px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('请先在左侧选择一张图片', 360, 196);
    ctx.font = '16px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(152, 163, 199, 0.9)';
    ctx.fillText('也可以点击“载入示例图片”快速体验', 360, 236);
    setMeta('尚未载入图片');
    setStatus('');
    $('btnDownload').disabled = true;
  }

  /* ------------------------------------------------------------------ *
   *  主渲染
   * ------------------------------------------------------------------ */
  function render() {
    try {
      const seed = readSeed();
      state.lastSeed = seed;
      seedRng(seed);
      clearTimeout(statusTimer);
      statusTimer = null;

      if (state.mode === 'text') {
        const p = readTextParams();
        const canvas = renderText(p);
        commitCanvas(canvas);
        const shown = (p.text.trim() || '示例').replace(/\s*\n\s*/g, ' / ').slice(0, 22);
        setMeta(`${canvas.width} × ${canvas.height} px · 种子 ${seed} · 文字「${shown}」`);
        $('btnDownload').disabled = false;
        setStatus('已生成，可下载');
      } else {
        if (!state.img) {
          drawImagePlaceholder();
          return;
        }
        const p = readImageParams();
        const canvas = renderImage(p);
        if (!canvas) {
          drawImagePlaceholder();
          return;
        }
        commitCanvas(canvas);
        const name = state.imgName ? state.imgName.slice(0, 22) : '本地图片';
        const overlayShown = (p.overlayText || '').trim().replace(/\s*\n\s*/g, ' / ').slice(0, 22);
        setMeta(`${canvas.width} × ${canvas.height} px · 种子 ${seed} · 图片「${name}」${overlayShown ? ' · 文字「' + overlayShown + '」' : ''}`);
        $('btnDownload').disabled = false;
        setStatus('已生成，可下载');
      }
    } catch (err) {
      console.error(err);
      flash('生成失败：' + (err && err.message ? err.message : String(err)), '');
    } finally {
      saveStateNow();
    }
  }

  /* ------------------------------------------------------------------ *
   *  交互
   * ------------------------------------------------------------------ */
  function debounce(fn, ms) {
    let timer = null;
    return function () {
      clearTimeout(timer);
      timer = setTimeout(fn, ms);
    };
  }

  function buildPresets() {
    const sel = $('presetSelect');
    const presets = state.mode === 'text' ? TEXT_PRESETS : IMAGE_PRESETS;
    sel.innerHTML = '';
    Object.keys(presets).forEach((key) => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = presets[key].label;
      sel.appendChild(opt);
    });
    sel.value = DEFAULT_PRESET[state.mode];
  }

  function setSlider(id, value) {
    const input = $(id);
    if (!input) return;
    input.value = String(value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function presetIds() {
    return state.mode === 'text' ? TEXT_SLIDER_IDS : IMAGE_SLIDER_IDS;
  }

  function setPresetValues(key) {
    const presets = state.mode === 'text' ? TEXT_PRESETS : IMAGE_PRESETS;
    const p = presets[key];
    if (!p) return;
    presetIds().forEach((id) => {
      if (typeof p[id] === 'number') setSlider(id, p[id]);
    });
  }

  function applyPreset() {
    setPresetValues($('presetSelect').value);
    render();
  }

  function formatValue(id, value) {
    const n = Number(value);
    const lower = id.toLowerCase();
    if (lower.includes('blur')) return n.toFixed(1);
    if (lower.includes('contrast')) return String(Math.round(n)) + '%';
    return String(Math.round(n));
  }

  function bindSlider(id) {
    const input = $(id);
    if (!input) return;
    const out = $(id + 'Out');
    const sync = () => {
      if (out) out.textContent = formatValue(id, input.value);
    };
    input.addEventListener('input', sync);
    input.addEventListener('change', render);
    sync();
  }

  function applyModeUi(mode) {
    state.mode = mode;
    document.querySelectorAll('.tab').forEach((b) => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('textPanel').hidden = mode !== 'text';
    $('imagePanel').hidden = mode !== 'image';
  }

  function switchMode(mode) {
    if (mode === state.mode) return;
    applyModeUi(mode);
    buildPresets();
    setPresetValues(DEFAULT_PRESET[mode]);
    render();
  }

  function loadDemo(notify) {
    state.img = makeDemoCanvas();
    state.imgDemo = true;
    state.imgName = '示例图片';
    $('fileName').textContent = '示例图片（程序生成）';
    render();
    if (notify) flash('已载入示例图片', '已生成，可下载');
  }

  function onBgFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      flash('请选择图片文件', '');
      e.target.value = '';
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      flash('图片过大（上限 25MB）', '');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        state.bgImg = img;
        state.bgName = file.name;
        $('bgFileName').textContent = file.name;
        $('bgSelect').value = 'custom';
        if (typeof reader.result === 'string') await idbSet('bg', reader.result);
        render();
        flash('伪装图已载入', '已生成，可下载');
      };
      img.onerror = () => flash('伪装图读取失败', '');
      img.src = reader.result;
    };
    reader.onerror = () => flash('文件读取失败', '');
    reader.readAsDataURL(file);
  }

  function onFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      flash('请选择图片文件', '');
      e.target.value = '';
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      flash('图片过大（上限 25MB）', '');
      e.target.value = '';
      return;
    }
    state.imgName = file.name;
    state.imgDemo = false;
    $('fileName').textContent = file.name;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        state.img = img;
        state.imgDemo = false;
        state.imgName = file.name;
        if (typeof reader.result === 'string') await idbSet('source', reader.result);
        render();
        flash('图片已载入', '已生成，可下载');
      };
      img.onerror = () => flash('图片读取失败', '');
      img.src = reader.result;
    };
    reader.onerror = () => flash('文件读取失败', '');
    reader.readAsDataURL(file);
  }

  function isIOSDevice() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function openExportOverlay(canvas) {
    $('exportImage').src = canvas.toDataURL('image/png');
    $('exportOverlay').hidden = false;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  }

  function closeExportOverlay() {
    $('exportOverlay').hidden = true;
    $('exportImage').removeAttribute('src');
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  }

  function download() {
    const canvas = $('preview');
    const name = `antidetect-${state.mode}-seed${state.lastSeed}.png`;
    if (isIOSDevice()) {
      openExportOverlay(canvas);
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        flash('导出失败，请重试', '');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      flash('已导出 ' + name, '已生成，可下载');
    }, 'image/png');
  }

  function bindEvents() {
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => switchMode(btn.dataset.mode));
    });

    $('btnGenerate').addEventListener('click', render);
    $('btnRandomSeed').addEventListener('click', () => {
      $('seedInput').value = String(randomPoolSeed());
      syncSeedPool();
      render();
    });
    $('seedInput').addEventListener('change', () => {
      syncSeedPool();
      render();
    });
    $('seedInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        syncSeedPool();
        render();
      }
    });
    $('seedPoolSelect').addEventListener('change', () => {
      $('seedInput').value = $('seedPoolSelect').value;
      render();
    });
    $('presetSelect').addEventListener('change', applyPreset);
    $('btnDownload').addEventListener('click', download);
    $('btnExportClose').addEventListener('click', closeExportOverlay);
    $('exportOverlay').addEventListener('click', (e) => {
      if (e.target === $('exportOverlay')) closeExportOverlay();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('exportOverlay').hidden) closeExportOverlay();
    });

    $('textInput').addEventListener('input', debounce(render, 250));
    $('autoWrap').addEventListener('change', render);
    $('fontSelect').addEventListener('change', render);
    $('bgSelect').addEventListener('change', render);
    $('bgFileInput').addEventListener('change', onBgFile);
    TEXT_SLIDER_IDS.forEach(bindSlider);

    $('fileInput').addEventListener('change', onFile);
    $('btnDemo').addEventListener('click', () => loadDemo(true));
    $('imgSize').addEventListener('change', render);
    IMAGE_SLIDER_IDS.forEach(bindSlider);
    $('imgText').addEventListener('input', debounce(render, 200));
    $('imgFontSelect').addEventListener('change', render);
    $('imgTextPos').addEventListener('change', render);
    $('imgTextColor').addEventListener('input', debounce(render, 80));
    $('imgTextColor').addEventListener('change', render);
    $('imgTextAutoWrap').addEventListener('change', render);
    $('imgTextBefore').addEventListener('change', render);
    bindSlider('imgTextSize');

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveStateNow();
    });
    window.addEventListener('pagehide', saveStateNow);
    window.addEventListener('beforeunload', saveStateNow);
  }

  /* ------------------------------------------------------------------ *
   *  启动
   * ------------------------------------------------------------------ */
  async function init() {
    const q = new URLSearchParams(location.search);
    const saved = loadSavedState();

    // 初始模式：URL 参数优先，其次恢复上次模式
    let initialMode = 'text';
    if (saved && saved.mode === 'image') initialMode = 'image';
    if (q.get('mode') === 'image') initialMode = 'image';
    else if (q.get('mode') === 'text') initialMode = 'text';

    applyModeUi(initialMode);
    buildPresets();
    bindEvents();
    populateSeedPool();
    setPresetValues(DEFAULT_PRESET[initialMode]);

    if (q.has('seed')) {
      const v = Number.parseInt(q.get('seed'), 10);
      if (Number.isFinite(v)) {
        $('seedInput').value = String(Math.max(0, Math.min(0xFFFFFFFF, v)));
      }
    } else if (saved && saved.seed) {
      $('seedInput').value = String(saved.seed);
    } else {
      $('seedInput').value = String(randomPoolSeed());
    }
    syncSeedPool();

    // 先恢复上次的界面状态（不触发重新渲染），再用 URL 参数覆盖
    if (saved) applySavedDom(saved);
    if (q.has('text')) $('textInput').value = q.get('text');
    if (q.get('autowrap') === '0') $('autoWrap').checked = false;
    if (q.has('bg')) {
      const bg = q.get('bg');
      if (['light', 'color', 'dark', 'landscape', 'building', 'custom'].indexOf(bg) !== -1) {
        $('bgSelect').value = bg;
      }
    }

    // 异步恢复上传的图片 / 自定义伪装图
    if (saved) {
      try {
        await restoreSavedImages(saved);
      } catch (err) {
        console.warn('restore images failed', err);
      }
    }
    if (q.get('demo') === '1') {
      state.img = makeDemoCanvas();
      state.imgDemo = true;
      state.imgName = '示例图片';
      $('fileName').textContent = '示例图片（程序生成）';
    }

    if (q.has('preset')) {
      const presets = state.mode === 'text' ? TEXT_PRESETS : IMAGE_PRESETS;
      if (presets[q.get('preset')]) {
        $('presetSelect').value = q.get('preset');
        setPresetValues(q.get('preset'));
      }
    }
    if (isIOSDevice()) {
      $('btnDownload').textContent = '保存图片';
    }

    persistenceReady = true;
    render();
  }

  // 离线缓存：HTTPS / localhost 下注册 Service Worker
  if ('serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker registration failed', err);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
