import { describe, expect, it } from 'vitest';
import { buildSystemInstruction, buildUserPrompt } from '../src/background/promptBuilder';
import { DEFAULT_SETTINGS } from '../src/shared/storage';

describe('promptBuilder', () => {
  it('injects Murim pronouns and enabled glossary entries into system instruction', () => {
    const instruction = buildSystemInstruction({
      ...DEFAULT_SETTINGS,
      genre: 'murim',
      glossary: [
        { id: '1', source: 'Mount Hua Sect', target: 'สำนักหัวซาน', category: 'sect', enabled: true },
        { id: '2', source: 'Disabled Term', target: 'ไม่ใช้', category: 'other', enabled: false },
      ],
    });

    expect(instruction).toContain('Murim / Martial Arts');
    expect(instruction).toContain('"Mount Hua Sect" => "สำนักหัวซาน"');
    expect(instruction).not.toContain('Disabled Term');
    expect(instruction).toContain('bg_color');
  });

  it('switches terminology rules for action_system mode and respects translateSfx flag', () => {
    const instruction = buildSystemInstruction({
      ...DEFAULT_SETTINGS,
      genre: 'action_system',
      translateSfx: true,
    });
    const prompt = buildUserPrompt({
      ...DEFAULT_SETTINGS,
      genre: 'action_system',
      translateSfx: true,
    });

    expect(instruction).toContain('หน้าต่างสถานะ');
    expect(instruction).toContain('Include stylized sound effects');
    expect(prompt).toContain('including SFX');
  });
});
