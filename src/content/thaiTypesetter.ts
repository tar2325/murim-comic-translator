/**
 * Thai-aware word segmentation and comic bubble font sizing engine.
 * Uses native Intl.Segmenter('th', { granularity: 'word' }) so Thai words
 * never split awkwardly mid-syllable inside narrow vertical speech bubbles.
 */

export function segmentThaiWords(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('th', { granularity: 'word' });
    const tokens: string[] = [];
    for (const part of segmenter.segment(cleaned)) {
      if (part.segment) tokens.push(part.segment);
    }
    return tokens;
  }

  return cleaned.split(' ');
}

/**
 * Counts visual character width roughly (Thai combining marks above/below
 * such as ิ ี ึ ื ุ ู ่ ้ ๊ ๋ ์ do not add horizontal advance width).
 */
export function visualCharLength(text: string): number {
  const stripped = text.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '');
  return stripped.length;
}

/**
 * Wraps Thai text into balanced lines fitting within maxCharsPerLine.
 */
export function wrapThaiLines(text: string, maxCharsPerLine: number): string[] {
  const tokens = segmentThaiWords(text);
  if (tokens.length === 0) return [];
  const limit = Math.max(4, Math.floor(maxCharsPerLine));

  const lines: string[] = [];
  let current = '';

  for (const token of tokens) {
    if (!current) {
      current = token.trimStart();
      continue;
    }

    const candidate = current + token;
    if (visualCharLength(candidate) <= limit) {
      current = candidate;
    } else {
      lines.push(current.trim());
      current = token.trimStart();
    }
  }

  if (current.trim()) {
    lines.push(current.trim());
  }

  return lines;
}

export interface TypesetResult {
  fontSizePx: number;
  lines: string[];
}

/**
 * Computes optimal font size (in px) and balanced Thai wrapped lines
 * so the translated text fits comfortably inside the cleaned bubble interior
 * with generous line spacing for Thai stacked tone/vowel marks.
 */
export function typesetThaiForBox(
  text: string,
  boxWidthPx: number,
  boxHeightPx: number,
  fontScale = 1.0
): TypesetResult {
  const safeW = Math.max(40, boxWidthPx);
  const safeH = Math.max(26, boxHeightPx);
  const minFont = 10;
  const maxFont = Math.min(26, Math.max(12, Math.round(safeH * 0.42)));

  let bestSize = minFont;
  let bestLines = [text.trim()];

  let low = minFont;
  let high = maxFont;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    // Conservative Thai glyph width (~0.60 * fontSize) and line height (~1.36 * fontSize)
    // to prevent Thai stacked vowels/tones from touching adjacent lines or overflowing ovals.
    const charsPerLine = Math.max(3, Math.floor((safeW * 0.9) / (mid * 0.6)));
    const lines = wrapThaiLines(text, charsPerLine);
    const totalHeight = lines.length * mid * 1.36;
    const widestLine = Math.max(...lines.map((l) => visualCharLength(l)), 1);
    const estimatedWidth = widestLine * mid * 0.6;

    if (totalHeight <= safeH * 0.92 && estimatedWidth <= safeW * 0.96) {
      bestSize = mid;
      bestLines = lines;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  const scaled = Math.max(10, Math.min(28, Math.round(bestSize * fontScale)));
  const finalCharsPerLine = Math.max(3, Math.floor((safeW * 0.92) / (scaled * 0.6)));
  return {
    fontSizePx: scaled,
    lines: bestSize === scaled ? bestLines : wrapThaiLines(text, finalCharsPerLine),
  };
}
