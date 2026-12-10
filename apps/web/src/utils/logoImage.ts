export type LogoAspectMode = 'WIDE' | 'SQUARE' | 'CIRCLE';
export type LogoBackgroundMode = 'TRANSPARENT' | 'WHITE';

export interface LogoEditOptions {
  aspect: LogoAspectMode;
  zoom: number; // 0.5 to 2.5
  offsetX: number; // px in output space
  offsetY: number; // px in output space
  rotationDeg: 0 | 90 | 180 | 270;
  background: LogoBackgroundMode;
}

export const DEFAULT_LOGO_EDIT_OPTIONS: LogoEditOptions = {
  aspect: 'SQUARE',
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  rotationDeg: 0,
  background: 'TRANSPARENT',
};

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode selected logo image.'));
    img.src = src;
  });
}

export function getLogoCanvasDimensions(aspect: LogoAspectMode): {
  width: number;
  height: number;
} {
  return aspect === 'WIDE' ? { width: 360, height: 150 } : { width: 240, height: 240 };
}

/**
 * Renders the edited logo onto a bounded HTML5 canvas so oversized pictures
 * are safely compressed and sized for 80mm, A5, and A4 receipts without stretching.
 */
export function renderLogoToCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  options: LogoEditOptions
): void {
  const { width, height } = getLogoCanvasDimensions(options.aspect);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);
  ctx.save();

  if (options.aspect === 'CIRCLE') {
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, Math.min(width, height) / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  }

  if (options.background === 'WHITE') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }

  const naturalW = img.naturalWidth || img.width || 200;
  const naturalH = img.naturalHeight || img.height || 200;
  const isQuarterTurn = options.rotationDeg === 90 || options.rotationDeg === 270;
  const rotatedW = isQuarterTurn ? naturalH : naturalW;
  const rotatedH = isQuarterTurn ? naturalW : naturalH;

  // Scale to fit comfortably inside the bounded output canvas with subtle breathing room
  const baseScale = Math.min((width * 0.92) / rotatedW, (height * 0.92) / rotatedH);
  const scale = baseScale * options.zoom;

  ctx.translate(width / 2 + options.offsetX, height / 2 + options.offsetY);
  ctx.rotate((options.rotationDeg * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -naturalW / 2, -naturalH / 2, naturalW, naturalH);
  ctx.restore();
}

export function renderEditedLogoDataUrl(
  img: HTMLImageElement,
  options: LogoEditOptions
): string {
  const canvas = document.createElement('canvas');
  renderLogoToCanvas(canvas, img, options);
  return canvas.toDataURL('image/png');
}
