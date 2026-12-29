import { describe, it, expect } from 'vitest';
import {
  detectImageSignature,
  validateProfilePhotoFile,
  MAX_PROFILE_PHOTO_UPLOAD_BYTES,
  DEFAULT_USER_AVATAR,
} from './profilePhoto';

function makeFile(bytes: Uint8Array, name: string, type: string): File {
  const file = new File([bytes], name, { type });
  if (typeof file.arrayBuffer !== 'function') {
    Object.defineProperty(file, 'arrayBuffer', {
      value: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    });
  }
  return file;
}

describe('profilePhoto helpers', () => {
  it('exporta DEFAULT_USER_AVATAR local sem Unsplash (CA-09)', () => {
    expect(DEFAULT_USER_AVATAR).toBeTruthy();
    expect(DEFAULT_USER_AVATAR).not.toContain('unsplash');
  });

  it('detecta magic bytes de PNG, JPEG e WebP', () => {
    expect(detectImageSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(detectImageSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(
      detectImageSignature(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])),
    ).toBe('image/webp');
    expect(detectImageSignature(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBeNull();
  });

  it('aceita JPEG, PNG e WebP validos ate 5 MB (BDD-04)', async () => {
    const jpg = makeFile(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 1]), 'ana.jpg', 'image/jpeg');
    const png = makeFile(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'ana.png', 'image/png');
    const webp = makeFile(
      new Uint8Array([0x52, 0x49, 0x46, 0x46, 10, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
      'ana.webp',
      'image/webp',
    );

    expect((await validateProfilePhotoFile(jpg)).valid).toBe(true);
    expect((await validateProfilePhotoFile(png)).valid).toBe(true);
    expect((await validateProfilePhotoFile(webp)).valid).toBe(true);
  });

  it('recusa arquivo vazio, acima de 5 MB, GIF, SVG, HEIC, PDF e disfarcado (BDD-05)', async () => {
    const empty = makeFile(new Uint8Array([]), 'vazio.png', 'image/png');
    expect(await validateProfilePhotoFile(empty)).toMatchObject({ valid: false });

    const oversized = new File([new Uint8Array(10)], 'grande.jpg', { type: 'image/jpeg' });
    Object.defineProperty(oversized, 'size', { value: MAX_PROFILE_PHOTO_UPLOAD_BYTES + 1 });
    const overRes = await validateProfilePhotoFile(oversized);
    expect(overRes.valid).toBe(false);
    if ('error' in overRes) expect(overRes.error).toMatch(/5 MB/i);

    for (const [name, type, content] of [
      ['animacao.gif', 'image/gif', 'GIF89a'],
      ['desenho.svg', 'image/svg+xml', '<svg></svg>'],
      ['foto.heic', 'image/heic', 'ftypheic'],
      ['documento.pdf', 'application/pdf', '%PDF-1.7'],
      ['disfarcado.jpg', 'image/jpeg', 'texto simples'],
    ] as const) {
      const f = makeFile(new TextEncoder().encode(content), name, type);
      const res = await validateProfilePhotoFile(f);
      expect(res.valid).toBe(false);
    }
  });
});
