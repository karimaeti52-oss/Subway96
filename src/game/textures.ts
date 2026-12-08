import * as THREE from 'three';

export interface ProceduralTextureSet {
  trackBed: THREE.CanvasTexture;
  platform: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  trainSide: THREE.CanvasTexture[];
  buildingFacade: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(
  maxAnisotropy: number,
): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Track ballast gravel + wooden sleepers for 3 lanes
  const trackCanvas = document.createElement('canvas');
  trackCanvas.width = 512;
  trackCanvas.height = 512;
  const tCtx = trackCanvas.getContext('2d')!;
  tCtx.fillStyle = '#333742';
  tCtx.fillRect(0, 0, 512, 512);

  // Subtle gravel speckles
  for (let i = 0; i < 2400; i++) {
    const gx = (i * 73) % 512;
    const gy = (i * 139) % 512;
    const shade = 38 + (i % 34);
    tCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 8})`;
    tCtx.fillRect(gx, gy, 3, 3);
  }

  // Wooden sleepers across 3 tracks
  const laneCenters = [85, 256, 427];
  for (let row = 0; row < 8; row++) {
    const y = row * 64 + 14;
    for (const cx of laneCenters) {
      tCtx.fillStyle = '#4e3727';
      tCtx.fillRect(cx - 56, y, 112, 22);
      tCtx.fillStyle = '#3a271a';
      tCtx.fillRect(cx - 56, y + 17, 112, 5);
      // Steel tie plates
      tCtx.fillStyle = '#64748b';
      tCtx.fillRect(cx - 40, y + 3, 12, 14);
      tCtx.fillRect(cx + 28, y + 3, 12, 14);
    }
  }
  const trackBed = finalizeTexture(trackCanvas, aniso, 1, 3, true);

  // 2. Concrete station platform with yellow tactile line
  const platCanvas = document.createElement('canvas');
  platCanvas.width = 256;
  platCanvas.height = 256;
  const pCtx = platCanvas.getContext('2d')!;
  pCtx.fillStyle = '#64748b';
  pCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    pCtx.fillStyle = '#475569';
    pCtx.fillRect(0, y, 256, 3);
  }
  // Yellow safety edge strip
  pCtx.fillStyle = '#facc15';
  pCtx.fillRect(0, 0, 22, 256);
  pCtx.fillRect(234, 0, 22, 256);
  const platform = finalizeTexture(platCanvas, aniso, 1, 5, true);

  // 3. Red & white diagonal hazard stripe
  const hazCanvas = document.createElement('canvas');
  hazCanvas.width = 256;
  hazCanvas.height = 128;
  const hCtx = hazCanvas.getContext('2d')!;
  hCtx.fillStyle = '#f8fafc';
  hCtx.fillRect(0, 0, 256, 128);
  hCtx.fillStyle = '#dc2626';
  for (let x = -128; x < 384; x += 64) {
    hCtx.beginPath();
    hCtx.moveTo(x, 0);
    hCtx.lineTo(x + 32, 0);
    hCtx.lineTo(x + 96, 128);
    hCtx.lineTo(x + 64, 128);
    hCtx.closePath();
    hCtx.fill();
  }
  const hazardStripe = finalizeTexture(hazCanvas, aniso, 2, 1, true);

  // 4. Three stylized subway car side liveries
  const liveries = [
    { body: '#1d4ed8', stripe: '#facc15', roof: '#cbd5e1' }, // Classic Metro Blue/Gold
    { body: '#dc2626', stripe: '#f8fafc', roof: '#e2e8f0' }, // Express Crimson/White
    { body: '#059669', stripe: '#fde047', roof: '#cbd5e1' }, // Green Line/Amber
  ];
  const trainSide = liveries.map((liv) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = liv.body;
    ctx.fillRect(0, 0, 512, 256);

    // Lower ribbed metallic skirt
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 210, 512, 46);

    // Accent stripe
    ctx.fillStyle = liv.stripe;
    ctx.fillRect(0, 148, 512, 22);

    // Doors & warm lit windows
    for (let i = 0; i < 4; i++) {
      const bx = 24 + i * 124;
      // Door frame
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, 58, 44, 148);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(bx + 7, 68, 30, 52);

      // Passenger window
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx + 56, 62, 54, 62);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(bx + 61, 67, 44, 52);
    }

    // Subtle rivets / seam lines
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, 14, 512, 4);
    return finalizeTexture(c, aniso, 1, 1, true);
  });

  // 5. City skyline facade texture (vibrant daylight urban windows)
  const bldCanvas = document.createElement('canvas');
  bldCanvas.width = 256;
  bldCanvas.height = 512;
  const bCtx = bldCanvas.getContext('2d')!;
  bCtx.fillStyle = '#475569';
  bCtx.fillRect(0, 0, 256, 512);
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 6; col++) {
      const lit = (row * 7 + col * 13) % 5 !== 0;
      bCtx.fillStyle = lit
        ? (row + col) % 3 === 0
          ? '#fde68a'
          : '#bae6fd'
        : '#1e293b';
      bCtx.fillRect(16 + col * 38, 16 + row * 30, 24, 18);
    }
  }
  const buildingFacade = finalizeTexture(bldCanvas, aniso, 1, 2, true);

  // 6. Soft radial contact shadow
  const shadCanvas = document.createElement('canvas');
  shadCanvas.width = 128;
  shadCanvas.height = 128;
  const sCtx = shadCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(5, 8, 18, 0.72)');
  grad.addColorStop(0.55, 'rgba(5, 8, 18, 0.35)');
  grad.addColorStop(1, 'rgba(5, 8, 18, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shadCanvas, 1, 1, 1, true);

  return {
    trackBed,
    platform,
    hazardStripe,
    trainSide,
    buildingFacade,
    contactShadow,
    dispose: () => {
      trackBed.dispose();
      platform.dispose();
      hazardStripe.dispose();
      trainSide.forEach((t) => t.dispose());
      buildingFacade.dispose();
      contactShadow.dispose();
    },
  };
}
