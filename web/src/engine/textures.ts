import * as THREE from 'three';

function makeCanvas(w: number, h: number, drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, rx = 1, ry = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale procedural height function into an OpenGL tangent-space NormalMap texture.
 */
function makeNormalMap(size: number, heightAt: (x: number, y: number) => number, strength = 2.6, rx = 1, ry = 2) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      h[y * size + x] = heightAt(x, y);
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = h[y * size + ((x - 1 + size) % size)];
      const hR = h[y * size + ((x + 1) % size)];
      const hD = h[((y - 1 + size) % size) * size + x];
      const hU = h[((y + 1) % size) * size + x];
      const dx = (hL - hR) * strength;
      const dy = (hD - hU) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

export interface TextureLibrary {
  roadCyber: THREE.CanvasTexture;
  roadCity: THREE.CanvasTexture;
  roadIce: THREE.CanvasTexture;
  roadForest: THREE.CanvasTexture;
  roadNormal: THREE.CanvasTexture;
  cyberFacade: THREE.CanvasTexture;
  cityWindows: THREE.CanvasTexture;
  panelNormal: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  coinFace: THREE.CanvasTexture;
  billboardTex: THREE.CanvasTexture;
  updateBillboard: (time: number) => void;
}

export function createTextureLibrary(): TextureLibrary {
  const roadCyber = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0f1230';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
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
    ctx.fillStyle = 'rgba(236, 72, 153, 0.25)';
    ctx.fillRect(w / 2 - 3, 0, 6, h);
  }, 1, 2);

  const roadCity = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.28)' : 'rgba(226,232,240,0.08)';
      ctx.fillRect((i * 53) % w, (i * 71) % h, 3, 3);
    }
  }, 1, 2);

  const roadIce = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 31) % w, 0);
      ctx.lineTo((i * 57 + 40) % w, h);
      ctx.stroke();
    }
  }, 1, 2);

  const roadForest = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b08968';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 55, 22, 0.25)' : 'rgba(255, 236, 200, 0.14)';
      ctx.fillRect((i * 47) % w, (i * 83) % h, 8, 6);
    }
  }, 1, 2);

  const roadNormal = makeNormalMap(128, (x, y) => {
    const seam = x % 32 < 2 || y % 32 < 2 ? -0.35 : 0;
    const grit = Math.sin(x * 0.9) * Math.cos(y * 0.9) * 0.15;
    return seam + grit;
  }, 2.4, 1, 2);

  const cyberFacade = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#070b1e';
    ctx.fillRect(0, 0, w, h);
    for (let y = 14; y < h; y += 28) {
      ctx.fillStyle = (y / 28) % 3 === 0 ? '#22d3ee' : (y / 28) % 2 === 0 ? '#ec4899' : '#1e293b';
      ctx.fillRect(14, y, w - 28, 8);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }, 1, 2);

  const cityWindows = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);
    for (let y = 14; y < h - 10; y += 28) {
      for (let x = 14; x < w - 10; x += 28) {
        ctx.fillStyle = ((x + y) / 28) % 3 !== 0 ? '#fde047' : '#0f172a';
        ctx.fillRect(x, y, 16, 18);
      }
    }
  }, 1, 2);

  const panelNormal = makeNormalMap(128, (x, y) => (x % 32 === 0 || y % 32 === 0 ? -0.5 : 0.1), 2.8, 1, 2);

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

  const waterNormal = makeNormalMap(
    128,
    (x, y) => Math.sin(x * 0.25) * 0.35 + Math.cos(y * 0.25) * 0.35,
    2.5,
    1,
    2
  );

  const coinFace = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.fillRect(w / 2 - 8, h / 2 - 22, 16, 44);
  });

  // Animated Neon Billboard CanvasTexture
  const bbCanvas = document.createElement('canvas');
  bbCanvas.width = 512;
  bbCanvas.height = 160;
  const bbCtx = bbCanvas.getContext('2d')!;
  const billboardTex = new THREE.CanvasTexture(bbCanvas);
  billboardTex.colorSpace = THREE.SRGBColorSpace;
  let lastDraw = -1;

  const updateBillboard = (time: number) => {
    if (time - lastDraw < 0.12) return;
    lastDraw = time;
    const grad = bbCtx.createLinearGradient(0, 0, 512, 160);
    grad.addColorStop(0, '#090d28');
    grad.addColorStop(0.5, '#3b0764');
    grad.addColorStop(1, '#082f49');
    bbCtx.fillStyle = grad;
    bbCtx.fillRect(0, 0, 512, 160);

    const pulse = 0.65 + 0.35 * Math.sin(time * 4);
    bbCtx.strokeStyle = `rgba(34, 211, 238, ${pulse})`;
    bbCtx.lineWidth = 8;
    bbCtx.strokeRect(8, 8, 496, 144);

    bbCtx.fillStyle = '#fde047';
    bbCtx.font = 'bold 46px sans-serif';
    bbCtx.textAlign = 'center';
    bbCtx.fillText('CHAOS VERSE', 256, 72);

    bbCtx.fillStyle = '#22d3ee';
    bbCtx.font = 'bold 26px sans-serif';
    const offset = Math.sin(time * 3) * 14;
    bbCtx.fillText('HYPER CYBER ARENA • RUN FREE', 256 + offset, 118);
    billboardTex.needsUpdate = true;
  };
  updateBillboard(0);

  return {
    roadCyber,
    roadCity,
    roadIce,
    roadForest,
    roadNormal,
    cyberFacade,
    cityWindows,
    panelNormal,
    hazardStripe,
    crateWood,
    waterRipple,
    waterNormal,
    coinFace,
    billboardTex,
    updateBillboard
  };
}
