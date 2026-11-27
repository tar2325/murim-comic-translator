import { BackgroundRequest, BackgroundResponse, ContentCommandMessage } from '../shared/messaging';
import { getSettings } from '../shared/storage';
import { DetectedBubble, ExtensionSettings } from '../shared/types';
import { cleanBubblesOnOffscreenCanvas } from './bubbleCleaner';
import { testClaudeApiKey, translateClaudeBase64Jpeg } from './claudeTranslator';
import { testGeminiApiKey, translateBase64Jpeg } from './geminiTranslator';
import {
  decodeDataUrlToOffscreenCanvas,
  deduplicateBubbles,
  fetchAndSliceImage,
  mapSliceBubbleToFullImage,
} from './imageSlicer';
import { PriorityTaskQueue } from './priorityQueue';

const translationQueue = new PriorityTaskQueue(2);
const sessionCache = new Map<string, DetectedBubble[]>();
const MAX_CACHE_ENTRIES = 80;

function makeCacheKey(
  provider: string,
  model: string,
  genre: string,
  translateSfx: boolean,
  imageUrl: string
): string {
  return `v3|${provider}|${model}|${genre}|${translateSfx ? '1' : '0'}|${imageUrl}`;
}

function setCache(key: string, bubbles: DetectedBubble[]): void {
  if (sessionCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = sessionCache.keys().next().value;
    if (firstKey) sessionCache.delete(firstKey);
  }
  sessionCache.set(key, bubbles);
}

function formatErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('401') || raw.includes('403') || raw.includes('authentication_error')) {
    return 'API Key ไม่ถูกต้องหรือไม่มีสิทธิ์เข้าถึง กรุณาตรวจสอบในหน้าตั้งค่า';
  }
  if (raw.includes('429') || raw.toLowerCase().includes('quota') || raw.toLowerCase().includes('rate_limit')) {
    return 'โควต้า API เต็มชั่วคราว (429 / Rate Limit) กรุณารอสักครู่แล้วลองใหม่';
  }
  return raw;
}

async function callLlmTranslate(base64Jpeg: string, settings: ExtensionSettings): Promise<DetectedBubble[]> {
  if (settings.provider === 'anthropic') {
    return translateClaudeBase64Jpeg(base64Jpeg, settings);
  }
  return translateBase64Jpeg(base64Jpeg, settings);
}

async function handleTranslateImageUrl(
  imageUrl: string,
  priority: 0 | 1,
  inlineDataUrl?: string
): Promise<BackgroundResponse> {
  const settings = await getSettings();
  const isClaude = settings.provider === 'anthropic';
  const activeKey = isClaude ? settings.claudeApiKey : settings.apiKey;
  const activeModel = isClaude ? settings.claudeModel : settings.model;

  if (!activeKey.trim()) {
    return {
      ok: false,
      error: isClaude
        ? 'ยังไม่ได้ตั้งค่า Anthropic Claude API Key กรุณาคลิกไอคอน Extension เพื่อกรอกคีย์'
        : 'ยังไม่ได้ตั้งค่า Google Gemini API Key กรุณาคลิกไอคอน Extension เพื่อกรอกคีย์',
    };
  }

  translationQueue.setMaxConcurrency(settings.maxConcurrency);

  const cacheKey = makeCacheKey(settings.provider, activeModel, settings.genre, settings.translateSfx, imageUrl);
  const cached = sessionCache.get(cacheKey);
  if (cached) {
    return { ok: true, bubbles: cached, cached: true };
  }

  try {
    const bubbles = await translationQueue.enqueue(priority, async () => {
      // Step 1: Decode image & slice along clean panel gutters
      const { fullCanvas, slices } = await fetchAndSliceImage(imageUrl, inlineDataUrl);
      const rawBubbles: DetectedBubble[] = [];

      // Step 2: Vision detection + Murim/Action translation (Gemini or Claude)
      for (const slice of slices) {
        const sliceBubbles = await callLlmTranslate(slice.base64Jpeg, settings);
        for (const b of sliceBubbles) {
          rawBubbles.push(mapSliceBubbleToFullImage(b, slice.plan));
        }
      }

      // Step 3: Deduplicate nested/overlapping boxes across slices
      const uniqueBubbles = deduplicateBubbles(rawBubbles, 0.25, 0.4);

      // Step 4 (Stage 1): Clean English ink pixels inside every bubble & compute centered safe boxes
      return cleanBubblesOnOffscreenCanvas(fullCanvas, uniqueBubbles);
    });

    setCache(cacheKey, bubbles);
    return { ok: true, bubbles, cached: false };
  } catch (err) {
    return { ok: false, error: formatErrorMessage(err) };
  }
}

async function handleCaptureAndTranslateViewport(
  windowId?: number
): Promise<BackgroundResponse> {
  const settings = await getSettings();
  const isClaude = settings.provider === 'anthropic';
  const activeKey = isClaude ? settings.claudeApiKey : settings.apiKey;

  if (!activeKey.trim()) {
    return {
      ok: false,
      error: isClaude
        ? 'ยังไม่ได้ตั้งค่า Anthropic Claude API Key กรุณาคลิกไอคอน Extension เพื่อกรอกคีย์'
        : 'ยังไม่ได้ตั้งค่า Google Gemini API Key กรุณาคลิกไอคอน Extension เพื่อกรอกคีย์',
    };
  }

  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(
      windowId ?? chrome.windows.WINDOW_ID_CURRENT,
      {
        format: 'jpeg',
        quality: 86,
      }
    );
    const base64Jpeg = dataUrl.replace(/^data:image\/\w+;base64,/, '');
    const rawBubbles = await callLlmTranslate(base64Jpeg, settings);
    const uniqueBubbles = deduplicateBubbles(rawBubbles, 0.25, 0.4);

    // Run Stage 1 pixel cleaner on the captured viewport too!
    const fullCanvas = await decodeDataUrlToOffscreenCanvas(dataUrl);
    const cleanedBubbles = await cleanBubblesOnOffscreenCanvas(fullCanvas, uniqueBubbles);
    return { ok: true, bubbles: cleanedBubbles };
  } catch (err) {
    return { ok: false, error: formatErrorMessage(err) };
  }
}

chrome.runtime.onMessage.addListener(
  (
    message: BackgroundRequest,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response: BackgroundResponse) => void
  ) => {
    if (!message || typeof message !== 'object' || !('type' in message)) {
      return false;
    }

    if (message.type === 'TRANSLATE_IMAGE_URL') {
      handleTranslateImageUrl(message.imageUrl, message.priority, message.inlineDataUrl)
        .then(sendResponse)
        .catch((err) => sendResponse({ ok: false, error: formatErrorMessage(err) }));
      return true;
    }

    if (message.type === 'CAPTURE_AND_TRANSLATE_VIEWPORT') {
      handleCaptureAndTranslateViewport(sender.tab?.windowId)
        .then(sendResponse)
        .catch((err) => sendResponse({ ok: false, error: formatErrorMessage(err) }));
      return true;
    }

    if (message.type === 'TEST_API_KEY') {
      if (message.provider === 'anthropic') {
        testClaudeApiKey(message.apiKey, message.model)
          .then(() => sendResponse({ ok: true, message: 'เชื่อมต่อ Anthropic Claude API สำเร็จ!' }))
          .catch((err) => sendResponse({ ok: false, error: formatErrorMessage(err) }));
      } else {
        testGeminiApiKey(message.apiKey, message.model)
          .then(() => sendResponse({ ok: true, message: 'เชื่อมต่อ Google Gemini API สำเร็จ!' }))
          .catch((err) => sendResponse({ ok: false, error: formatErrorMessage(err) }));
      }
      return true;
    }

    if (message.type === 'CLEAR_SESSION_CACHE') {
      sessionCache.clear();
      sendResponse({ ok: true, message: 'ล้างแคชคำแปลเรียบร้อยแล้ว' });
      return false;
    }

    return false;
  }
);

chrome.commands.onCommand.addListener(async (command) => {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab?.id) return;

  let cmdMessage: ContentCommandMessage | null = null;
  if (command === 'toggle-continuous-translate') {
    cmdMessage = { type: 'CMD_TOGGLE_CONTINUOUS_TRANSLATE' };
  } else if (command === 'toggle-overlays') {
    cmdMessage = { type: 'CMD_TOGGLE_OVERLAYS' };
  }

  if (cmdMessage) {
    chrome.tabs.sendMessage(activeTab.id, cmdMessage).catch(() => {
      // Tab may not have content script (e.g. chrome:// page)
    });
  }
});
