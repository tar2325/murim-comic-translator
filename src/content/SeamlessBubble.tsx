import React, { useMemo } from 'react';
import { DetectedBubble } from '../shared/types';
import { typesetThaiForBox } from './thaiTypesetter';

interface SeamlessBubbleProps {
  bubble: DetectedBubble;
  panelWidth: number;
  panelHeight: number;
  fontFamily: 'Kanit' | 'Sarabun' | 'Prompt';
  fontScale: number;
  hidden: boolean;
  onDismiss: () => void;
}

export const SeamlessBubble: React.FC<SeamlessBubbleProps> = ({
  bubble,
  panelWidth,
  panelHeight,
  fontFamily,
  fontScale,
  hidden,
  onDismiss,
}) => {
  // Stage 2 text box uses the centered, collision-free interior box computed by Stage 1 cleaner
  const textBox = bubble.safe_text_box_2d ?? bubble.box_2d;
  const [ymin, xmin, ymax, xmax] = textBox;

  const hasCleanPatch = Boolean(bubble.clean_patch_url && bubble.patch_box_2d);
  const isSfx = bubble.bubble_type === 'sfx';

  // If Stage 1 cleaned patch exists, keep text box strictly inside the bubble interior without extra outward padding.
  // Only expand slightly when falling back to CSS masking without a clean patch.
  const padY = hasCleanPatch ? 0 : 4;
  const padX = hasCleanPatch ? 0 : 5;
  const topPct = Math.max(0, (ymin - padY) / 10);
  const leftPct = Math.max(0, (xmin - padX) / 10);
  const bottomPct = Math.min(100, (ymax + padY) / 10);
  const rightPct = Math.min(100, (xmax + padX) / 10);

  const widthPct = Math.max(2, rightPct - leftPct);
  const heightPct = Math.max(1.5, bottomPct - topPct);

  const boxWidthPx = (widthPct / 100) * panelWidth;
  const boxHeightPx = (heightPct / 100) * panelHeight;

  const { fontSizePx, lines } = useMemo(
    () => typesetThaiForBox(bubble.translated_text, boxWidthPx, boxHeightPx, fontScale),
    [bubble.translated_text, boxWidthPx, boxHeightPx, fontScale]
  );

  // Stage 1 clean patch geometry
  const patchStyle: React.CSSProperties | null =
    hasCleanPatch && bubble.patch_box_2d
      ? {
          top: `${bubble.patch_box_2d[0] / 10}%`,
          left: `${bubble.patch_box_2d[1] / 10}%`,
          width: `${Math.max(1, (bubble.patch_box_2d[3] - bubble.patch_box_2d[1]) / 10)}%`,
          height: `${Math.max(1, (bubble.patch_box_2d[2] - bubble.patch_box_2d[0]) / 10)}%`,
        }
      : null;

  // Fallback CSS mask ONLY when no Stage 1 pixel patch is available
  const fallbackBgStyle: React.CSSProperties =
    hasCleanPatch || isSfx
      ? {}
      : {
          backgroundColor: bubble.bg_color || '#ffffff',
          boxShadow: `0 0 4px 3px ${bubble.bg_color || '#ffffff'}`,
        };

  return (
    <>
      {/* Stage 1: Pixel-cleaned bubble background (erases English text, transparent outside bubble wall) */}
      {hasCleanPatch && patchStyle && (
        <img
          src={bubble.clean_patch_url}
          alt=""
          aria-hidden="true"
          className={`mct-clean-patch ${hidden ? 'mct-bubble-hidden' : ''}`}
          style={patchStyle}
        />
      )}

      {/* Stage 2: Transparent Thai typography centered cleanly on top of the cleaned bubble */}
      <div
        className={`mct-bubble mct-bubble-${bubble.bubble_type} ${
          hasCleanPatch ? 'mct-bubble-transparent' : ''
        } ${hidden ? 'mct-bubble-hidden' : ''}`}
        style={{
          top: `${topPct}%`,
          left: `${leftPct}%`,
          width: `${widthPct}%`,
          height: `${heightPct}%`,
          color: bubble.text_color || '#111111',
          fontFamily: `'${fontFamily}', 'Sarabun', 'Leelawadee UI', sans-serif`,
          fontSize: `${fontSizePx}px`,
          fontWeight: bubble.bubble_type === 'shout' || isSfx ? 700 : 500,
          ...fallbackBgStyle,
        }}
        title={bubble.source_text ? `ต้นฉบับ: ${bubble.source_text}` : undefined}
      >
        {lines.map((line, idx) => (
          <span key={idx} className="mct-bubble-line">
            {line}
          </span>
        ))}
        <button
          type="button"
          className="mct-bubble-close"
          aria-label="ซ่อนกล่องคำแปลนี้"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
        >
          ×
        </button>
      </div>
    </>
  );
};
