/** Strip JPEG APP1 EXIF and PNG eXIf chunks so uploads do not carry GPS metadata. */

function stripJpegExif(buf: Buffer): Buffer {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return buf;
  const parts: Buffer[] = [buf.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= buf.length) {
    if (buf[offset] !== 0xff) {
      parts.push(buf.subarray(offset));
      break;
    }
    const marker = buf[offset + 1];
    if (marker === 0xda) {
      parts.push(buf.subarray(offset));
      break;
    }
    const size = buf.readUInt16BE(offset + 2);
    const end = offset + 2 + size;
    if (end > buf.length) {
      parts.push(buf.subarray(offset));
      break;
    }
    if (marker !== 0xe1) parts.push(buf.subarray(offset, end));
    offset = end;
  }
  return Buffer.concat(parts);
}

function stripPngExif(buf: Buffer): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(sig)) return buf;
  const parts: Buffer[] = [buf.subarray(0, 8)];
  let offset = 8;
  while (offset + 12 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const end = offset + 12 + len;
    if (end > buf.length) {
      parts.push(buf.subarray(offset));
      break;
    }
    if (type !== 'eXIf') parts.push(buf.subarray(offset, end));
    offset = end;
    if (type === 'IEND') break;
  }
  return Buffer.concat(parts);
}

export function stripExifFromBuffer(buf: Buffer): Buffer {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8) return stripJpegExif(buf);
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50) return stripPngExif(buf);
  return buf;
}

export function stripExifFromDataUrl(data: string): string {
  const match = /^data:([^;]+);base64,(.+)$/i.exec(data.trim());
  if (!match) return data;
  const mime = match[1];
  if (!/^image\/(jpeg|jpg|png)$/i.test(mime)) return data;
  try {
    const cleaned = stripExifFromBuffer(Buffer.from(match[2], 'base64'));
    return `data:${mime};base64,${cleaned.toString('base64')}`;
  } catch {
    return data;
  }
}
