import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// ─────────────────────────────────────────────────────────────────────────────
// GÖRSEL KÜÇÜLTME VE ARRAYBUFFER HAZIRLAYICI (React Native güvenli)
// React Native'de Blob/FormData dosya yüklemeleri platform farkları nedeniyle
// sorun çıkarabildiği için görseller expo-image-manipulator ile küçültülüp
// JPEG olarak base64 -> ArrayBuffer biçiminde Supabase Storage'a gönderilir.
// ─────────────────────────────────────────────────────────────────────────────

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;

  const byteLength = Math.floor((clean.length * 3) / 4) - padding;
  const bytes = new Uint8Array(byteLength);

  let byteIndex = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = BASE64_CHARS.indexOf(clean[i]);
    const c2 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 3]);

    const triple = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;

    if (byteIndex < byteLength) bytes[byteIndex++] = (triple >> 16) & 0xff;
    if (byteIndex < byteLength) bytes[byteIndex++] = (triple >> 8) & 0xff;
    if (byteIndex < byteLength) bytes[byteIndex++] = triple & 0xff;
  }

  return bytes.buffer;
}

export type PreparedJpegUpload = {
  arrayBuffer: ArrayBuffer;
  contentType: 'image/jpeg';
  width: number;
  height: number;
  byteLength: number;
};

// Görseli uzun kenarı en fazla `maxDimension` olacak şekilde JPEG'e yeniden kodlar.
export async function prepareJpegForUpload(
  localUri: string,
  options: { maxDimension: number; compress?: number },
): Promise<PreparedJpegUpload> {
  const { maxDimension, compress = 0.82 } = options;

  // 1) Önce mevcut boyutları okumak için context'i yükle
  const probeContext = ImageManipulator.manipulate(localUri);
  const probeRef = await probeContext.renderAsync();
  const { width, height } = probeRef;

  const longest = Math.max(width, height);
  let targetRef = probeRef;

  // 2) Uzun kenar sınırı aşıyorsa orantılı küçült
  if (longest > maxDimension) {
    const resizeContext = ImageManipulator.manipulate(localUri);
    if (width >= height) {
      resizeContext.resize({ width: maxDimension });
    } else {
      resizeContext.resize({ height: maxDimension });
    }
    targetRef = await resizeContext.renderAsync();
  }

  // 3) JPEG olarak kaydet + base64 al -> ArrayBuffer'a çevir
  const saved = await targetRef.saveAsync({
    format: SaveFormat.JPEG,
    compress,
    base64: true,
  });

  if (!saved.base64) {
    throw new Error('Görsel yükleme için hazırlanamadı.');
  }

  const arrayBuffer = base64ToArrayBuffer(saved.base64);
  return {
    arrayBuffer,
    contentType: 'image/jpeg',
    width: saved.width,
    height: saved.height,
    byteLength: arrayBuffer.byteLength,
  };
}
