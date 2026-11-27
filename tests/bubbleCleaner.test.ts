import { describe, expect, it } from 'vitest';
import { cleanBubblePixels, resolveSafeBoxCollisions } from '../src/background/bubbleCleaner';
import { DetectedBubble } from '../src/shared/types';

function createSyntheticOvalBubbleImage(width: number, height: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  const cx = width / 2;
  const cy = height / 2;
  const rx = 110;
  const ry = 70;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d = dx * dx + dy * dy;

      if (d > 1.06) {
        // Dark purple character hair outside bubble
        rgba[idx] = 42;
        rgba[idx + 1] = 27;
        rgba[idx + 2] = 61;
        rgba[idx + 3] = 255;
      } else if (d >= 0.92) {
        // Black speech bubble outline
        rgba[idx] = 10;
        rgba[idx + 1] = 10;
        rgba[idx + 2] = 10;
        rgba[idx + 3] = 255;
      } else {
        // Pure white speech bubble interior
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
        rgba[idx + 3] = 255;
      }
    }
  }

  // Paint simulated English letters across left AND right sides inside the oval
  // Left letter block: x=75..115, y=85..115
  // Right letter block (intentionally OUTSIDE an undersized AI box_2d!): x=185..225, y=85..115
  const letterBlocks = [
    { x0: 75, y0: 85, x1: 115, y1: 115 },
    { x0: 130, y0: 85, x1: 165, y1: 115 },
    { x0: 185, y0: 85, x1: 225, y1: 115 },
  ];

  for (const blk of letterBlocks) {
    for (let y = blk.y0; y < blk.y1; y += 1) {
      for (let x = blk.x0; x < blk.x1; x += 1) {
        const idx = (y * width + x) * 4;
        rgba[idx] = 15;
        rgba[idx + 1] = 15;
        rgba[idx + 2] = 15;
        rgba[idx + 3] = 255;
      }
    }
  }

  return rgba;
}

describe('bubbleCleaner (Stage 1 pixel cleaner + Stage 2 collision solver)', () => {
  it('erases ALL English letters inside the oval (even those past right edge of box_2d) while keeping hair outside 100% transparent', () => {
    const w = 300;
    const h = 200;
    const rgba = createSyntheticOvalBubbleImage(w, h);

    // Undersized AI box_2d that missed the rightmost English word block at x=185..225!
    const bubble: DetectedBubble = {
      box_2d: [400, 230, 600, 560], // x = 69..168 (misses x=185..225!)
      source_text: 'THERE IS NO REASON TO RELEASE THEM',
      translated_text: 'ไม่มีเหตุผลที่จะต้องปล่อยพวกมันไป',
      bubble_type: 'speech',
      bg_color: '#FFFFFF',
      text_color: '#111111',
    };

    const result = cleanBubblePixels(rgba, w, h, [bubble], 0);
    expect(result.erasedPixelCount).toBeGreaterThan(2000);

    const patchX0 = Math.round((result.patchBox2D[1] / 1000) * w);
    const patchY0 = Math.round((result.patchBox2D[0] / 1000) * h);

    // Check pixel inside the MISSED right-side English word (x=205, y=100) => MUST be erased to white!
    const rx = 205 - patchX0;
    const ry = 100 - patchY0;
    expect(rx).toBeGreaterThanOrEqual(0);
    expect(rx).toBeLessThan(result.patchWidth);
    const rIdx = (ry * result.patchWidth + rx) * 4;
    expect(result.patchRgba[rIdx + 3]).toBe(255); // Opaque clean fill
    expect(result.patchRgba[rIdx]).toBeGreaterThan(240); // Clean white

    // Check pixel on dark purple character hair OUTSIDE the bubble (top-left corner of patch: px=2, py=2)
    // MUST remain alpha = 0 (transparent — zero white corners spilling onto hair!)
    const outerIdx = (2 * result.patchWidth + 2) * 4;
    expect(result.patchRgba[outerIdx + 3]).toBe(0);

    // Verify safeTextBox2D expanded rightwards to center cleanly inside the oval interior
    expect(result.safeTextBox2D[3]).toBeGreaterThan(680);
  });

  it('separates overlapping adjacent safe_text_box_2d regions cleanly with zero overlap', () => {
    const upper: DetectedBubble = {
      box_2d: [100, 150, 350, 550],
      safe_text_box_2d: [100, 150, 420, 550],
      source_text: 'That was their own choice.',
      translated_text: 'นั่นคือทางเลือกที่พวกมันเลือกเอง',
      bubble_type: 'speech',
      bg_color: '#FFFFFF',
      text_color: '#111111',
    };
    const lower: DetectedBubble = {
      box_2d: [380, 200, 700, 750],
      safe_text_box_2d: [360, 200, 700, 750],
      source_text: 'There is no reason to release them.',
      translated_text: 'ไม่มีเหตุผลที่จะต้องปล่อยพวกมันไป',
      bubble_type: 'speech',
      bg_color: '#FFFFFF',
      text_color: '#111111',
    };

    const resolved = resolveSafeBoxCollisions([upper, lower]);
    const a = resolved[0].safe_text_box_2d!;
    const b = resolved[1].safe_text_box_2d!;

    // Upper bottom must now be strictly above lower top!
    expect(a[2]).toBeLessThan(b[0]);
  });
});
