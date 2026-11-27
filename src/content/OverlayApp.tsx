import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ContentCommandMessage, sendToBackground } from '../shared/messaging';
import { DEFAULT_SETTINGS, getSettings, saveSettings, subscribeSettings } from '../shared/storage';
import { DetectedBubble, ExtensionSettings, GenreMode } from '../shared/types';
import { FloatingDock } from './FloatingDock';
import {
  measurePanelRect,
  scanComicImagesInDocument,
  TrackedPanelRect,
  tryExtractInlineDataUrl,
} from './panelScanner';
import { SeamlessBubble } from './SeamlessBubble';

interface PanelState {
  rect: TrackedPanelRect;
  status: 'idle' | 'translating' | 'done' | 'error';
  bubbles: DetectedBubble[];
  dismissedIndexes: Set<number>;
}

interface ViewportCaptureLayer {
  id: string;
  docLeft: number;
  docTop: number;
  width: number;
  height: number;
  bubbles: DetectedBubble[];
  dismissedIndexes: Set<number>;
}

export const OverlayApp: React.FC = () => {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [isContinuousActive, setIsContinuousActive] = useState(false);
  const [overlaysVisible, setOverlaysVisible] = useState(true);
  const [isPeekingOriginal, setIsPeekingOriginal] = useState(false);
  const [hideDockTemporarily, setHideDockTemporarily] = useState(false);
  const [panels, setPanels] = useState<Record<string, PanelState>>({});
  const [viewportLayers, setViewportLayers] = useState<ViewportCaptureLayer[]>([]);
  const [viewportBusy, setViewportBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const continuousRef = useRef(false);
  const panelsRef = useRef<Record<string, PanelState>>({});
  const requestedPanelsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const fallbackScrollTimerRef = useRef<number | null>(null);
  const lastFallbackScrollYRef = useRef<number>(-9999);

  panelsRef.current = panels;
  continuousRef.current = isContinuousActive;

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), isError ? 5000 : 2800);
  }, []);

  // Load initial settings & subscribe to live updates from Popup/Options
  useEffect(() => {
    getSettings().then(setSettings);
    return subscribeSettings(setSettings);
  }, []);

  // Hold Alt key to peek at original English comic text underneath
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && !e.ctrlKey && !e.metaKey) {
        setIsPeekingOriginal(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        setIsPeekingOriginal(false);
      }
    };
    const onBlur = () => setIsPeekingOriginal(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Sync panel rects on window resize / layout shifts
  const syncAllPanelRects = useCallback(() => {
    setPanels((prev) => {
      let changed = false;
      const next: Record<string, PanelState> = { ...prev };
      for (const [id, entry] of Object.entries(prev)) {
        if (!entry.rect.imgElement.isConnected) continue;
        const fresh = measurePanelRect(entry.rect.imgElement);
        if (
          Math.abs(fresh.docTop - entry.rect.docTop) > 1 ||
          Math.abs(fresh.docLeft - entry.rect.docLeft) > 1 ||
          Math.abs(fresh.width - entry.rect.width) > 1 ||
          Math.abs(fresh.height - entry.rect.height) > 1
        ) {
          next[id] = { ...entry, rect: fresh };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  useEffect(() => {
    const onResize = () => syncAllPanelRects();
    window.addEventListener('resize', onResize, { passive: true });
    const interval = window.setInterval(syncAllPanelRects, 1200);
    return () => {
      window.removeEventListener('resize', onResize);
      window.clearInterval(interval);
    };
  }, [syncAllPanelRects]);

  const translateSinglePanel = useCallback(
    async (img: HTMLImageElement, priority: 0 | 1) => {
      const rect = measurePanelRect(img);
      if (requestedPanelsRef.current.has(rect.panelId)) return;
      requestedPanelsRef.current.add(rect.panelId);

      setPanels((prev) => ({
        ...prev,
        [rect.panelId]: {
          rect,
          status: 'translating',
          bubbles: prev[rect.panelId]?.bubbles ?? [],
          dismissedIndexes: prev[rect.panelId]?.dismissedIndexes ?? new Set(),
        },
      }));

      const inlineDataUrl = tryExtractInlineDataUrl(img);
      const response = await sendToBackground({
        type: 'TRANSLATE_IMAGE_URL',
        imageUrl: rect.imageUrl,
        priority,
        inlineDataUrl,
      });

      if (!response.ok) {
        requestedPanelsRef.current.delete(rect.panelId);
        setPanels((prev) => {
          const cur = prev[rect.panelId];
          if (!cur) return prev;
          return {
            ...prev,
            [rect.panelId]: { ...cur, status: 'error' },
          };
        });
        showToast(response.error, true);
        if (response.error.includes('API Key')) {
          setIsContinuousActive(false);
        }
        return;
      }

      const freshRect = measurePanelRect(img);
      setPanels((prev) => ({
        ...prev,
        [freshRect.panelId]: {
          rect: freshRect,
          status: 'done',
          bubbles: response.bubbles ?? [],
          dismissedIndexes: new Set(),
        },
      }));
    },
    [showToast]
  );

  // Fallback viewport capture (runs full 2-stage pixel clean + Thai typeset on viewport screenshot)
  const translateCurrentViewport = useCallback(async () => {
    if (viewportBusy) return;
    setViewportBusy(true);
    setHideDockTemporarily(true);

    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const response = await sendToBackground({ type: 'CAPTURE_AND_TRANSLATE_VIEWPORT' });

    setHideDockTemporarily(false);
    setViewportBusy(false);

    if (!response.ok) {
      showToast(response.error, true);
      return;
    }

    const incoming = response.bubbles ?? [];
    if (incoming.length === 0) {
      showToast('ไม่พบข้อความภาษาอังกฤษในหน้าจอนี้');
      return;
    }

    const layer: ViewportCaptureLayer = {
      id: `vp-layer-${Date.now()}`,
      docLeft: scrollX,
      docTop: scrollY,
      width: viewportWidth,
      height: viewportHeight,
      bubbles: incoming,
      dismissedIndexes: new Set(),
    };

    // Replace any previous viewport capture covering the same scroll band to prevent double layers
    setViewportLayers((prev) => [
      ...prev.filter((old) => Math.abs(old.docTop - scrollY) > viewportHeight * 0.6),
      layer,
    ]);
    setOverlaysVisible(true);
    showToast(`คลีนพื้นหลังและแปลสำเร็จ ${incoming.length} บอลลูน`);
  }, [showToast, viewportBusy]);

  // Continuous Scroll Pipeline
  useEffect(() => {
    if (!isContinuousActive) return;

    const observedImgs = new WeakSet<HTMLImageElement>();

    const visibleObserver = new IntersectionObserver(
      (entries) => {
        if (!continuousRef.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target instanceof HTMLImageElement) {
            translateSinglePanel(entry.target, 0);
          }
        }
      },
      { rootMargin: '0px' }
    );

    const lookaheadObserver = new IntersectionObserver(
      (entries) => {
        if (!continuousRef.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target instanceof HTMLImageElement) {
            translateSinglePanel(entry.target, 1);
          }
        }
      },
      { rootMargin: `${settings.lookaheadPx}px 0px ${settings.lookaheadPx}px 0px` }
    );

    const registerImages = () => {
      const comicImgs = scanComicImagesInDocument();
      for (const img of comicImgs) {
        if (observedImgs.has(img)) continue;
        observedImgs.add(img);
        const rect = measurePanelRect(img);
        setPanels((prev) => {
          if (prev[rect.panelId]) return prev;
          return {
            ...prev,
            [rect.panelId]: {
              rect,
              status: 'idle',
              bubbles: [],
              dismissedIndexes: new Set(),
            },
          };
        });
        visibleObserver.observe(img);
        lookaheadObserver.observe(img);
      }
      return comicImgs.length;
    };

    const initialCount = registerImages();

    const mutationObserver = new MutationObserver(() => {
      registerImages();
      syncAllPanelRects();
    });
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'data-src'],
    });

    const onScrollFallback = () => {
      if (!continuousRef.current) return;
      if (scanComicImagesInDocument().length > 0) return;
      if (Math.abs(window.scrollY - lastFallbackScrollYRef.current) < window.innerHeight * 0.5) {
        return;
      }
      if (fallbackScrollTimerRef.current) window.clearTimeout(fallbackScrollTimerRef.current);
      fallbackScrollTimerRef.current = window.setTimeout(() => {
        lastFallbackScrollYRef.current = window.scrollY;
        translateCurrentViewport();
      }, 450);
    };

    if (initialCount === 0) {
      showToast('ไม่พบแท็กรูปภาพการ์ตูน — เปิดโหมดแคปหน้าจออัตโนมัติขณะเลื่อนให้แล้ว');
      lastFallbackScrollYRef.current = window.scrollY;
      translateCurrentViewport();
      window.addEventListener('scroll', onScrollFallback, { passive: true });
    } else {
      showToast(`เริ่มแปลและคลีนบอลลูนแล้ว (${initialCount} ภาพ) เลื่อนอ่านลงไปได้เลย!`);
    }

    return () => {
      visibleObserver.disconnect();
      lookaheadObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('scroll', onScrollFallback);
      if (fallbackScrollTimerRef.current) window.clearTimeout(fallbackScrollTimerRef.current);
    };
  }, [
    isContinuousActive,
    settings.lookaheadPx,
    showToast,
    syncAllPanelRects,
    translateCurrentViewport,
    translateSinglePanel,
  ]);

  const handleToggleContinuous = useCallback(() => {
    setOverlaysVisible(true);
    setIsContinuousActive((prev) => {
      const next = !prev;
      if (!next) {
        showToast('หยุดแปลอัตโนมัติชั่วคราว (คำแปลที่แปลแล้วจะยังคงแสดงอยู่)');
      }
      return next;
    });
  }, [showToast]);

  const handleClearAll = useCallback(() => {
    setIsContinuousActive(false);
    requestedPanelsRef.current.clear();
    setPanels({});
    setViewportLayers([]);
    showToast('ล้างคำแปลทั้งหมดบนหน้านี้แล้ว');
  }, [showToast]);

  const handleChangeGenre = useCallback(
    async (genre: GenreMode) => {
      await saveSettings({ genre });
      requestedPanelsRef.current.clear();
      setPanels({});
      setViewportLayers([]);
      showToast(
        genre === 'murim'
          ? 'เปลี่ยนเป็นโหมดแนวมูริม/กำลังภายในแล้ว'
          : genre === 'action_system'
            ? 'เปลี่ยนเป็นโหมดแนวระบบ/ต่อสู้แล้ว'
            : 'เปลี่ยนเป็นโหมดการ์ตูนทั่วไปแล้ว'
      );
    },
    [showToast]
  );

  useEffect(() => {
    const listener = (message: ContentCommandMessage) => {
      if (!message || typeof message !== 'object') return;
      if (message.type === 'CMD_TOGGLE_CONTINUOUS_TRANSLATE') {
        handleToggleContinuous();
      } else if (message.type === 'CMD_TRANSLATE_VIEWPORT_ONCE') {
        translateCurrentViewport();
      } else if (message.type === 'CMD_TOGGLE_OVERLAYS') {
        setOverlaysVisible((v) => !v);
      } else if (message.type === 'CMD_CLEAR_OVERLAYS') {
        handleClearAll();
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [handleClearAll, handleToggleContinuous, translateCurrentViewport]);

  const panelList = Object.values(panels);
  const translatedCount = panelList.filter((p) => p.status === 'done').length;
  const isBusy = viewportBusy || panelList.some((p) => p.status === 'translating');

  return (
    <div className={`mct-root ${isPeekingOriginal ? 'mct-peek-mode' : ''}`}>
      {/* Image-Locked 1:1 Two-Stage Overlays (Clean Background Patch + Transparent Thai Text) */}
      {!hideDockTemporarily &&
        panelList.map((panel) => (
          <div
            key={panel.rect.panelId}
            className="mct-panel-layer"
            style={{
              top: `${panel.rect.docTop}px`,
              left: `${panel.rect.docLeft}px`,
              width: `${panel.rect.width}px`,
              height: `${panel.rect.height}px`,
            }}
          >
            {panel.status === 'translating' && (
              <div className="mct-panel-loading-pill">
                <span className="mct-spinner" />
                <span>กำลังคลีนและแปล...</span>
              </div>
            )}

            {panel.bubbles.map((bubble, idx) => {
              if (panel.dismissedIndexes.has(idx)) return null;
              return (
                <SeamlessBubble
                  key={`${panel.rect.panelId}-b-${idx}`}
                  bubble={bubble}
                  panelWidth={panel.rect.width}
                  panelHeight={panel.rect.height}
                  fontFamily={settings.fontFamily}
                  fontScale={settings.fontScale}
                  hidden={!overlaysVisible}
                  onDismiss={() => {
                    setPanels((prev) => {
                      const target = prev[panel.rect.panelId];
                      if (!target) return prev;
                      const nextDismissed = new Set(target.dismissedIndexes);
                      nextDismissed.add(idx);
                      return {
                        ...prev,
                        [panel.rect.panelId]: { ...target, dismissedIndexes: nextDismissed },
                      };
                    });
                  }}
                />
              );
            })}
          </div>
        ))}

      {/* Viewport Capture Fallback Layers (full 2-stage pixel clean + Thai typeset) */}
      {!hideDockTemporarily &&
        viewportLayers.map((layer) => (
          <div
            key={layer.id}
            className="mct-panel-layer"
            style={{
              top: `${layer.docTop}px`,
              left: `${layer.docLeft}px`,
              width: `${layer.width}px`,
              height: `${layer.height}px`,
            }}
          >
            {layer.bubbles.map((bubble, idx) => {
              if (layer.dismissedIndexes.has(idx)) return null;
              return (
                <SeamlessBubble
                  key={`${layer.id}-b-${idx}`}
                  bubble={bubble}
                  panelWidth={layer.width}
                  panelHeight={layer.height}
                  fontFamily={settings.fontFamily}
                  fontScale={settings.fontScale}
                  hidden={!overlaysVisible}
                  onDismiss={() => {
                    setViewportLayers((prev) =>
                      prev.map((entry) => {
                        if (entry.id !== layer.id) return entry;
                        const nextDismissed = new Set(entry.dismissedIndexes);
                        nextDismissed.add(idx);
                        return { ...entry, dismissedIndexes: nextDismissed };
                      })
                    );
                  }}
                />
              );
            })}
          </div>
        ))}

      {/* Floating Control Dock */}
      {settings.showFloatingBar && !hideDockTemporarily && (
        <FloatingDock
          isContinuousActive={isContinuousActive}
          isBusy={isBusy}
          translatedCount={translatedCount}
          totalTrackedCount={panelList.length}
          overlaysVisible={overlaysVisible}
          genre={settings.genre}
          toast={toast}
          onToggleContinuous={handleToggleContinuous}
          onTranslateViewportOnce={translateCurrentViewport}
          onToggleOverlays={() => setOverlaysVisible((v) => !v)}
          onClearAll={handleClearAll}
          onChangeGenre={handleChangeGenre}
        />
      )}
    </div>
  );
};
