const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const maxFileSize = 10 * 1024 * 1024;
const maxSide = 8192;
const maxPixels = 32000000;

/** 读取图片头中的尺寸，避免为检查像素上限先解码整张图片。 */
const readDimensions = (bytes: Uint8Array): [number, number] | undefined => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (offset: number, length: number) => String.fromCharCode(...bytes.subarray(offset, offset + length));
  if (bytes.length >= 24 && text(1, 3) === 'PNG' && view.getUint32(0) === 0x89504e47
    && view.getUint32(4) === 0x0d0a1a0a && text(12, 4) === 'IHDR') {
    return [view.getUint32(16), view.getUint32(20)];
  }
  if (bytes.length >= 12 && text(0, 4) === 'RIFF' && text(8, 4) === 'WEBP') {
    for (let offset = 12; offset + 8 <= bytes.length;) {
      const kind = text(offset, 4);
      const size = view.getUint32(offset + 4, true);
      const start = offset + 8;
      if (size > bytes.length - start) return;
      const uint24 = (position: number) => bytes[position] | (bytes[position + 1] << 8) | (bytes[position + 2] << 16);
      if (kind === 'VP8X' && size >= 10) return [uint24(start + 4) + 1, uint24(start + 7) + 1];
      if (kind === 'VP8L' && size >= 5 && bytes[start] === 0x2f) {
        const bits = view.getUint32(start + 1, true);
        return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
      }
      if (kind === 'VP8 ' && size >= 10 && text(start + 3, 3) === '\x9d\x01\x2a') {
        return [view.getUint16(start + 6, true) & 0x3fff, view.getUint16(start + 8, true) & 0x3fff];
      }
      offset = start + size + (size % 2);
    }
  }
  if (bytes.length >= 4 && view.getUint16(0) === 0xffd8) {
    let offset = 2;
    while (offset < bytes.length) {
      if (bytes[offset++] !== 0xff) return;
      while (offset < bytes.length && bytes[offset] === 0xff) offset++;
      if (offset >= bytes.length) return;
      const marker = bytes[offset++];
      if (marker === 0xda || marker === 0xd9) return;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > bytes.length) return;
      const size = view.getUint16(offset);
      if (size < 2 || offset + size > bytes.length) return;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && size >= 7) {
        return [view.getUint16(offset + 5), view.getUint16(offset + 3)];
      }
      offset += size;
    }
  }
};

/** 校验头像原图格式、文件大小和像素上限；通过后才交给裁剪器解码。 */
export const validateAvatarFile = async (file: Blob): Promise<void> => {
  if (!allowedTypes.has(file.type)) throw new Error('请选择 JPEG、PNG 或 WebP 图片');
  if (file.size > maxFileSize) throw new Error('头像图片不能超过10MB');
  const size = readDimensions(new Uint8Array(await file.arrayBuffer()));
  if (!size || !size[0] || !size[1]) throw new Error('无法读取图片尺寸，请重新选择');
  const [width, height] = size;
  if (width > maxSide || height > maxSide || width * height > maxPixels) {
    throw new Error('图片宽高不能超过8192像素，总像素不能超过3200万');
  }
};
