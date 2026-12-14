import { ApiError } from './providers.mjs';

const maxPngBytes = 2 * 1024 * 1024;
const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex');

export function parseReferenceImage(data, provider) {
  if (data === undefined) return undefined;
  if (provider.supportsImages !== true) throw new ApiError(400, '当前模型配置未启用图像输入。');

  if (typeof data !== 'string' || data.length > 4 * Math.ceil(maxPngBytes / 3)) {
    throw new ApiError(400, '参考图必须是 2 MiB 以内的 PNG。');
  }
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length < 33 || bytes.length > maxPngBytes || bytes.toString('base64') !== data ||
    !bytes.subarray(0, 8).equals(pngSignature) || bytes.readUInt32BE(8) !== 13 ||
    bytes.toString('ascii', 12, 16) !== 'IHDR') {
    throw new ApiError(400, '参考图 PNG 数据无效。');
  }

  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width < 1 || height < 1 || width > 1536 || height > 1536) {
    throw new ApiError(400, '参考图最长边须在 1536 像素以内。');
  }
  return { data, width, height };
}
