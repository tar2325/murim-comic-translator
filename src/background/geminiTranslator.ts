import { GoogleGenAI } from '@google/genai';
import { Box2D, DetectedBubble, ExtensionSettings } from '../shared/types';
import { buildSystemInstruction, buildUserPrompt } from './promptBuilder';

const BUBBLES_JSON_SCHEMA = {
  type: 'object',
  properties: {
    bubbles: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          box_2d: {
            type: 'array',
            items: { type: 'integer' },
            description:
              'Complete [ymin, xmin, ymax, xmax] integer coordinates normalized to 0-1000 enclosing 100% of all English letters and punctuation inside the speech bubble or box.',
          },
          source_text: {
            type: 'string',
            description: 'Original English text detected inside the bubble.',
          },
          translated_text: {
            type: 'string',
            description: 'Concise, natural Thai translation matching the selected genre tone.',
          },
          bubble_type: {
            type: 'string',
            enum: ['speech', 'thought', 'narration', 'shout', 'sfx', 'system_window'],
          },
          bg_color: {
            type: 'string',
            description: 'Dominant hex color behind the English text, e.g. #FFFFFF or #111111.',
          },
          text_color: {
            type: 'string',
            description: 'High-contrast hex text color for Thai text, e.g. #111111 or #FFFFFF.',
          },
        },
        required: [
          'box_2d',
          'source_text',
          'translated_text',
          'bubble_type',
          'bg_color',
          'text_color',
        ],
      },
    },
  },
  required: ['bubbles'],
};

function sanitizeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed) || /^#[0-9A-Fa-f]{3}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function normalizeDetectedBubbles(raw: unknown): DetectedBubble[] {
  if (!raw || typeof raw !== 'object') return [];
  const list = (raw as { bubbles?: unknown }).bubbles;
  if (!Array.isArray(list)) return [];

  const result: DetectedBubble[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<DetectedBubble> & { text_box_2d?: unknown };
    const rawBox = Array.isArray(obj.box_2d)
      ? obj.box_2d
      : Array.isArray(obj.text_box_2d)
        ? obj.text_box_2d
        : null;
    if (!rawBox || rawBox.length !== 4) continue;

    const coords = rawBox.map((n) =>
      Math.max(0, Math.min(1000, Math.round(Number(n) || 0)))
    ) as Box2D;
    if (coords[2] <= coords[0] || coords[3] <= coords[1]) continue;

    const translated = typeof obj.translated_text === 'string' ? obj.translated_text.trim() : '';
    if (!translated) continue;

    const bgColor = sanitizeHexColor(obj.bg_color, '#FFFFFF');
    const defaultText = bgColor.toLowerCase() === '#ffffff' ? '#111111' : '#F8FAFC';

    result.push({
      box_2d: coords,
      source_text: typeof obj.source_text === 'string' ? obj.source_text.trim() : '',
      translated_text: translated,
      bubble_type: obj.bubble_type ?? 'speech',
      bg_color: bgColor,
      text_color: sanitizeHexColor(obj.text_color, defaultText),
    });
  }
  return result;
}

export async function translateBase64Jpeg(
  base64Jpeg: string,
  settings: ExtensionSettings
): Promise<DetectedBubble[]> {
  if (!settings.apiKey.trim()) {
    throw new Error('กรุณาใส่ Google Gemini API Key ในหน้าตั้งค่าก่อนเริ่มแปล');
  }

  const client = new GoogleGenAI({
    apiKey: settings.apiKey.trim(),
    apiVersion: 'v1beta',
  });

  const interaction = await client.interactions.create({
    model: settings.model,
    store: false,
    system_instruction: buildSystemInstruction(settings),
    input: [
      { type: 'text', text: buildUserPrompt(settings) },
      { type: 'image', data: base64Jpeg, mime_type: 'image/jpeg' },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: BUBBLES_JSON_SCHEMA,
    },
  });

  const text = interaction.output_text;
  if (!text) return [];

  try {
    const parsed = JSON.parse(text);
    return normalizeDetectedBubbles(parsed);
  } catch {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return [];
    return normalizeDetectedBubbles(JSON.parse(jsonMatch[0]));
  }
}

export async function testGeminiApiKey(apiKey: string, model: string): Promise<string> {
  if (!apiKey.trim()) {
    throw new Error('กรุณากรอก API Key ก่อนทดสอบ');
  }

  const client = new GoogleGenAI({
    apiKey: apiKey.trim(),
    apiVersion: 'v1beta',
  });
  const interaction = await client.interactions.create({
    model,
    store: false,
    input: 'Reply with only: OK',
  });

  return interaction.output_text?.trim() || 'OK';
}
