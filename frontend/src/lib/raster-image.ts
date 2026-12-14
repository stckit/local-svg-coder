import { useEffect, useState } from 'react';

export const rasterAccept = '.png,.jpg,.jpeg,.webp,.bmp,.avif,image/png,image/jpeg,image/webp,image/bmp,image/avif';

export async function loadRaster(file: File): Promise<HTMLImageElement> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if ((!extension || !rasterAccept.split(',').includes('.' + extension)) &&
    (!file.type || !rasterAccept.split(',').includes(file.type))) {
    throw new Error('请选择 PNG、JPEG、WebP、BMP 或 AVIF 图像。');
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new Error('浏览器无法读取此图像，请检查文件或尝试转换为 PNG。');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function rasterCanvas(image: HTMLImageElement, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('浏览器无法创建图像画布。');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

export function useFileUrl(file: File | undefined) {
  const [resource, setResource] = useState<{ file: File; url: string }>();
  useEffect(() => {
    if (!file) {
      setResource(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    setResource({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return resource && resource.file === file ? resource.url : undefined;
}
