import defaultUserAvatar from '../assets/img_usuario_padrao.jpeg';

export const DEFAULT_USER_AVATAR = defaultUserAvatar;
export const MAX_PROFILE_PHOTO_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (5.242.880 bytes)
export const MAX_PROFILE_PHOTO_FINAL_BYTES = 150 * 1024; // 150 KB (153.600 bytes)
export const PROFILE_PHOTO_DIMENSION = 512;

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export type ProfilePhotoValidationResult =
  | { valid: true; detectedMime: 'image/jpeg' | 'image/png' | 'image/webp' }
  | { valid: false; error: string };

function getFileExtension(name: string): string {
  const dotIdx = name.lastIndexOf('.');
  return dotIdx === -1 ? '' : name.slice(dotIdx).toLowerCase();
}

export function detectImageSignature(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return 'image/webp';
  }

  return null;
}

export async function validateProfilePhotoFile(file: File): Promise<ProfilePhotoValidationResult> {
  if (!file || file.size === 0) {
    return { valid: false, error: 'O arquivo está vazio ou é inválido.' };
  }

  if (file.size > MAX_PROFILE_PHOTO_UPLOAD_BYTES) {
    return { valid: false, error: 'O arquivo excede o tamanho máximo permitido de 5 MB.' };
  }

  const ext = getFileExtension(file.name || '');
  const mime = (file.type || '').toLowerCase();

  if ((mime && !ALLOWED_MIME_TYPES.has(mime)) || (ext && !ALLOWED_EXTENSIONS.has(ext))) {
    return {
      valid: false,
      error: 'Formato de arquivo não aceito. Envie apenas imagens JPEG/JPG, PNG ou WebP.',
    };
  }

  try {
    const headerBuf = await file.slice(0, 16).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);
    const detected = detectImageSignature(bytes);

    if (!detected) {
      return {
        valid: false,
        error: 'O arquivo está vazio, corrompido ou não corresponde a um formato aceito (JPEG, PNG ou WebP).',
      };
    }

    return { valid: true, detectedMime: detected };
  } catch {
    return { valid: false, error: 'Não foi possível ler o arquivo selecionado. Tente outra imagem.' };
  }
}

export interface CropOptions {
  zoom: number;
  offsetX: number; // -100 to 100
  offsetY: number; // -100 to 100
  preserveTransparency?: boolean;
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function renderCroppedProfilePhoto(
  image: HTMLImageElement,
  options: CropOptions,
): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  const size = PROFILE_PHOTO_DIMENSION;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível preparar o editor de imagem no navegador.');
  }

  const imgW = image.naturalWidth || image.width;
  const imgH = image.naturalHeight || image.height;
  if (!imgW || !imgH) {
    throw new Error('O arquivo está vazio ou é inválido.');
  }

  const zoom = Math.min(3, Math.max(1, options.zoom || 1));
  const baseScale = Math.max(size / imgW, size / imgH);
  const drawW = imgW * baseScale * zoom;
  const drawH = imgH * baseScale * zoom;

  const maxShiftX = Math.max(0, (drawW - size) / 2);
  const maxShiftY = Math.max(0, (drawH - size) / 2);

  const clampedX = Math.min(100, Math.max(-100, options.offsetX || 0));
  const clampedY = Math.min(100, Math.max(-100, options.offsetY || 0));

  const dx = (size - drawW) / 2 + (clampedX / 100) * maxShiftX;
  const dy = (size - drawH) / 2 + (clampedY / 100) * maxShiftY;

  if (!options.preserveTransparency) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.clearRect(0, 0, size, size);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, dx, dy, drawW, drawH);

  const qualities = [0.9, 0.82, 0.74, 0.65, 0.55, 0.45, 0.35];

  if (options.preserveTransparency) {
    // Tenta WebP preservando transparência
    for (const q of qualities) {
      const webpBlob = await canvasToBlob(canvas, 'image/webp', q);
      if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size <= MAX_PROFILE_PHOTO_FINAL_BYTES) {
        return { blob: webpBlob, fileName: 'foto-perfil.webp', mimeType: 'image/webp' };
      }
    }

    // Tenta PNG preservando transparência
    const pngBlob = await canvasToBlob(canvas, 'image/png');
    if (pngBlob && pngBlob.size <= MAX_PROFILE_PHOTO_FINAL_BYTES) {
      return { blob: pngBlob, fileName: 'foto-perfil.png', mimeType: 'image/png' };
    }

    // Fallback: fundo branco + JPEG para garantir <= 150 KB
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
  }

  for (const q of qualities) {
    const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', q);
    if (jpgBlob && jpgBlob.size <= MAX_PROFILE_PHOTO_FINAL_BYTES) {
      return { blob: jpgBlob, fileName: 'foto-perfil.jpg', mimeType: 'image/jpeg' };
    }
  }

  throw new Error('Não foi possível comprimir a imagem abaixo de 150 KB. Tente outra imagem.');
}
