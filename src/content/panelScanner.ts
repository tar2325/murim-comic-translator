export interface TrackedPanelRect {
  panelId: string;
  imageUrl: string;
  imgElement: HTMLImageElement;
  docLeft: number;
  docTop: number;
  width: number;
  height: number;
}

const MIN_PANEL_WIDTH = 260;
const MIN_PANEL_HEIGHT = 200;

let panelCounter = 0;
const elementIdMap = new WeakMap<HTMLImageElement, string>();

export function getOrAssignPanelId(img: HTMLImageElement): string {
  let id = elementIdMap.get(img);
  if (!id) {
    panelCounter += 1;
    id = `mct-panel-${panelCounter}`;
    elementIdMap.set(img, id);
  }
  return id;
}

export function getImageSourceUrl(img: HTMLImageElement): string {
  return (img.currentSrc || img.src || '').trim();
}

export function isComicPanelImage(img: HTMLImageElement): boolean {
  const src = getImageSourceUrl(img);
  if (!src) return false;
  if (src.endsWith('.svg') || src.startsWith('data:image/svg')) return false;

  const rect = img.getBoundingClientRect();
  if (rect.width < MIN_PANEL_WIDTH || rect.height < MIN_PANEL_HEIGHT) {
    return false;
  }

  // Skip images hidden via CSS
  const style = window.getComputedStyle(img);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }

  return true;
}

export function measurePanelRect(img: HTMLImageElement): TrackedPanelRect {
  const rect = img.getBoundingClientRect();
  return {
    panelId: getOrAssignPanelId(img),
    imageUrl: getImageSourceUrl(img),
    imgElement: img,
    docLeft: rect.left + window.scrollX,
    docTop: rect.top + window.scrollY,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Extracts a JPEG data URL from an already-loaded image if it is a blob:/data:/file:
 * URL or same-origin image so the background worker never fails on local/blob URLs.
 */
export function tryExtractInlineDataUrl(img: HTMLImageElement): string | undefined {
  const src = getImageSourceUrl(img);
  if (src.startsWith('data:image/')) {
    return src;
  }
  if (!src.startsWith('blob:') && !src.startsWith('file:')) {
    return undefined;
  }

  try {
    const w = img.naturalWidth || Math.round(img.getBoundingClientRect().width);
    const h = img.naturalHeight || Math.round(img.getBoundingClientRect().height);
    if (w <= 0 || h <= 0) return undefined;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return undefined;
  }
}

export function scanComicImagesInDocument(): HTMLImageElement[] {
  const allImgs = Array.from(document.querySelectorAll<HTMLImageElement>('img'));
  return allImgs.filter((img) => isComicPanelImage(img));
}
