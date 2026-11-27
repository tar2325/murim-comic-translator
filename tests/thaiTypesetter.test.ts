import { describe, expect, it } from 'vitest';
import {
  segmentThaiWords,
  typesetThaiForBox,
  visualCharLength,
  wrapThaiLines,
} from '../src/content/thaiTypesetter';

describe('thaiTypesetter', () => {
  it('segments Thai murim sentence into meaningful words without breaking characters', () => {
    const words = segmentThaiWords('เจ้าบังอาจขวางทางพรรคมารสวรรค์รึ');
    expect(words.length).toBeGreaterThan(3);
    expect(words.join('')).toBe('เจ้าบังอาจขวางทางพรรคมารสวรรค์รึ');
  });

  it('ignores Thai combining tone/vowel marks when measuring visual width', () => {
    expect(visualCharLength('ปราณกระบี่')).toBeLessThan('ปราณกระบี่'.length);
  });

  it('wraps long Thai text into multiple balanced lines for narrow vertical speech bubbles', () => {
    const lines = wrapThaiLines('ศิษย์น้อง! รีบโคจรลมปราณเข้าสู่ตันเถียนเดี๋ยวนี้!', 12);
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines.join('')).toContain('ตันเถียน');
  });

  it('computes a readable font size within bounds for small and large boxes', () => {
    const small = typesetThaiForBox('เจ้าบังอาจนัก! รนหาที่ตายรึไง!', 110, 80, 1.0);
    const large = typesetThaiForBox('รนหาที่ตาย!', 280, 140, 1.0);

    expect(small.fontSizePx).toBeGreaterThanOrEqual(10);
    expect(large.fontSizePx).toBeGreaterThan(small.fontSizePx);
    expect(large.fontSizePx).toBeLessThanOrEqual(30);
  });
});
