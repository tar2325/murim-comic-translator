import { Box2D, DetectedBubble, ImageSlicePlan } from '../shared/types';

export const MAX_SINGLE_IMAGE_HEIGHT = 2000;
export const DEFAULT_SLICE_HEIGHT = 1600;
export const DEFAULT_SLICE_OVERLAP = 120;

/**
 * Pure mathematical fallback slice planner (used when pixel data isn't supplied).
 */
export function planImageSlices(
  totalHeight: number,
  maxSingleHeight = MAX_SINGLE_IMAGE_HEIGHT,
  sliceHeight = DEFAULT_SLICE_HEIGHT,
  overlap = DEFAULT_SLICE_OVERLAP
): ImageSlicePlan[] {
  if (totalHeight <= 0) return [];
  if (totalHeight <= maxSingleHeight) {
    return [
      {
        sliceIndex: 0,
        yStart: 0,
        sliceHeight: totalHeight,
        totalHeight,
      },
    ];
  }

  const slices: ImageSlicePlan[] = [];
  const step = Math.max(200, sliceHeight - overlap);
  let yStart = 0;
  let index = 0;

  while (yStart < totalHeight) {
    const remaining = totalHeight - yStart;
    const currentHeight = Math.min(sliceHeight, remaining);
    slices.push({
      sliceIndex: index,
      yStart,
      sliceHeight: currentHeight,
      totalHeight,
    });
    if (yStart + currentHeight >= totalHeight) break;
    yStart += step;
    index += 1;
  }

  return slices;
}

/**
 * Scans horizontal rows around targetY and selects the cleanest gutter row
 * (lowest horizontal pixel gradient / edge energy) so tall webtoon strips are
 * cut between panels or in blank space instead of cutting right through a speech bubble!
 */
export function findBestGutterCutY(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  targetY: number,
  searchRadius = 240
): number {
  const minY = Math.max(80, targetY - searchRadius);
  const maxY = Math.min(height - 80, targetY + searchRadius);
  if (minY >= maxY) return Math.max(0, Math.min(height, targetY));

  let bestY = targetY;
  let bestScore = Number.POSITIVE_INFINITY;
  const xStep = Math.max(2, Math.floor(width / 240));

  for (let y = minY; y <= maxY; y += 2) {
    const rowBase = y * width * 4;
    let edgeEnergy = 0;
    let prevR = rgba[rowBase];
    let prevG = rgba[rowBase + 1];
    let prevB = rgba[rowBase + 2];

    for (let x = xStep; x < width; x += xStep) {
      const idx = rowBase + x * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      edgeEnergy += Math.abs(r - prevR) + Math.abs(g - prevG) + Math.abs(b - prevB);
      prevR = r;
      prevG = g;
      prevB = b;
    }

    // Small distance tie-breaker so among equally clean solid gutters we stay near targetY
    const score = edgeEnergy + Math.abs(y - targetY) * 0.15;
    if (score < bestScore) {
      bestScore = score;
      bestY = y;
    }
  }

  return bestY;
}

/**
 * Plans horizontal slices along clean panel gutters so speech bubbles are never split in half.
 */
export function planGutterAwareSlices(
  rgba: Uint8ClampedArray,
  width: number,
  totalHeight: number,
  maxSingleHeight = MAX_SINGLE_IMAGE_HEIGHT,
  idealSliceHeight = DEFAULT_SLICE_HEIGHT
): ImageSlicePlan[] {
  if (totalHeight <= 0) return [];
  if (totalHeight <= maxSingleHeight) {
    return [
      {
        sliceIndex: 0,
        yStart: 0,
        sliceHeight: totalHeight,
        totalHeight,
      },
    ];
  }

  const slices: ImageSlicePlan[] = [];
  let yStart = 0;
  let sliceIndex = 0;

  while (yStart < totalHeight) {
    const remaining = totalHeight - yStart;
    if (remaining <= maxSingleHeight) {
      slices.push({
        sliceIndex,
        yStart,
        sliceHeight: remaining,
        totalHeight,
      });
      break;
    }

    const idealEnd = yStart + idealSliceHeight;
    const cutY = findBestGutterCutY(rgba, width, totalHeight, idealEnd, 240);
    const actualEnd = Math.max(yStart + 600, Math.min(totalHeight, cutY));

    slices.push({
      sliceIndex,
      yStart,
      sliceHeight: actualEnd - yStart,
      totalHeight,
    });

    // Small 40px safety overlap only if cut had texture; clean gutters won't contain split bubbles
    yStart = Math.max(yStart + 500, actualEnd - 40);
    sliceIndex += 1;
  }

  return slices;
}

/**
 * Maps a bubble's [ymin, xmin, ymax, xmax] (0..1000) from a slice back to
 * full-image normalized [0..1000] coordinates.
 */
export function mapSliceBubbleToFullImage(
  bubble: DetectedBubble,
  slice: ImageSlicePlan
): DetectedBubble {
  const [ymin, xmin, ymax, xmax] = bubble.box_2d;
  const clampedYMin = Math.max(0, Math.min(1000, ymin));
  const clampedYMax = Math.max(clampedYMin, Math.min(1000, ymax));
  const clampedXMin = Math.max(0, Math.min(1000, xmin));
  const clampedXMax = Math.max(clampedXMin, Math.min(1000, xmax));

  const absYMinPx = slice.yStart + (clampedYMin / 1000) * slice.sliceHeight;
  const absYMaxPx = slice.yStart + (clampedYMax / 1000) * slice.sliceHeight;

  const fullYMin = Math.round((absYMinPx / slice.totalHeight) * 1000);
  const fullYMax = Math.round((absYMaxPx / slice.totalHeight) * 1000);

  return {
    ...bubble,
    box_2d: [
      Math.max(0, Math.min(1000, fullYMin)),
      Math.round(clampedXMin),
      Math.max(0, Math.min(1000, fullYMax)),
      Math.round(clampedXMax),
    ],
  };
}

/**
 * Computes Intersection over Union (IoU) for two [ymin, xmin, ymax, xmax] boxes.
 */
export function computeIoU(a: Box2D, b: Box2D): number {
  const interYMin = Math.max(a[0], b[0]);
  const interXMin = Math.max(a[1], b[1]);
  const interYMax = Math.min(a[2], b[2]);
  const interXMax = Math.min(a[3], b[3]);

  const interH = Math.max(0, interYMax - interYMin);
  const interW = Math.max(0, interXMax - interXMin);
  const interArea = interH * interW;
  if (interArea <= 0) return 0;

  const areaA = Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1]);
  const areaB = Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const union = areaA + areaB - interArea;
  return union > 0 ? interArea / union : 0;
}

/**
 * Computes Containment Ratio: intersectionArea / min(areaA, areaB).
 * Catches nested/half-split speech bubbles where IoU is artificially low!
 */
export function computeContainment(a: Box2D, b: Box2D): number {
  const interYMin = Math.max(a[0], b[0]);
  const interXMin = Math.max(a[1], b[1]);
  const interYMax = Math.min(a[2], b[2]);
  const interXMax = Math.min(a[3], b[3]);

  const interH = Math.max(0, interYMax - interYMin);
  const interW = Math.max(0, interXMax - interXMin);
  const interArea = interH * interW;
  if (interArea <= 0) return 0;

  const areaA = Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1]);
  const areaB = Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const minArea = Math.min(areaA, areaB);
  return minArea > 0 ? interArea / minArea : 0;
}

function isNearDuplicateText(a: string, b: string): boolean {
  const na = a.toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F]/g, '');
  const nb = b.toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F]/g, '');
  if (!na || !nb) return false;
  if (na === nb) return true;
  const shorter = na.length <= nb.length ? na : nb;
  const longer = na.length <= nb.length ? nb : na;
  if (shorter.length >= 6 && longer.includes(shorter)) return true;
  return false;
}

/**
 * Deduplicates overlapping or nested bubbles produced across slice seams or double-detections.
 * Uses IoU, Containment Ratio (catches sub-boxes inside a bubble!), and nearby duplicate text checks.
 */
export function deduplicateBubbles(
  bubbles: DetectedBubble[],
  iouThreshold = 0.25,
  containmentThreshold = 0.4
): DetectedBubble[] {
  const kept: DetectedBubble[] = [];

  for (const candidate of bubbles) {
    const [ymin, xmin, ymax, xmax] = candidate.box_2d;
    if (ymax <= ymin || xmax <= xmin) continue;
    if (!candidate.translated_text.trim()) continue;

    let mergedIndex = -1;
    for (let i = 0; i < kept.length; i += 1) {
      const existing = kept[i];
      const iou = computeIoU(existing.box_2d, candidate.box_2d);
      const containment = computeContainment(existing.box_2d, candidate.box_2d);

      // Same-column close boxes with overlapping/duplicate source or translated text
      const horizOverlap =
        Math.min(existing.box_2d[3], xmax) - Math.max(existing.box_2d[1], xmin);
      const minW = Math.min(existing.box_2d[3] - existing.box_2d[1], xmax - xmin);
      const vertGap = Math.max(existing.box_2d[0] - ymax, ymin - existing.box_2d[2]);
      const closeSameColumn = horizOverlap > minW * 0.5 && vertGap <= 25;
      const similarText =
        closeSameColumn &&
        (isNearDuplicateText(existing.source_text, candidate.source_text) ||
          isNearDuplicateText(existing.translated_text, candidate.translated_text));

      if (iou >= iouThreshold || containment >= containmentThreshold || similarText) {
        mergedIndex = i;
        break;
      }
    }

    if (mergedIndex === -1) {
      kept.push(candidate);
    } else {
      const existing = kept[mergedIndex];
      const existingArea =
        (existing.box_2d[2] - existing.box_2d[0]) *
        (existing.box_2d[3] - existing.box_2d[1]);
      const candArea = (ymax - ymin) * (xmax - xmin);

      // Keep the cleaner/richer text, and expand box_2d to the union so Stage 1 cleans the full span
      const unionBox: Box2D = [
        Math.min(existing.box_2d[0], ymin),
        Math.min(existing.box_2d[1], xmin),
        Math.max(existing.box_2d[2], ymax),
        Math.max(existing.box_2d[3], xmax),
      ];

      const preferCandidate =
        candidate.translated_text.length > existing.translated_text.length ||
        (candidate.translated_text.length === existing.translated_text.length &&
          candArea > existingArea);

      kept[mergedIndex] = {
        ...(preferCandidate ? candidate : existing),
        box_2d: unionBox,
      };
    }
  }

  return kept;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export interface EncodedSlice {
  plan: ImageSlicePlan;
  base64Jpeg: string;
}

export interface DecodedPanelBundle {
  fullCanvas: OffscreenCanvas;
  slices: EncodedSlice[];
}

export async function decodeDataUrlToOffscreenCanvas(dataUrl: string): Promise<OffscreenCanvas> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('ไม่สามารถสร้าง OffscreenCanvas ได้');
    ctx.drawImage(bitmap, 0, 0);
    return canvas;
  } finally {
    bitmap.close();
  }
}

/**
 * Fetches an image (CORS-free in Service Worker) or decodes a data URL,
 * draws it onto a single scaled OffscreenCanvas (reused for Stage 1 pixel cleaning!),
 * and slices tall strips along clean panel gutters into JPEG chunks.
 */
export async function fetchAndSliceImage(
  imageUrl: string,
  inlineDataUrl?: string
): Promise<DecodedPanelBundle> {
  let blob: Blob;

  if (inlineDataUrl && inlineDataUrl.startsWith('data:')) {
    const res = await fetch(inlineDataUrl);
    blob = await res.blob();
  } else {
    const res = await fetch(imageUrl, { credentials: 'include' });
    if (!res.ok) {
      throw new Error(`โหลดภาพไม่สำเร็จ (HTTP ${res.status})`);
    }
    blob = await res.blob();
  }

  const bitmap = await createImageBitmap(blob);
  try {
    const maxWidth = 1200;
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
    const targetTotalHeight = Math.max(1, Math.round(bitmap.height * scale));

    const fullCanvas = new OffscreenCanvas(targetWidth, targetTotalHeight);
    const fullCtx = fullCanvas.getContext('2d', { willReadFrequently: true });
    if (!fullCtx) {
      throw new Error('ไม่สามารถสร้าง OffscreenCanvas ได้');
    }

    fullCtx.fillStyle = '#FFFFFF';
    fullCtx.fillRect(0, 0, targetWidth, targetTotalHeight);
    fullCtx.drawImage(bitmap, 0, 0, targetWidth, targetTotalHeight);

    let plans: ImageSlicePlan[];
    if (targetTotalHeight > MAX_SINGLE_IMAGE_HEIGHT) {
      const fullImgData = fullCtx.getImageData(0, 0, targetWidth, targetTotalHeight);
      plans = planGutterAwareSlices(fullImgData.data, targetWidth, targetTotalHeight);
    } else {
      plans = planImageSlices(targetTotalHeight);
    }

    const slices: EncodedSlice[] = [];
    for (const plan of plans) {
      const sliceCanvas = new OffscreenCanvas(targetWidth, plan.sliceHeight);
      const sCtx = sliceCanvas.getContext('2d');
      if (!sCtx) throw new Error('ไม่สามารถสร้าง Slice OffscreenCanvas ได้');

      sCtx.drawImage(
        fullCanvas,
        0,
        plan.yStart,
        targetWidth,
        plan.sliceHeight,
        0,
        0,
        targetWidth,
        plan.sliceHeight
      );

      const jpegBlob = await sliceCanvas.convertToBlob({
        type: 'image/jpeg',
        quality: 0.86,
      });
      const buf = await jpegBlob.arrayBuffer();
      slices.push({
        plan,
        base64Jpeg: arrayBufferToBase64(buf),
      });
    }

    return { fullCanvas, slices };
  } finally {
    bitmap.close();
  }
}
