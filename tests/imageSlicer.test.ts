import { describe, expect, it } from 'vitest';
import {
  computeContainment,
  computeIoU,
  deduplicateBubbles,
  findBestGutterCutY,
  mapSliceBubbleToFullImage,
  planImageSlices,
} from '../src/background/imageSlicer';
import { DetectedBubble } from '../src/shared/types';

describe('imageSlicer', () => {
  it('keeps normal height images as a single slice', () => {
    const slices = planImageSlices(1400);
    expect(slices).toHaveLength(1);
    expect(slices[0]).toEqual({
      sliceIndex: 0,
      yStart: 0,
      sliceHeight: 1400,
      totalHeight: 1400,
    });
  });

  it('splits tall 5000px webtoon strips into overlapping slices covering the full height', () => {
    const slices = planImageSlices(5000, 2000, 1600, 120);
    expect(slices.length).toBeGreaterThanOrEqual(4);
    expect(slices[0].yStart).toBe(0);
    const last = slices[slices.length - 1];
    expect(last.yStart + last.sliceHeight).toBe(5000);
  });

  it('picks a clean solid panel gutter row instead of slicing through noisy text rows', () => {
    const w = 120;
    const h = 400;
    const rgba = new Uint8ClampedArray(w * h * 4);

    // Fill image with high-contrast text-like stripes everywhere EXCEPT a clean white gutter at y=220..240
    for (let y = 0; y < h; y += 1) {
      const isGutter = y >= 220 && y <= 240;
      for (let x = 0; x < w; x += 1) {
        const idx = (y * w + x) * 4;
        const val = isGutter ? 255 : x % 4 < 2 ? 20 : 250;
        rgba[idx] = val;
        rgba[idx + 1] = val;
        rgba[idx + 2] = val;
        rgba[idx + 3] = 255;
      }
    }

    const cutY = findBestGutterCutY(rgba, w, h, 200, 60);
    expect(cutY).toBeGreaterThanOrEqual(220);
    expect(cutY).toBeLessThanOrEqual(240);
  });

  it('maps slice-local 0..1000 coordinates accurately back to full-image 0..1000', () => {
    const slice = { sliceIndex: 1, yStart: 2000, sliceHeight: 2000, totalHeight: 4000 };
    const bubble: DetectedBubble = {
      box_2d: [500, 100, 750, 400],
      source_text: 'Courting death!',
      translated_text: 'รนหาที่ตาย!',
      bubble_type: 'shout',
      bg_color: '#111111',
      text_color: '#FFFFFF',
    };

    const mapped = mapSliceBubbleToFullImage(bubble, slice);
    expect(mapped.box_2d).toEqual([750, 100, 875, 400]);
  });

  it('deduplicates nested / half-split bubbles via containment ratio even when IoU is low', () => {
    const fullBubble: DetectedBubble = {
      box_2d: [200, 200, 450, 700],
      source_text: 'Anyway I should have killed them all from the start.',
      translated_text: 'อย่างไรเสีย ตั้งแต่แรกข้าก็ควรสังหารพวกมันให้หมดเสียก็สิ้นเรื่อง',
      bubble_type: 'speech',
      bg_color: '#FFFFFF',
      text_color: '#111111',
    };
    const subBubble: DetectedBubble = {
      box_2d: [330, 220, 440, 680],
      source_text: 'killed them all from the start',
      translated_text: 'สังหารพวกมันให้หมดตั้งแต่แรก',
      bubble_type: 'speech',
      bg_color: '#FFFFFF',
      text_color: '#111111',
    };

    // IoU is relatively modest (~0.4), containment is ~1.0
    expect(computeIoU(fullBubble.box_2d, subBubble.box_2d)).toBeLessThan(0.5);
    expect(computeContainment(fullBubble.box_2d, subBubble.box_2d)).toBeGreaterThan(0.95);

    const deduped = deduplicateBubbles([fullBubble, subBubble]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].translated_text).toBe(fullBubble.translated_text);
  });
});
