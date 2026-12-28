import * as THREE from 'three';

export interface ProceduralTextureSet {
  roadAlbedo: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  sidewalkAlbedo: THREE.CanvasTexture;
  curbStripe: THREE.CanvasTexture;
  permeablePaver: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  soilCrossSection: THREE.CanvasTexture;
  signTextures: THREE.CanvasTexture[];
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposables: THREE.CanvasTexture[] = [];

  // 1. 4-Lane Asphalt Road Texture (spans road width Z along V, repeats along X on U)
  const [roadCanvas, rCtx] = makeCanvas(512, 512);
  rCtx.fillStyle = '#313842';
  rCtx.fillRect(0, 0, 512, 512);

  // Fine mineral grain
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 38 + Math.floor(Math.random() * 28);
    rCtx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    rCtx.fillRect(x, y, 2, 2);
  }
  // Subtle tire wear tracks along the 4 lanes
  const laneTrackYs = [72, 178, 334, 440];
  laneTrackYs.forEach((ly) => {
    const g = rCtx.createLinearGradient(0, ly - 32, 0, ly + 32);
    g.addColorStop(0, 'rgba(20,24,30,0)');
    g.addColorStop(0.5, 'rgba(20,24,30,0.28)');
    g.addColorStop(1, 'rgba(20,24,30,0)');
    rCtx.fillStyle = g;
    rCtx.fillRect(0, ly - 32, 512, 64);
  });

  // Outer solid white shoulder lines
  rCtx.fillStyle = '#dde3ea';
  rCtx.fillRect(0, 12, 512, 7);
  rCtx.fillRect(0, 493, 512, 7);

  // Dashed lane dividers (between lane 0/1 and 2/3)
  rCtx.fillStyle = '#e2e8f0';
  for (let x = 16; x < 512; x += 128) {
    rCtx.fillRect(x, 122, 68, 6);
    rCtx.fillRect(x, 384, 68, 6);
  }

  // Center double yellow lines framing median
  rCtx.fillStyle = '#eab308';
  rCtx.fillRect(0, 232, 512, 6);
  rCtx.fillRect(0, 274, 512, 6);

  // Slight gutter grime along edges
  const topGutter = rCtx.createLinearGradient(0, 0, 0, 34);
  topGutter.addColorStop(0, 'rgba(15,18,22,0.45)');
  topGutter.addColorStop(1, 'rgba(15,18,22,0)');
  rCtx.fillStyle = topGutter;
  rCtx.fillRect(0, 0, 512, 34);
  const botGutter = rCtx.createLinearGradient(0, 478, 0, 512);
  botGutter.addColorStop(0, 'rgba(15,18,22,0)');
  botGutter.addColorStop(1, 'rgba(15,18,22,0.45)');
  rCtx.fillStyle = botGutter;
  rCtx.fillRect(0, 478, 512, 34);

  const roadAlbedo = configureTexture(roadCanvas, true, maxAniso, 6, 1);
  disposables.push(roadAlbedo);

  // 2. Road roughness map (wet puddles sheen variation)
  const [rrCanvas, rrCtx] = makeCanvas(256, 256);
  rrCtx.fillStyle = '#b8b8b8';
  rrCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 130 + Math.floor(Math.random() * 80);
    rrCtx.fillStyle = `rgb(${v},${v},${v})`;
    rrCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const roadRoughness = configureTexture(rrCanvas, false, maxAniso, 6, 1);
  disposables.push(roadRoughness);

  // 3. Sidewalk concrete paver tiles
  const [swCanvas, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#b9bcc2';
  swCtx.fillRect(0, 0, 256, 256);
  const tile = 32;
  for (let y = 0; y < 256; y += tile) {
    for (let x = 0; x < 256; x += tile) {
      const shade = 176 + Math.floor(Math.random() * 18);
      swCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
      swCtx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
    }
  }
  swCtx.strokeStyle = 'rgba(71,85,105,0.45)';
  swCtx.lineWidth = 2;
  for (let i = 0; i <= 256; i += tile) {
    swCtx.beginPath();
    swCtx.moveTo(i, 0);
    swCtx.lineTo(i, 256);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, i);
    swCtx.lineTo(256, i);
    swCtx.stroke();
  }
  const sidewalkAlbedo = configureTexture(swCanvas, true, maxAniso, 16, 1);
  disposables.push(sidewalkAlbedo);

  // 4. Thai Curb black/white stripe texture
  const [cbCanvas, cbCtx] = makeCanvas(256, 64);
  for (let x = 0; x < 256; x += 64) {
    cbCtx.fillStyle = '#e5e7eb';
    cbCtx.fillRect(x, 0, 32, 64);
    cbCtx.fillStyle = '#1f2937';
    cbCtx.fillRect(x + 32, 0, 32, 64);
  }
  cbCtx.fillStyle = 'rgba(0,0,0,0.18)';
  cbCtx.fillRect(0, 46, 256, 18);
  const curbStripe = configureTexture(cbCanvas, true, maxAniso, 14, 1);
  disposables.push(curbStripe);

  // 5. Permeable interlocking paver texture (green grass holes)
  const [ppCanvas, ppCtx] = makeCanvas(256, 256);
  ppCtx.fillStyle = '#3f6212';
  ppCtx.fillRect(0, 0, 256, 256);
  ppCtx.fillStyle = '#cbd5e1';
  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      ppCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ppCtx.fillStyle = '#4d7c0f';
      ppCtx.fillRect(x + 8, y + 8, step - 16, step - 16);
      ppCtx.fillStyle = '#cbd5e1';
    }
  }
  const permeablePaver = configureTexture(ppCanvas, true, maxAniso, 3, 2);
  disposables.push(permeablePaver);

  // 6. Soft radial contact shadow
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(10,14,20,0.62)');
  csGrad.addColorStop(0.55, 'rgba(10,14,20,0.28)');
  csGrad.addColorStop(1, 'rgba(10,14,20,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = configureTexture(csCanvas, true, maxAniso, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(contactShadow);

  // 7. Soil/sub-base cross section texture
  const [soilCanvas, soilCtx] = makeCanvas(256, 256);
  const soilGrad = soilCtx.createLinearGradient(0, 0, 0, 256);
  soilGrad.addColorStop(0, '#57534e');
  soilGrad.addColorStop(0.18, '#78716c');
  soilGrad.addColorStop(0.25, '#5c4033');
  soilGrad.addColorStop(1, '#2b201a');
  soilCtx.fillStyle = soilGrad;
  soilCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
    soilCtx.fillStyle = shade;
    soilCtx.fillRect(Math.random() * 256, Math.random() * 256, 4, 3);
  }
  const soilCrossSection = configureTexture(soilCanvas, true, maxAniso, 8, 1);
  disposables.push(soilCrossSection);

  // 8. Thai shophouse sign textures (clean painted fascias, zero external URLs)
  const signs: Array<{ text: string; bg: string; fg: string }> = [
    { text: 'กาแฟสด & เบเกอรี่', bg: '#7c2d12', fg: '#fef3c7' },
    { text: 'ร้านขายยา ชุมชน', bg: '#065f46', fg: '#ecfdf5' },
    { text: 'มินิมาร์ท 24 ชม.', bg: '#1e3a8a', fg: '#f8fafc' },
    { text: 'ก๋วยเตี๋ยวเรือ', bg: '#991b1b', fg: '#fef9c3' },
    { text: 'คลินิกทันตกรรม', bg: '#0e7490', fg: '#f0f9ff' },
    { text: 'ศูนย์ซ่อมมือถือ', bg: '#374151', fg: '#fde047' },
  ];
  const signTextures = signs.map((s) => {
    const [c, ctx] = makeCanvas(512, 96);
    ctx.fillStyle = s.bg;
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 80);
    ctx.fillStyle = s.fg;
    ctx.font = 'bold 44px "IBM Plex Sans Thai", "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.text, 256, 50);
    const tex = configureTexture(c, true, maxAniso, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    disposables.push(tex);
    return tex;
  });

  return {
    roadAlbedo,
    roadRoughness,
    sidewalkAlbedo,
    curbStripe,
    permeablePaver,
    contactShadow,
    soilCrossSection,
    signTextures,
    dispose: () => {
      disposables.forEach((t) => t.dispose());
    },
  };
}
