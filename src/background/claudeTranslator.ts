import { DetectedBubble, ExtensionSettings } from '../shared/types';
import { normalizeDetectedBubbles } from './geminiTranslator';
import { buildSystemInstruction, buildUserPrompt } from './promptBuilder';

export async function translateClaudeBase64Jpeg(
  base64Jpeg: string,
  settings: ExtensionSettings
): Promise<DetectedBubble[]> {
  const apiKey = settings.claudeApiKey.trim();
  if (!apiKey) {
    throw new Error('กรุณาใส่ Anthropic Claude API Key ในหน้าตั้งค่าก่อนเริ่มแปล');
  }

  const model = settings.claudeModel || 'claude-3-7-sonnet-latest';
  const systemPrompt = [
    buildSystemInstruction(settings),
    '',
    'OUTPUT FORMAT SPECIFICATION:',
    'You MUST return ONLY a valid JSON object with the "bubbles" property.',
    'Do not include conversational preamble or markdown code fences if possible.',
    'JSON format example:',
    '{"bubbles":[{"box_2d":[ymin,xmin,ymax,xmax],"source_text":"...","translated_text":"...","bubble_type":"speech","bg_color":"#FFFFFF","text_color":"#111111"}]}',
  ].join('\n');

  const userPrompt = `${buildUserPrompt(settings)}\nReturn strictly a JSON object with a "bubbles" array.`;

  const payload = {
    model,
    max_tokens: 4096,
    system: systemPrompt,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: 'image/jpeg',
              data: base64Jpeg,
            },
          },
          {
            type: 'text',
            text: userPrompt,
          },
        ],
      },
    ],
  };

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let errDetail = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) {
        errDetail = errJson.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(`Anthropic Claude API Error: ${errDetail}`);
  }

  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };

  const textPart = data.content?.find((c) => c.type === 'text');
  const rawText = textPart?.text?.trim() || '';
  if (!rawText) return [];

  try {
    const parsed = JSON.parse(rawText);
    return normalizeDetectedBubbles(parsed);
  } catch {
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return [];
    return normalizeDetectedBubbles(JSON.parse(jsonMatch[0]));
  }
}

export async function testClaudeApiKey(apiKey: string, model: string): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('กรุณากรอก Claude API Key ก่อนทดสอบ');
  }

  const payload = {
    model: model || 'claude-3-7-sonnet-latest',
    max_tokens: 32,
    messages: [
      {
        role: 'user',
        content: 'Reply with only: OK',
      },
    ],
  };

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': cleanKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let errDetail = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) {
        errDetail = errJson.error.message;
      }
    } catch {
      // ignore
    }
    throw new Error(`Claude API Error: ${errDetail}`);
  }

  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };

  const text = data.content?.find((c) => c.type === 'text')?.text?.trim() || 'OK';
  return text;
}
