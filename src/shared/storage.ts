import { DEFAULT_MURIM_GLOSSARY } from './murimGlossary';
import { ExtensionSettings } from './types';

export const STORAGE_KEY = 'murim_comic_translator_settings_v1';

export const DEFAULT_SETTINGS: ExtensionSettings = {
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-3.8-flash',
  claudeApiKey: '',
  claudeModel: 'claude-3-7-sonnet-latest',
  genre: 'murim',
  translationMode: 'continuous_scroll',
  lookaheadPx: 2500,
  maxConcurrency: 2,
  translateSfx: false,
  showFloatingBar: true,
  fontScale: 1.0,
  fontFamily: 'Kanit',
  glossary: DEFAULT_MURIM_GLOSSARY,
};

export async function getSettings(): Promise<ExtensionSettings> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const stored = result[STORAGE_KEY] as Partial<ExtensionSettings> | undefined;
  if (!stored) {
    return { ...DEFAULT_SETTINGS, glossary: [...DEFAULT_MURIM_GLOSSARY] };
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    glossary: Array.isArray(stored.glossary) ? stored.glossary : [...DEFAULT_MURIM_GLOSSARY],
  };
}

export async function saveSettings(
  partial: Partial<ExtensionSettings>
): Promise<ExtensionSettings> {
  const current = await getSettings();
  const next: ExtensionSettings = { ...current, ...partial };
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
  return next;
}

export function subscribeSettings(
  callback: (settings: ExtensionSettings) => void
): () => void {
  const listener = (
    changes: { [key: string]: chrome.storage.StorageChange },
    areaName: string
  ) => {
    if (areaName !== 'local' || !changes[STORAGE_KEY]) return;
    const next = changes[STORAGE_KEY].newValue as Partial<ExtensionSettings> | undefined;
    if (!next) return;
    callback({
      ...DEFAULT_SETTINGS,
      ...next,
      glossary: Array.isArray(next.glossary) ? next.glossary : [...DEFAULT_MURIM_GLOSSARY],
    });
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
