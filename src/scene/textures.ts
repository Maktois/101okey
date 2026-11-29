import * as THREE from 'three';
import { TileColor } from '../core/types';

const TILE_HEX: Record<TileColor, string> = {
  red: '#b91c1c',
  black: '#18181b',
  blue: '#1d4ed8',
  yellow: '#d97706',
};

export class ProceduralTextureBank {
  private tileCache = new Map<string, THREE.CanvasTexture>();
  private maxAniso = 4;

  public setMaxAnisotropy(val: number) {
    this.maxAniso = Math.max(1, val);
  }

  public getTileTexture(number: number, color: TileColor, isFakeJoker: boolean, isOkeyGlow: boolean): THREE.CanvasTexture {
    const key = `${isFakeJoker ? 'FJ' : `${color}-${number}`}-${isOkeyGlow ? 'ok' : 'n'}`;
    const existing = this.tileCache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 360;
    const ctx = canvas.getContext('2d')!;

    // Ivory / bone background with subtle warm edge shading
    const grad = ctx.createLinearGradient(0, 0, 256, 360);
    grad.addColorStop(0, '#fbf6eb');
    grad.addColorStop(0.5, '#f6eedc');
    grad.addColorStop(1, '#eae0ca');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 360);

    // Subtle inset border
    ctx.strokeStyle = isOkeyGlow ? 'rgba(217, 119, 6, 0.7)' : 'rgba(120, 95, 65, 0.16)';
    ctx.lineWidth = isOkeyGlow ? 8 : 4;
    ctx.strokeRect(10, 10, 236, 340);

    if (isFakeJoker) {
      // Traditional Ottoman star / tulip medallion for Sahte Okey
      ctx.save();
      ctx.translate(128, 155);
      ctx.strokeStyle = '#991b1b';
      ctx.fillStyle = '#b45309';
      ctx.lineWidth = 6;
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(0, -68);
        ctx.lineTo(18, -22);
        ctx.lineTo(0, 0);
        ctx.lineTo(-18, -22);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#991b1b';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#f6eedc';
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#78350f';
      ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SAHTE', 128, 286);
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('OKEY', 128, 314);
    } else {
      const hex = TILE_HEX[color];
      ctx.fillStyle = hex;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Main big numeral
      ctx.font = 'bold 138px Georgia, "Times New Roman", serif';
      ctx.fillText(String(number), 128, 138);

      // Underline for 6 and 9 clarity
      if (number === 6 || number === 9) {
        ctx.fillRect(92, 206, 72, 8);
      }

      // Classic Okey bottom circular pip / ring
      ctx.beginPath();
      ctx.arc(128, 268, 24, 0, Math.PI * 2);
      ctx.fillStyle = hex;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(128, 268, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#f6eedc';
      ctx.fill();

      // Tiny corner index
      ctx.fillStyle = hex;
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(number), 22, 34);

      if (isOkeyGlow) {
        ctx.fillStyle = '#d97706';
        ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('★', 234, 34);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    tex.needsUpdate = true;
    this.tileCache.set(key, tex);
    return tex;
  }

  public createWoodTexture(baseHex: string, grainHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = grainHex;
    for (let i = 0; i < 160; i++) {
      ctx.globalAlpha = 0.08 + Math.random() * 0.12;
      ctx.lineWidth = 1 + Math.random() * 3;
      const y = Math.random() * 512;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + (Math.random() - 0.5) * 18, 340, y + (Math.random() - 0.5) * 18, 512, y + (Math.random() - 0.5) * 10);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.maxAniso;
    return tex;
  }

  public createFeltTexture(baseHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle baize fiber weave
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    // Center decorative subtle Turkish kahve border line
    ctx.strokeStyle = 'rgba(225, 200, 140, 0.14)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 464, 464);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    return tex;
  }

  public createVeresiyeSignTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 484, 228);

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('VERESİYE', 256, 98);
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('TEKLİF ETMEYİNİZ', 256, 152);
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Peşin Satan — Veresiye Satan', 256, 200);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    return tex;
  }

  public createCalendarTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;

    // Backing board
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(0, 0, 256, 384);

    // Header
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('SAATLİ MAARİF', 128, 42);
    ctx.font = '16px Georgia, serif';
    ctx.fillText('TAKVİMİ', 128, 66);

    // White tear-off pad
    ctx.fillStyle = '#faf7f0';
    ctx.fillRect(24, 92, 208, 260);
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 92, 208, 260);

    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('KASIM', 128, 130);

    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 104px Georgia, serif';
    ctx.fillText('29', 128, 232);

    ctx.fillStyle = '#44403c';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('PAZAR', 128, 280);
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillText('“Çay var içersen...”', 128, 326);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    return tex;
  }

  public createNazarTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    const drawRing = (r: number, fill: string) => {
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    };

    drawRing(116, '#1e3a8a'); // cobalt
    drawRing(82, '#f8fafc');  // white
    drawRing(54, '#38bdf8');  // sky blue
    drawRing(28, '#0f172a');  // pupil

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    return tex;
  }

  public createFiftyLiraTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    // Warm 50 TL ochre-orange base
    const grad = ctx.createLinearGradient(0, 0, 256, 128);
    grad.addColorStop(0, '#f3b778');
    grad.addColorStop(0.5, '#e0893d');
    grad.addColorStop(1, '#d9772b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Subtle security band & frame
    ctx.fillStyle = '#fde6c8';
    ctx.fillRect(10, 10, 236, 108);
    ctx.fillStyle = '#e4954b';
    ctx.fillRect(16, 16, 224, 96);

    ctx.fillStyle = '#b45309';
    ctx.fillRect(106, 10, 12, 108);

    ctx.fillStyle = '#fff7ed';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('50', 24, 52);

    ctx.textAlign = 'right';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('50', 232, 102);

    ctx.textAlign = 'center';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('ELLİ TÜRK LİRASI', 142, 42);
    ctx.font = 'italic 11px Georgia, serif';
    ctx.fillStyle = '#fef3c7';
    ctx.fillText('TC MERKEZ BANKASI', 142, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    return tex;
  }

  public disposeAll() {
    this.tileCache.forEach((t) => t.dispose());
    this.tileCache.clear();
  }
}
