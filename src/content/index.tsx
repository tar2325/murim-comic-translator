import React from 'react';
import { createRoot } from 'react-dom/client';
import { OverlayApp } from './OverlayApp';
import { OVERLAY_SHADOW_CSS } from './overlayStyles';

const HOST_ID = 'murim-comic-translator-shadow-host';

function mountOverlay(): void {
  if (document.getElementById(HOST_ID)) return;
  if (!document.body) return;

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.position = 'absolute';
  host.style.top = '0';
  host.style.left = '0';
  host.style.width = '100%';
  host.style.height = '0';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '2147483640';

  document.body.appendChild(host);

  const shadowRoot = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = OVERLAY_SHADOW_CSS;
  shadowRoot.appendChild(styleEl);

  const mountNode = document.createElement('div');
  shadowRoot.appendChild(mountNode);

  createRoot(mountNode).render(
    <React.StrictMode>
      <OverlayApp />
    </React.StrictMode>
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountOverlay, { once: true });
} else {
  mountOverlay();
}
