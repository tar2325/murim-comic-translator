export const OVERLAY_SHADOW_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Kanit:wght@400;500;600;700&family=Prompt:wght@400;500;600;700&family=Sarabun:wght@400;600;700&display=swap');

:host {
  all: initial;
}

* {
  box-sizing: border-box;
}

.mct-root {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 0;
  overflow: visible;
  pointer-events: none;
  z-index: 2147483640;
}

.mct-panel-layer {
  position: absolute;
  pointer-events: none;
  overflow: hidden;
}

.mct-panel-loading-pill {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 9999px;
  background: rgba(15, 23, 42, 0.84);
  color: #f8fafc;
  font-family: 'Kanit', 'Sarabun', sans-serif;
  font-size: 12px;
  font-weight: 500;
  backdrop-filter: blur(6px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28);
  pointer-events: none;
}

.mct-spinner {
  width: 12px;
  height: 12px;
  border: 2px solid rgba(255, 255, 255, 0.25);
  border-top-color: #38bdf8;
  border-radius: 50%;
  animation: mct-spin 0.8s linear infinite;
}

@keyframes mct-spin {
  to {
    transform: rotate(360deg);
  }
}

/* Stage 1: Pixel-cleaned background patch (transparent outside bubble outline) */
.mct-clean-patch {
  position: absolute;
  z-index: 1;
  display: block;
  pointer-events: none;
  user-select: none;
  image-rendering: auto;
  transition: opacity 0.16s ease;
}

/* Stage 2: Thai typography placed cleanly on top of the cleaned bubble interior */
.mct-bubble {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 2px 4px;
  border-radius: 10px;
  pointer-events: auto;
  cursor: default;
  user-select: text;
  transition: opacity 0.16s ease;
  line-height: 1.32;
  word-break: keep-all;
}

.mct-bubble-transparent {
  background: transparent !important;
  box-shadow: none !important;
}

.mct-bubble.mct-bubble-speech,
.mct-bubble.mct-bubble-thought {
  border-radius: 14px;
}

.mct-bubble.mct-bubble-narration {
  border-radius: 4px;
}

.mct-bubble.mct-bubble-system_window {
  border-radius: 6px;
}

.mct-bubble.mct-bubble-shout {
  font-weight: 700;
  letter-spacing: 0.01em;
}

.mct-bubble.mct-bubble-sfx {
  background: transparent !important;
  box-shadow: none !important;
  font-weight: 700;
  -webkit-text-stroke: 3px rgba(255, 255, 255, 0.92);
  paint-order: stroke fill;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
}

.mct-bubble-line {
  display: block;
  width: 100%;
}

.mct-bubble-hidden,
.mct-peek-mode .mct-bubble,
.mct-peek-mode .mct-clean-patch {
  opacity: 0 !important;
  pointer-events: none;
}

.mct-bubble:hover .mct-bubble-close {
  opacity: 1;
}

.mct-bubble-close {
  position: absolute;
  top: -7px;
  right: -7px;
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.85);
  color: #fff;
  font-size: 11px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s ease;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
}

/* Floating control dock */
.mct-dock-wrap {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 2147483647;
  pointer-events: auto;
  font-family: 'Kanit', 'Sarabun', -apple-system, BlinkMacSystemFont, sans-serif;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.mct-toast {
  max-width: 320px;
  padding: 9px 13px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.95);
  color: #f8fafc;
  font-size: 12.5px;
  line-height: 1.4;
  border: 1px solid rgba(148, 163, 184, 0.25);
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35);
}

.mct-toast-error {
  border-color: rgba(248, 113, 113, 0.65);
  color: #fecaca;
}

.mct-dock {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 9px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.92);
  color: #f8fafc;
  border: 1px solid rgba(148, 163, 184, 0.22);
  backdrop-filter: blur(12px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.42);
}

.mct-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: none;
  border-radius: 10px;
  padding: 7px 11px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.1s ease;
  color: #e2e8f0;
  background: rgba(51, 65, 85, 0.65);
}

.mct-btn:hover {
  background: rgba(71, 85, 105, 0.9);
}

.mct-btn:active {
  transform: scale(0.97);
}

.mct-btn-primary {
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  color: #ffffff;
  font-weight: 600;
}

.mct-btn-primary:hover {
  background: linear-gradient(135deg, #38bdf8, #3b82f6);
}

.mct-btn-active {
  background: linear-gradient(135deg, #059669, #10b981);
  color: #ffffff;
  font-weight: 600;
}

.mct-btn-active:hover {
  background: linear-gradient(135deg, #10b981, #34d399);
}

.mct-btn-icon {
  padding: 7px 8px;
}

.mct-pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #bbf7d0;
  box-shadow: 0 0 0 0 rgba(187, 247, 208, 0.75);
  animation: mct-pulse 1.5s infinite;
}

@keyframes mct-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(187, 247, 208, 0.75);
  }
  70% {
    box-shadow: 0 0 0 7px rgba(187, 247, 208, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(187, 247, 208, 0);
  }
}

.mct-select {
  background: rgba(30, 41, 59, 0.9);
  color: #f1f5f9;
  border: 1px solid rgba(148, 163, 184, 0.25);
  border-radius: 9px;
  padding: 6px 8px;
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  outline: none;
}

.mct-status-badge {
  font-size: 11.5px;
  color: #94a3b8;
  padding: 0 4px;
  white-space: nowrap;
}
`;
