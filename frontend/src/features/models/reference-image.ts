import { rasterCanvas } from '../../lib/raster-image';

const maxEncodedLength = 4 * Math.ceil(2 * 1024 * 1024 / 3);
const pngPrefix = 'data:image/png;base64,';

export function encodeReference(image: HTMLImageElement) {
  for (let maxSide = 1536; maxSide >= 256; maxSide = Math.floor(maxSide * 0.75)) {
    const { canvas } = rasterCanvas(image, maxSide);
    const data = canvas.toDataURL('image/png');
    if (data.startsWith(pngPrefix) && data.length - pngPrefix.length <= maxEncodedLength) {
      return data.slice(pngPrefix.length);
    }
  }
  throw new Error('参考图无法转换为可发送的 PNG。');
}
