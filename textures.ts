import * as THREE from 'three';

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface ProceduralTextureSet {
  groundDetail: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  woodCrate: THREE.CanvasTexture;
  metalRoof: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  sandbag: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  setAnisotropy: (aniso: number) => void;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.CanvasTexture[] = [];

  const register = (tex: THREE.CanvasTexture, isColor: boolean, repeatX = 1, repeatY = 1) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // 1. Ground micro-grain detail texture (modulated with vertex colors)
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 256;
  gCanvas.height = 256;
  const gCtx = gCanvas.getContext('2d')!;
  gCtx.fillStyle = '#efefef';
  gCtx.fillRect(0, 0, 256, 256);
  const gr = seededRand(101);
  for (let i = 0; i < 6000; i++) {
    const x = gr() * 256;
    const y = gr() * 256;
    const s = 1 + gr() * 3.5;
    const v = Math.floor(210 + gr() * 44);
    gCtx.fillStyle = `rgb(${v},${v},${v})`;
    gCtx.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 240; i++) {
    const x = gr() * 256;
    const y = gr() * 256;
    const rad = 2 + gr() * 7;
    gCtx.fillStyle = gr() > 0.5 ? 'rgba(180,185,175,0.16)' : 'rgba(255,255,250,0.16)';
    gCtx.beginPath();
    gCtx.arc(x, y, rad, 0, Math.PI * 2);
    gCtx.fill();
  }
  const groundDetail = register(new THREE.CanvasTexture(gCanvas), true, 32, 32);

  // 2. Weathered bunker concrete
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 256;
  cCanvas.height = 256;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.fillStyle = '#c5bfb1';
  cCtx.fillRect(0, 0, 256, 256);
  const cr = seededRand(202);
  for (let i = 0; i < 3200; i++) {
    const v = Math.floor(170 + cr() * 48);
    cCtx.fillStyle = `rgba(${v},${v - 5},${v - 14},0.28)`;
    cCtx.fillRect(cr() * 256, cr() * 256, 2 + cr() * 4, 2 + cr() * 3);
  }
  // Panel seam lines
  cCtx.strokeStyle = 'rgba(75,70,62,0.32)';
  cCtx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(256, y);
    cCtx.stroke();
  }
  for (let x = 0; x < 256; x += 128) {
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x, 256);
    cCtx.stroke();
  }
  // Subtle grime at bottom
  const grime = cCtx.createLinearGradient(0, 180, 0, 256);
  grime.addColorStop(0, 'rgba(60,55,44,0)');
  grime.addColorStop(1, 'rgba(60,55,44,0.28)');
  cCtx.fillStyle = grime;
  cCtx.fillRect(0, 180, 256, 76);
  const concrete = register(new THREE.CanvasTexture(cCanvas), true, 1, 1);

  // 3. Tactical wood crate
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 256;
  wCanvas.height = 256;
  const wCtx = wCanvas.getContext('2d')!;
  wCtx.fillStyle = '#8b643c';
  wCtx.fillRect(0, 0, 256, 256);
  const wr = seededRand(303);
  for (let y = 0; y < 256; y += 32) {
    wCtx.fillStyle = y % 64 === 0 ? '#91683e' : '#805a35';
    wCtx.fillRect(0, y, 256, 30);
    for (let i = 0; i < 20; i++) {
      wCtx.fillStyle = `rgba(60,38,18,${0.08 + wr() * 0.14})`;
      wCtx.fillRect(0, y + wr() * 30, 256, 1.5);
    }
    wCtx.fillStyle = '#473018';
    wCtx.fillRect(0, y + 30, 256, 2);
  }
  // Outer frame + diagonal brace
  wCtx.strokeStyle = '#624424';
  wCtx.lineWidth = 18;
  wCtx.strokeRect(9, 9, 238, 238);
  wCtx.beginPath();
  wCtx.moveTo(16, 16);
  wCtx.lineTo(240, 240);
  wCtx.stroke();
  // Stencil mark
  wCtx.fillStyle = 'rgba(232,216,180,0.45)';
  wCtx.fillRect(104, 114, 48, 28);
  const woodCrate = register(new THREE.CanvasTexture(wCanvas), true, 1, 1);

  // 4. Corrugated metal roof
  const mCanvas = document.createElement('canvas');
  mCanvas.width = 256;
  mCanvas.height = 256;
  const mCtx = mCanvas.getContext('2d')!;
  for (let x = 0; x < 256; x++) {
    const wave = Math.sin((x / 256) * Math.PI * 24);
    const v = Math.floor(110 + wave * 24);
    mCtx.fillStyle = `rgb(${v + 4},${v + 8},${v + 12})`;
    mCtx.fillRect(x, 0, 1, 256);
  }
  const mr = seededRand(404);
  for (let i = 0; i < 180; i++) {
    mCtx.fillStyle = mr() > 0.7 ? 'rgba(130,78,42,0.18)' : 'rgba(210,220,225,0.09)';
    mCtx.fillRect(mr() * 256, mr() * 256, 8 + mr() * 18, 12 + mr() * 44);
  }
  const metalRoof = register(new THREE.CanvasTexture(mCanvas), true, 2, 1);

  // 5. Tree bark
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 128;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#5c4632';
  bCtx.fillRect(0, 0, 128, 256);
  const br = seededRand(505);
  for (let i = 0; i < 240; i++) {
    const x = br() * 128;
    const y = br() * 256;
    bCtx.fillStyle = br() > 0.5 ? '#463424' : '#71583f';
    bCtx.fillRect(x, y, 2 + br() * 4, 14 + br() * 34);
  }
  const bark = register(new THREE.CanvasTexture(bCanvas), true, 1, 2);

  // 6. Sandbag weave
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 128;
  sCanvas.height = 128;
  const sCtx = sCanvas.getContext('2d')!;
  sCtx.fillStyle = '#b9a782';
  sCtx.fillRect(0, 0, 128, 128);
  sCtx.fillStyle = 'rgba(120,104,76,0.18)';
  for (let i = 0; i < 128; i += 4) {
    sCtx.fillRect(i, 0, 1, 128);
    sCtx.fillRect(0, i, 128, 1);
  }
  const sandbag = register(new THREE.CanvasTexture(sCanvas), true, 2, 1);

  // 7. Soft radial contact shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(10,14,18,0.58)');
  shGrad.addColorStop(0.55, 'rgba(10,14,18,0.22)');
  shGrad.addColorStop(1, 'rgba(10,14,18,0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;
  created.push(contactShadow);

  // 8. Water shimmer bump texture (linear space)
  const waCanvas = document.createElement('canvas');
  waCanvas.width = 256;
  waCanvas.height = 256;
  const waCtx = waCanvas.getContext('2d')!;
  const img = waCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const h =
        Math.sin(u * 4 + v * 2) * 0.35 +
        Math.cos(u * 3 - v * 5) * 0.3 +
        Math.sin(u * 8 + v * 7) * 0.18 +
        Math.cos(u * 2 + v * 9) * 0.17;
      const val = Math.floor(128 + h * 110);
      const idx = (y * 256 + x) * 4;
      img.data[idx] = val;
      img.data[idx + 1] = val;
      img.data[idx + 2] = val;
      img.data[idx + 3] = 255;
    }
  }
  waCtx.putImageData(img, 0, 0);
  const waterNormal = register(new THREE.CanvasTexture(waCanvas), false, 18, 18);

  return {
    groundDetail,
    concrete,
    woodCrate,
    metalRoof,
    bark,
    sandbag,
    contactShadow,
    waterNormal,
    setAnisotropy: (aniso: number) => {
      const clamped = Math.max(1, Math.min(8, aniso));
      created.forEach((t) => {
        if (t !== contactShadow) {
          t.anisotropy = clamped;
          t.needsUpdate = true;
        }
      });
    },
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
