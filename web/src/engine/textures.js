import * as THREE from 'three';

function makeCanvas(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates and caches procedural CanvasTextures for roads, city windows, cyber grids, wood, hazard stripes, and water.
 */
export function createTextureLibrary() {
  const roadForest = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c29b6c';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 72, 30, 0.22)' : 'rgba(255, 236, 200, 0.14)';
      ctx.fillRect((i * 47) % w, (i * 83) % h, 8, 6);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(10, 0, 8, h);
    ctx.fillRect(w - 18, 0, 8, h);
  }, 1, 2);

  const roadIce = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 31) % w, 0);
      ctx.lineTo((i * 57 + 40) % w, h);
      ctx.stroke();
    }
  }, 1, 2);

  const roadCity = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.22)' : 'rgba(226,232,240,0.08)';
      ctx.fillRect((i * 53) % w, (i * 71) % h, 3, 3);
    }
  }, 1, 2);

  const roadCyber = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#14113a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 0; x < w; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }, 1, 2);

  const cityWindows = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);
    for (let y = 14; y < h - 10; y += 28) {
      for (let x = 14; x < w - 10; x += 28) {
        const lit = ((x + y) / 28) % 3 !== 0;
        ctx.fillStyle = lit ? '#fde047' : '#1e293b';
        ctx.fillRect(x, y, 16, 18);
      }
    }
  }, 1, 2);

  const cyberFacade = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#090d24';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    for (let y = 16; y < h; y += 32) {
      ctx.fillStyle = (y / 32) % 2 === 0 ? 'rgba(34, 211, 238, 0.6)' : 'rgba(236, 72, 153, 0.55)';
      ctx.fillRect(16, y, w - 32, 6);
    }
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }, 1, 2);

  const hazardStripe = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fde047';
    for (let i = -h; i < w + h; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i - h + 16, h);
      ctx.lineTo(i - h, h);
      ctx.closePath();
      ctx.fill();
    }
  }, 2, 1);

  const crateWood = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.beginPath();
    ctx.moveTo(6, 6);
    ctx.lineTo(w - 6, h - 6);
    ctx.moveTo(w - 6, 6);
    ctx.lineTo(6, h - 6);
    ctx.stroke();
  });

  const waterRipple = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 3;
    for (let y = 16; y < h; y += 28) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const wy = y + Math.sin((x / w) * Math.PI * 4) * 5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }, 1, 2);

  const coinFace = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b45309';
    ctx.fillRect(w / 2 - 8, h / 2 - 22, 16, 44);
  });

  return {
    roadForest,
    roadIce,
    roadCity,
    roadCyber,
    cityWindows,
    cyberFacade,
    hazardStripe,
    crateWood,
    waterRipple,
    coinFace
  };
}
