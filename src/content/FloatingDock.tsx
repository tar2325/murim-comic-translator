import React from 'react';
import { GenreMode } from '../shared/types';

interface FloatingDockProps {
  isContinuousActive: boolean;
  isBusy: boolean;
  translatedCount: number;
  totalTrackedCount: number;
  overlaysVisible: boolean;
  genre: GenreMode;
  toast: { text: string; isError?: boolean } | null;
  onToggleContinuous: () => void;
  onTranslateViewportOnce: () => void;
  onToggleOverlays: () => void;
  onClearAll: () => void;
  onChangeGenre: (genre: GenreMode) => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  isContinuousActive,
  isBusy,
  translatedCount,
  totalTrackedCount,
  overlaysVisible,
  genre,
  toast,
  onToggleContinuous,
  onTranslateViewportOnce,
  onToggleOverlays,
  onClearAll,
  onChangeGenre,
}) => {
  return (
    <div className="mct-dock-wrap">
      {toast && (
        <div className={`mct-toast ${toast.isError ? 'mct-toast-error' : ''}`}>
          {toast.text}
        </div>
      )}

      <div className="mct-dock" role="toolbar" aria-label="Murim Comic Translator Controls">
        <button
          type="button"
          className={`mct-btn ${isContinuousActive ? 'mct-btn-active' : 'mct-btn-primary'}`}
          onClick={onToggleContinuous}
          title="กดครั้งเดียวแปลภาพตรงหน้าและแปลล่วงหน้าขณะเลื่อนอ่านทั้งตอน (Alt+T)"
        >
          {isContinuousActive ? (
            <>
              <span className="mct-pulse-dot" />
              <span>กำลังแปลต่อเนื่อง</span>
            </>
          ) : (
            <span>⚡ แปลและเลื่อนอ่านเลย</span>
          )}
        </button>

        {totalTrackedCount > 0 && (
          <span className="mct-status-badge">
            {isBusy ? '⏳ ' : '✓ '}
            {translatedCount}/{totalTrackedCount} ภาพ
          </span>
        )}

        <select
          className="mct-select"
          value={genre}
          aria-label="เลือกโหมดสำนวนแปล"
          onChange={(e) => onChangeGenre(e.target.value as GenreMode)}
        >
          <option value="murim">⚔️ มูริม</option>
          <option value="action_system">🔥 ระบบต่อสู้</option>
          <option value="general">📖 ทั่วไป</option>
        </select>

        <button
          type="button"
          className="mct-btn mct-btn-icon"
          onClick={onTranslateViewportOnce}
          title="แคปแปลเฉพาะหน้าจอที่เห็นตอนนี้ (สำรองสำหรับเว็บ Canvas)"
        >
          📷
        </button>

        <button
          type="button"
          className="mct-btn mct-btn-icon"
          onClick={onToggleOverlays}
          title="สลับดูภาษาไทย / อังกฤษต้นฉบับ (Alt+Shift+T หรือกด Alt ค้าง)"
        >
          {overlaysVisible ? 'ไทย' : 'EN'}
        </button>

        <button
          type="button"
          className="mct-btn mct-btn-icon"
          onClick={onClearAll}
          title="ล้างคำแปลทั้งหมดบนหน้านี้"
        >
          🗑️
        </button>
      </div>
    </div>
  );
};
