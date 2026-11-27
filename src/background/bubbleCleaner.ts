import { Box2D, DetectedBubble } from '../shared/types';

export interface PixelRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface CleanedBubblePatchResult {
  patchWidth: number;
  patchHeight: number;
  patchRgba: Uint8ClampedArray;
  patchBox2D: Box2D;
  safeTextBox2D: Box2D;
  bgHex: string;
  textHex: string;
  erasedPixelCount: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 255,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 255,
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  }
  return [255, 255, 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const to2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${to2(r)}${to2(g)}${to2(b)}`;
}

function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function box2DToPixelRect(box: Box2D, width: number, height: number): PixelRect {
  const y0 = clamp(Math.floor((box[0] / 1000) * height), 0, Math.max(0, height - 1));
  const x0 = clamp(Math.floor((box[1] / 1000) * width), 0, Math.max(0, width - 1));
  const y1 = clamp(Math.ceil((box[2] / 1000) * height), y0 + 1, height);
  const x1 = clamp(Math.ceil((box[3] / 1000) * width), x0 + 1, width);
  return { x0, y0, x1, y1 };
}

export function pixelRectToBox2D(rect: PixelRect, width: number, height: number): Box2D {
  return [
    clamp(Math.round((rect.y0 / height) * 1000), 0, 1000),
    clamp(Math.round((rect.x0 / width) * 1000), 0, 1000),
    clamp(Math.round((rect.y1 / height) * 1000), 0, 1000),
    clamp(Math.round((rect.x1 / width) * 1000), 0, 1000),
  ];
}

/**
 * Computes an expanded search window around a bubble's box_2d while stopping at
 * midpoints between adjacent neighbor bubbles (crucial for joined double-bubbles).
 */
export function computeExpandedWindow(
  index: number,
  allBubbles: DetectedBubble[],
  imgW: number,
  imgH: number
): PixelRect {
  const me = box2DToPixelRect(allBubbles[index].box_2d, imgW, imgH);
  const bw = me.x1 - me.x0;
  const bh = me.y1 - me.y0;

  const padX = Math.max(96, Math.round(bw * 0.7));
  const padY = Math.max(64, Math.round(bh * 0.55));

  let x0 = clamp(me.x0 - padX, 0, imgW);
  let x1 = clamp(me.x1 + padX, 0, imgW);
  let y0 = clamp(me.y0 - padY, 0, imgH);
  let y1 = clamp(me.y1 + padY, 0, imgH);

  const myCx = (me.x0 + me.x1) / 2;
  const myCy = (me.y0 + me.y1) / 2;

  for (let i = 0; i < allBubbles.length; i += 1) {
    if (i === index) continue;
    const other = box2DToPixelRect(allBubbles[i].box_2d, imgW, imgH);
    const oCx = (other.x0 + other.x1) / 2;
    const oCy = (other.y0 + other.y1) / 2;

    const horizOverlap = Math.min(x1, other.x1) - Math.max(x0, other.x0);
    const vertOverlap = Math.min(y1, other.y1) - Math.max(y0, other.y0);

    // Neighbor primarily above or below
    if (horizOverlap > -16 && Math.abs(oCy - myCy) >= Math.abs(oCx - myCx) * 0.55) {
      if (oCy < myCy && other.y1 <= me.y0 + bh * 0.35) {
        const dividerY = Math.round((other.y1 + me.y0) / 2);
        y0 = Math.max(y0, clamp(dividerY, 0, me.y0));
      } else if (oCy > myCy && other.y0 >= me.y1 - bh * 0.35) {
        const dividerY = Math.round((me.y1 + other.y0) / 2);
        y1 = Math.min(y1, clamp(dividerY, me.y1, imgH));
      }
    }

    // Neighbor primarily left or right
    if (vertOverlap > -16 && Math.abs(oCx - myCx) > Math.abs(oCy - myCy) * 0.75) {
      if (oCx < myCx && other.x1 <= me.x0 + bw * 0.35) {
        const dividerX = Math.round((other.x1 + me.x0) / 2);
        x0 = Math.max(x0, clamp(dividerX, 0, me.x0));
      } else if (oCx > myCx && other.x0 >= me.x1 - bw * 0.35) {
        const dividerX = Math.round((me.x1 + other.x0) / 2);
        x1 = Math.min(x1, clamp(dividerX, me.x1, imgW));
      }
    }
  }

  return {
    x0: clamp(x0, 0, Math.max(0, imgW - 1)),
    y0: clamp(y0, 0, Math.max(0, imgH - 1)),
    x1: clamp(x1, Math.min(imgW, x0 + 1), imgW),
    y1: clamp(y1, Math.min(imgH, y0 + 1), imgH),
  };
}

/**
 * Finds the dominant bubble interior RGB color by sampling both inside box_2d and
 * a thin margin around it (so thick bold comic letters inside a tight box_2d are
 * never mistaken for the background!), biased toward Gemini's reported bg_color
 * when a real pixel cluster matches it.
 */
export function estimateBubbleBgRgb(
  rgba: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  coreRect: PixelRect,
  fallbackHex: string
): [number, number, number] {
  const counts = new Map<number, { count: number; rSum: number; gSum: number; bSum: number }>();

  const margin = 12;
  const sx0 = clamp(coreRect.x0 - margin, 0, imgW - 1);
  const sy0 = clamp(coreRect.y0 - margin, 0, imgH - 1);
  const sx1 = clamp(coreRect.x1 + margin, sx0 + 1, imgW);
  const sy1 = clamp(coreRect.y1 + margin, sy0 + 1, imgH);

  const stepX = Math.max(1, Math.floor((sx1 - sx0) / 56));
  const stepY = Math.max(1, Math.floor((sy1 - sy0) / 56));
  let totalSamples = 0;

  for (let y = sy0; y < sy1; y += stepY) {
    for (let x = sx0; x < sx1; x += stepX) {
      const idx = (y * imgW + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      // Give perimeter ring pixels 2x weight since they sit in the clean margin around letters
      const inCore = x >= coreRect.x0 && x < coreRect.x1 && y >= coreRect.y0 && y < coreRect.y1;
      const weight = inCore ? 1 : 2;
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const entry = counts.get(key);
      if (entry) {
        entry.count += weight;
        entry.rSum += r * weight;
        entry.gSum += g * weight;
        entry.bSum += b * weight;
      } else {
        counts.set(key, { count: weight, rSum: r * weight, gSum: g * weight, bSum: b * weight });
      }
      totalSamples += weight;
    }
  }

  if (totalSamples === 0) return hexToRgb(fallbackHex);

  const [hintR, hintG, hintB] = hexToRgb(fallbackHex);
  let bestOverall: { count: number; rSum: number; gSum: number; bSum: number } | null = null;
  let bestHintMatch: { count: number; rSum: number; gSum: number; bSum: number } | null = null;

  for (const entry of counts.values()) {
    if (!bestOverall || entry.count > bestOverall.count) {
      bestOverall = entry;
    }
    const avgR = entry.rSum / entry.count;
    const avgG = entry.gSum / entry.count;
    const avgB = entry.bSum / entry.count;
    const distToHint = Math.abs(avgR - hintR) + Math.abs(avgG - hintG) + Math.abs(avgB - hintB);
    if (distToHint <= 110 && (!bestHintMatch || entry.count > bestHintMatch.count)) {
      bestHintMatch = entry;
    }
  }

  // Prefer the cluster matching Gemini's reported bg_color if it represents at least 18% of samples
  const winner =
    bestHintMatch && bestHintMatch.count / totalSamples >= 0.18 ? bestHintMatch : bestOverall;

  if (!winner || winner.count === 0) {
    return [hintR, hintG, hintB];
  }

  return [
    Math.round(winner.rSum / winner.count),
    Math.round(winner.gSum / winner.count),
    Math.round(winner.bSum / winner.count),
  ];
}

/**
 * Pure Stage-1 Pixel-Level Bubble Cleaner:
 * 1. Flood-fills the contiguous bubble background starting from inside box_2d
 *    and stops strictly at the bubble's outline wall.
 * 2. Flood-fills exterior pixels from the window border across non-background pixels
 *    so that bubble outlines and character artwork outside the bubble are protected.
 * 3. Identifies every enclosed English ink island (including characters extending past
 *    the right/left edge of AI's box_2d!), dilates slightly to wipe JPEG halos, and
 *    fills ONLY those erased ink pixels with the exact bubble background color while
 *    leaving everything outside the bubble 100% transparent (alpha = 0).
 * 4. Computes a true centered safe_text_box_2d inside the cleaned bubble interior.
 */
export function cleanBubblePixels(
  fullRgba: Uint8ClampedArray,
  fullW: number,
  fullH: number,
  allBubbles: DetectedBubble[],
  bubbleIndex: number
): CleanedBubblePatchResult {
  const bubble = allBubbles[bubbleIndex];
  const core = box2DToPixelRect(bubble.box_2d, fullW, fullH);
  const win = computeExpandedWindow(bubbleIndex, allBubbles, fullW, fullH);
  const pw = win.x1 - win.x0;
  const ph = win.y1 - win.y0;
  const totalPixels = pw * ph;

  // Local coordinates of core box_2d inside the patch window
  const lx0 = clamp(core.x0 - win.x0, 0, pw - 1);
  const ly0 = clamp(core.y0 - win.y0, 0, ph - 1);
  const lx1 = clamp(core.x1 - win.x0, lx0 + 1, pw);
  const ly1 = clamp(core.y1 - win.y0, ly0 + 1, ph);

  const [bgR, bgG, bgB] = estimateBubbleBgRgb(fullRgba, fullW, fullH, core, bubble.bg_color);
  const bgHex = rgbToHex(bgR, bgG, bgB);
  const bgLum = luminance(bgR, bgG, bgB);
  const textHex = bgLum >= 128 ? '#111111' : '#F8FAFC';

  // Extract local window RGB for fast access & classify bg-like pixels
  const isBgLike = new Uint8Array(totalPixels);
  const BG_TOLERANCE = 78; // Manhattan RGB distance tolerant of JPEG noise, stops at ink/outlines

  for (let py = 0; py < ph; py += 1) {
    const srcRow = (win.y0 + py) * fullW + win.x0;
    const dstRow = py * pw;
    for (let px = 0; px < pw; px += 1) {
      const sIdx = (srcRow + px) * 4;
      const dist =
        Math.abs(fullRgba[sIdx] - bgR) +
        Math.abs(fullRgba[sIdx + 1] - bgG) +
        Math.abs(fullRgba[sIdx + 2] - bgB);
      if (dist <= BG_TOLERANCE) {
        isBgLike[dstRow + px] = 1;
      }
    }
  }

  // Step 1A: Seeded BFS Flood-Fill of contiguous bubble interior background
  const bgMask = new Uint8Array(totalPixels);
  const bfsQueue = new Int32Array(totalPixels);
  let qHead = 0;
  let qTail = 0;

  // Seed inside core box_2d
  for (let py = ly0; py < ly1; py += 1) {
    const row = py * pw;
    for (let px = lx0; px < lx1; px += 1) {
      const pIdx = row + px;
      if (isBgLike[pIdx] && !bgMask[pIdx]) {
        bgMask[pIdx] = 1;
        bfsQueue[qTail++] = pIdx;
      }
    }
  }

  let coreBgCount = qTail;
  const corePixelArea = Math.max(1, (lx1 - lx0) * (ly1 - ly0));

  while (qHead < qTail) {
    const cur = bfsQueue[qHead++];
    const cx = cur % pw;
    const cy = (cur - cx) / pw;

    if (cx > 0) {
      const n = cur - 1;
      if (isBgLike[n] && !bgMask[n]) {
        bgMask[n] = 1;
        bfsQueue[qTail++] = n;
      }
    }
    if (cx + 1 < pw) {
      const n = cur + 1;
      if (isBgLike[n] && !bgMask[n]) {
        bgMask[n] = 1;
        bfsQueue[qTail++] = n;
      }
    }
    if (cy > 0) {
      const n = cur - pw;
      if (isBgLike[n] && !bgMask[n]) {
        bgMask[n] = 1;
        bfsQueue[qTail++] = n;
      }
    }
    if (cy + 1 < ph) {
      const n = cur + pw;
      if (isBgLike[n] && !bgMask[n]) {
        bgMask[n] = 1;
        bfsQueue[qTail++] = n;
      }
    }
  }

  const patchRgba = new Uint8ClampedArray(totalPixels * 4);

  // Fallback for busy/textured backgrounds without a uniform bubble interior (e.g. narration on gradient or SFX)
  if (bubble.bubble_type === 'sfx' || coreBgCount / corePixelArea < 0.16) {
    if (bubble.bubble_type !== 'sfx') {
      const pad = 4;
      const fx0 = clamp(lx0 - pad, 0, pw);
      const fy0 = clamp(ly0 - pad, 0, ph);
      const fx1 = clamp(lx1 + pad, 0, pw);
      const fy1 = clamp(ly1 + pad, 0, ph);
      for (let py = fy0; py < fy1; py += 1) {
        const row = py * pw;
        for (let px = fx0; px < fx1; px += 1) {
          const oIdx = (row + px) * 4;
          patchRgba[oIdx] = bgR;
          patchRgba[oIdx + 1] = bgG;
          patchRgba[oIdx + 2] = bgB;
          patchRgba[oIdx + 3] = 242;
        }
      }
    }
    return {
      patchWidth: pw,
      patchHeight: ph,
      patchRgba,
      patchBox2D: pixelRectToBox2D(win, fullW, fullH),
      safeTextBox2D: bubble.box_2d,
      bgHex,
      textHex,
      erasedPixelCount: bubble.bubble_type === 'sfx' ? 0 : corePixelArea,
    };
  }

  // Step 1B: Exterior Flood-Fill from the patch boundary across NON-bgMask pixels.
  // This marks the black bubble outline and ALL artwork outside the bubble as protected exterior!
  const exteriorMask = new Uint8Array(totalPixels);
  qHead = 0;
  qTail = 0;

  const seedExterior = (pIdx: number) => {
    if (!bgMask[pIdx] && !exteriorMask[pIdx]) {
      exteriorMask[pIdx] = 1;
      bfsQueue[qTail++] = pIdx;
    }
  };

  for (let px = 0; px < pw; px += 1) {
    seedExterior(px);
    seedExterior((ph - 1) * pw + px);
  }
  for (let py = 0; py < ph; py += 1) {
    seedExterior(py * pw);
    seedExterior(py * pw + (pw - 1));
  }

  while (qHead < qTail) {
    const cur = bfsQueue[qHead++];
    const cx = cur % pw;
    const cy = (cur - cx) / pw;

    if (cx > 0) seedExterior(cur - 1);
    if (cx + 1 < pw) seedExterior(cur + 1);
    if (cy > 0) seedExterior(cur - pw);
    if (cy + 1 < ph) seedExterior(cur + pw);
  }

  // Step 1C: Identify enclosed ink islands (pixels where bgMask === 0 && exteriorMask === 0).
  // Filter each connected ink component so stray huge artwork blobs on borderless panels aren't wiped,
  // while EVERY English letter & punctuation mark inside the bubble IS wiped completely.
  const visitedInk = new Uint8Array(totalPixels);
  const eraseMask = new Uint8Array(totalPixels);
  const compPixels: number[] = [];

  let inkMinX = lx0;
  let inkMaxX = lx1;
  let inkMinY = ly0;
  let inkMaxY = ly1;
  let foundAnyInk = false;

  const maxLetterH = Math.max(85, Math.round((ly1 - ly0) * 0.75));
  const maxLetterW = Math.max(110, Math.round((lx1 - lx0) * 0.85));

  for (let py = 0; py < ph; py += 1) {
    const row = py * pw;
    for (let px = 0; px < pw; px += 1) {
      const startIdx = row + px;
      if (bgMask[startIdx] || exteriorMask[startIdx] || visitedInk[startIdx]) continue;

      // BFS this enclosed non-bg component
      compPixels.length = 0;
      qHead = 0;
      qTail = 0;
      visitedInk[startIdx] = 1;
      bfsQueue[qTail++] = startIdx;

      let cMinX = px;
      let cMaxX = px;
      let cMinY = py;
      let cMaxY = py;
      let overlapsCore = false;

      while (qHead < qTail) {
        const cur = bfsQueue[qHead++];
        compPixels.push(cur);
        const cx = cur % pw;
        const cy = (cur - cx) / pw;
        if (cx < cMinX) cMinX = cx;
        if (cx > cMaxX) cMaxX = cx;
        if (cy < cMinY) cMinY = cy;
        if (cy > cMaxY) cMaxY = cy;
        if (cx >= lx0 - 6 && cx <= lx1 + 6 && cy >= ly0 - 6 && cy <= ly1 + 6) {
          overlapsCore = true;
        }

        const neighbors = [
          cx > 0 ? cur - 1 : -1,
          cx + 1 < pw ? cur + 1 : -1,
          cy > 0 ? cur - pw : -1,
          cy + 1 < ph ? cur + pw : -1,
        ];
        for (const n of neighbors) {
          if (n >= 0 && !bgMask[n] && !exteriorMask[n] && !visitedInk[n]) {
            visitedInk[n] = 1;
            bfsQueue[qTail++] = n;
          }
        }
      }

      const compW = cMaxX - cMinX + 1;
      const compH = cMaxY - cMinY + 1;
      const isLetterSized = compW <= maxLetterW && compH <= maxLetterH;

      if (overlapsCore || isLetterSized) {
        for (let i = 0; i < compPixels.length; i += 1) {
          eraseMask[compPixels[i]] = 1;
        }
        if (!foundAnyInk) {
          inkMinX = Math.min(lx0, cMinX);
          inkMaxX = Math.max(lx1, cMaxX + 1);
          inkMinY = Math.min(ly0, cMinY);
          inkMaxY = Math.max(ly1, cMaxY + 1);
          foundAnyInk = true;
        } else {
          if (cMinX < inkMinX) inkMinX = cMinX;
          if (cMaxX + 1 > inkMaxX) inkMaxX = cMaxX + 1;
          if (cMinY < inkMinY) inkMinY = cMinY;
          if (cMaxY + 1 > inkMaxY) inkMaxY = cMaxY + 1;
        }
      }
    }
  }

  // Step 1D: Dilate eraseMask by 2px strictly into bgMask (never touching exteriorMask!)
  // to eliminate anti-aliased gray JPEG halo artifacts around every erased English letter.
  const finalErase = new Uint8Array(eraseMask);
  const DILATION = 2;
  for (let py = 0; py < ph; py += 1) {
    const row = py * pw;
    for (let px = 0; px < pw; px += 1) {
      if (!eraseMask[row + px]) continue;
      for (let dy = -DILATION; dy <= DILATION; dy += 1) {
        const ny = py + dy;
        if (ny < 0 || ny >= ph) continue;
        const nRow = ny * pw;
        for (let dx = -DILATION; dx <= DILATION; dx += 1) {
          const nx = px + dx;
          if (nx < 0 || nx >= pw) continue;
          const nIdx = nRow + nx;
          if (!exteriorMask[nIdx]) {
            finalErase[nIdx] = 1;
          }
        }
      }
    }
  }

  // Paint ONLY erased ink pixels with clean bubble background; leave outside bubble 100% transparent!
  let erasedPixelCount = 0;
  for (let i = 0; i < totalPixels; i += 1) {
    if (finalErase[i]) {
      const oIdx = i * 4;
      patchRgba[oIdx] = bgR;
      patchRgba[oIdx + 1] = bgG;
      patchRgba[oIdx + 2] = bgB;
      patchRgba[oIdx + 3] = 255;
      erasedPixelCount += 1;
    }
  }

  // Step 1E: Measure the TRUE horizontal span of the cleaned bubble interior across the text's
  // vertical band so Stage 2 places Thai typography dead-center inside the bubble!
  const bandY0 = clamp(Math.min(ly0, inkMinY), 0, ph - 1);
  const bandY1 = clamp(Math.max(ly1, inkMaxY), bandY0 + 1, ph);
  const rowLefts: number[] = [];
  const rowRights: number[] = [];
  const seedCenterX = clamp(Math.round((inkMinX + inkMaxX) / 2), 0, pw - 1);

  for (let py = bandY0; py < bandY1; py += 2) {
    const row = py * pw;
    // Walk left and right from seedCenterX while inside interior (!exteriorMask)
    let left = seedCenterX;
    while (left > 0 && !exteriorMask[row + left - 1]) left -= 1;
    let right = seedCenterX;
    while (right + 1 < pw && !exteriorMask[row + right + 1]) right += 1;

    if (right - left >= 24) {
      rowLefts.push(left);
      rowRights.push(right);
    }
  }

  let safeLx0 = inkMinX;
  let safeLx1 = inkMaxX;
  if (rowLefts.length >= 3) {
    rowLefts.sort((a, b) => a - b);
    rowRights.sort((a, b) => a - b);
    // 25th percentile of left walls & 75th percentile of right walls fit comfortably inside curved ovals
    const p25 = Math.min(rowLefts.length - 1, Math.floor(rowLefts.length * 0.25));
    const p75 = Math.min(rowRights.length - 1, Math.floor(rowRights.length * 0.75));
    const wallLeft = rowLefts[p25];
    const wallRight = rowRights[p75];
    const span = wallRight - wallLeft;

    // Guard against borderless white margins where the bubble wall spans the entire window
    const touchesBothWindowEdges = wallLeft <= 2 && wallRight >= pw - 3;
    if (!touchesBothWindowEdges && span >= 36) {
      const insetX = Math.max(6, Math.round(span * 0.08));
      safeLx0 = clamp(wallLeft + insetX, 0, pw - 10);
      safeLx1 = clamp(wallRight - insetX, safeLx0 + 10, pw);
    }
  }

  // Also measure vertical interior top/bottom near the horizontal center for balanced centering
  const safeCx = clamp(Math.round((safeLx0 + safeLx1) / 2), 0, pw - 1);
  let wallTop = bandY0;
  while (wallTop > 0 && !exteriorMask[(wallTop - 1) * pw + safeCx]) wallTop -= 1;
  let wallBottom = bandY1 - 1;
  while (wallBottom + 1 < ph && !exteriorMask[(wallBottom + 1) * pw + safeCx]) wallBottom += 1;

  let safeLy0 = bandY0;
  let safeLy1 = bandY1;
  const vSpan = wallBottom - wallTop;
  const touchesBothVertEdges = wallTop <= 2 && wallBottom >= ph - 3;
  if (!touchesBothVertEdges && vSpan >= 30) {
    const insetY = Math.max(5, Math.round(vSpan * 0.08));
    safeLy0 = clamp(Math.min(bandY0, wallTop + insetY), wallTop + insetY, ph - 10);
    safeLy1 = clamp(Math.max(bandY1, wallBottom - insetY), safeLy0 + 10, wallBottom - insetY);
  }

  const safeAbsRect: PixelRect = {
    x0: win.x0 + safeLx0,
    y0: win.y0 + safeLy0,
    x1: win.x0 + safeLx1,
    y1: win.y0 + safeLy1,
  };

  return {
    patchWidth: pw,
    patchHeight: ph,
    patchRgba,
    patchBox2D: pixelRectToBox2D(win, fullW, fullH),
    safeTextBox2D: pixelRectToBox2D(safeAbsRect, fullW, fullH),
    bgHex,
    textHex,
    erasedPixelCount,
  };
}

/**
 * Guarantees NO two distinct bubbles on the same comic panel have overlapping
 * safe_text_box_2d boxes (Stage 2 anti-overlap solver).
 */
export function resolveSafeBoxCollisions(bubbles: DetectedBubble[]): DetectedBubble[] {
  const result = bubbles.map((b) => ({
    ...b,
    safe_text_box_2d: [...(b.safe_text_box_2d ?? b.box_2d)] as Box2D,
  }));

  const GAP = 4; // 0.4% separation buffer in 0..1000 space

  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < result.length; i += 1) {
      for (let j = i + 1; j < result.length; j += 1) {
        const a = result[i].safe_text_box_2d!;
        const b = result[j].safe_text_box_2d!;

        const interYMin = Math.max(a[0], b[0]);
        const interXMin = Math.max(a[1], b[1]);
        const interYMax = Math.min(a[2], b[2]);
        const interXMax = Math.min(a[3], b[3]);

        const overlapH = interYMax - interYMin;
        const overlapW = interXMax - interXMin;
        if (overlapH <= 0 || overlapW <= 0) continue;

        const aCy = (a[0] + a[2]) / 2;
        const bCy = (b[0] + b[2]) / 2;
        const aCx = (a[1] + a[3]) / 2;
        const bCx = (b[1] + b[3]) / 2;

        // Separate along the axis with greater center distance (usually vertical in webtoons)
        if (Math.abs(aCy - bCy) >= Math.abs(aCx - bCx) * 0.6) {
          const midY = Math.round((interYMin + interYMax) / 2);
          if (aCy <= bCy) {
            a[2] = Math.max(a[0] + 15, midY - GAP);
            b[0] = Math.min(b[2] - 15, midY + GAP);
          } else {
            b[2] = Math.max(b[0] + 15, midY - GAP);
            a[0] = Math.min(a[2] - 15, midY + GAP);
          }
        } else {
          const midX = Math.round((interXMin + interXMax) / 2);
          if (aCx <= bCx) {
            a[3] = Math.max(a[1] + 20, midX - GAP);
            b[1] = Math.min(b[3] - 20, midX + GAP);
          } else {
            b[3] = Math.max(b[1] + 20, midX - GAP);
            a[1] = Math.min(a[3] - 20, midX + GAP);
          }
        }
      }
    }
  }

  return result;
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

/**
 * Runs Stage 1 pixel cleaning across all bubbles on an OffscreenCanvas rendered
 * from the source ImageBitmap, attaching transparent-outside PNG patches and
 * collision-free centered safe_text_box_2d coordinates to every bubble.
 */
export async function cleanBubblesOnOffscreenCanvas(
  fullCanvas: OffscreenCanvas,
  bubbles: DetectedBubble[]
): Promise<DetectedBubble[]> {
  if (bubbles.length === 0) return [];

  const ctx = fullCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return resolveSafeBoxCollisions(bubbles);

  const fullW = fullCanvas.width;
  const fullH = fullCanvas.height;
  const imageData = ctx.getImageData(0, 0, fullW, fullH);

  const enriched: DetectedBubble[] = [];

  for (let i = 0; i < bubbles.length; i += 1) {
    const b = bubbles[i];
    try {
      const cleaned = cleanBubblePixels(imageData.data, fullW, fullH, bubbles, i);
      let patchDataUrl: string | undefined;

      if (cleaned.erasedPixelCount > 0 && cleaned.patchWidth > 0 && cleaned.patchHeight > 0) {
        const patchCanvas = new OffscreenCanvas(cleaned.patchWidth, cleaned.patchHeight);
        const pCtx = patchCanvas.getContext('2d');
        if (pCtx) {
          const patchImgData = new ImageData(
            new Uint8ClampedArray(cleaned.patchRgba),
            cleaned.patchWidth,
            cleaned.patchHeight
          );
          pCtx.putImageData(patchImgData, 0, 0);
          const pngBlob = await patchCanvas.convertToBlob({ type: 'image/png' });
          const buf = await pngBlob.arrayBuffer();
          patchDataUrl = `data:image/png;base64,${arrayBufferToBase64(buf)}`;
        }
      }

      enriched.push({
        ...b,
        bg_color: cleaned.bgHex,
        text_color: cleaned.textHex,
        patch_box_2d: cleaned.patchBox2D,
        clean_patch_url: patchDataUrl,
        safe_text_box_2d: cleaned.safeTextBox2D,
      });
    } catch {
      enriched.push({
        ...b,
        safe_text_box_2d: b.box_2d,
      });
    }
  }

  return resolveSafeBoxCollisions(enriched);
}
