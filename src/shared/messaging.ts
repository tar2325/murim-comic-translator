import { DetectedBubble } from './types';

export type BackgroundRequest =
  | {
      type: 'TRANSLATE_IMAGE_URL';
      imageUrl: string;
      priority: 0 | 1;
      /** Optional data URL fallback if the content script already extracted a same-origin/canvas image */
      inlineDataUrl?: string;
    }
  | {
      type: 'CAPTURE_AND_TRANSLATE_VIEWPORT';
    }
  | {
      type: 'TEST_API_KEY';
      provider: 'gemini' | 'anthropic';
      apiKey: string;
      model: string;
    }
  | {
      type: 'CLEAR_SESSION_CACHE';
    };

export type BackgroundResponse =
  | {
      ok: true;
      bubbles?: DetectedBubble[];
      cached?: boolean;
      message?: string;
    }
  | {
      ok: false;
      error: string;
    };

export type ContentCommandMessage =
  | { type: 'CMD_TOGGLE_CONTINUOUS_TRANSLATE' }
  | { type: 'CMD_TRANSLATE_VIEWPORT_ONCE' }
  | { type: 'CMD_TOGGLE_OVERLAYS' }
  | { type: 'CMD_CLEAR_OVERLAYS' };

export function sendToBackground(message: BackgroundRequest): Promise<BackgroundResponse> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response: BackgroundResponse | undefined) => {
      if (chrome.runtime.lastError) {
        resolve({
          ok: false,
          error: chrome.runtime.lastError.message ?? 'ไม่สามารถติดต่อ Background Service Worker ได้',
        });
        return;
      }
      resolve(response ?? { ok: false, error: 'ไม่ได้รับการตอบกลับจากระบบแปล' });
    });
  });
}
