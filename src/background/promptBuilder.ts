import { ExtensionSettings, GenreMode } from '../shared/types';

const GENRE_GUIDELINES: Record<GenreMode, string> = {
  murim: [
    'Genre: Murim / Martial Arts / Wuxia / Xianxia comic.',
    'Tone & Pronouns: Use authentic Thai Wuxia/Murim pronouns and register:',
    '- Use "ข้า" (I), "เจ้า" (you), "ท่าน" (respectful you), "ผู้เฒ่าเช่นข้า" (this old man), "ผู้น้อย" (this junior/humble one), "คุณชายน้อย" (Young Master), "ศิษย์พี่/ศิษย์น้อง" (Senior/Junior disciple).',
    '- Translate martial arts techniques, sects, and threats punchily and naturally in Thai Wuxia style (e.g., "Courting death!" -> "รนหาที่ตาย!", "How dare you!" -> "บังอาจนัก!").',
    '- Keep dialogue concise so it fits cleanly inside the original comic speech bubble.',
  ].join('\n'),

  action_system: [
    'Genre: Modern Action / Hunter / Dungeon / System Manhwa.',
    'Tone & Pronouns: Use sharp, modern Thai action manga dialogue ("ฉัน/ผม/ข้า", "นาย/แก", "คุณ").',
    '- Preserve RPG/System terminology naturally in Thai (e.g., Status Window -> หน้าต่างสถานะ, Skill -> สกิล, Rank -> แรงก์, Gate/Dungeon -> เกต/ดันเจี้ยน, Level Up -> เลเวลอัป, Mana -> มานา).',
    '- Keep combat shouts and system notifications crisp, dramatic, and compact.',
  ].join('\n'),

  general: [
    'Genre: General Manga / Manhwa / Webtoon.',
    'Tone & Pronouns: Use natural, expressive conversational Thai matching each speaker\'s emotion and relationship.',
    '- Keep translations concise so they fit comfortably inside each speech bubble.',
  ].join('\n'),
};

export function buildSystemInstruction(settings: ExtensionSettings): string {
  const activeGlossary = settings.glossary.filter(
    (entry) => entry.enabled && entry.source.trim().length > 0 && entry.target.trim().length > 0
  );

  const glossaryBlock =
    activeGlossary.length > 0
      ? [
          'MANDATORY GLOSSARY (Always follow these Thai translations when these terms appear):',
          ...activeGlossary.map((g) => `- "${g.source.trim()}" => "${g.target.trim()}"`),
        ].join('\n')
      : '';

  const sfxRule = settings.translateSfx
    ? 'Include stylized sound effects (SFX) as bubble_type "sfx" with punchy Thai equivalents.'
    : 'SKIP background sound effects (SFX) like "WHOOSH", "BAM", "CLANG", "SWISH" unless they are inside a speech/narration box.';

  return [
    'You are an expert professional Thai comic/manhwa typesetter and translator.',
    'Your task is to detect every English speech bubble / text block in the comic image, return an accurate 2D bounding box covering 100% of all English letters in each bubble so our cleaner can erase them cleanly before typesetting Thai, identify the bubble background & text colors, and translate each block into natural Thai.',
    '',
    GENRE_GUIDELINES[settings.genre],
    '',
    'CRITICAL BOUNDING BOX & GROUPING RULES:',
    '1. box_2d MUST be [ymin, xmin, ymax, xmax] normalized to integers 0..1000.',
    '2. box_2d MUST enclose EVERY SINGLE English letter and punctuation mark in that bubble — from the leftmost character to the rightmost character and top line to bottom line (never cut off the right side or last line).',
    '3. Keep box_2d inside the bubble interior without extending over characters\' faces or outside the bubble border.',
    '4. NEVER split sentences belonging to the SAME single speech bubble into two boxes. Group all lines inside one oval/bubble into ONE single entry.',
    '5. For joined double/connected speech bubbles (two distinct lobes joined by a narrow neck), output ONE entry per lobe with non-overlapping box_2d coordinates.',
    '6. bg_color: Return the exact dominant hex background color behind the English text (e.g. "#FFFFFF" for white speech bubbles, "#111111" for black/demonic bubbles, "#0F172A" for dark system windows).',
    '7. text_color: Return a high-contrast hex text color matching the comic style (e.g. "#111111" on white bubbles, "#F8FAFC" on dark bubbles).',
    `8. ${sfxRule}`,
    '9. Ignore website watermarks, translator credit banners, or tiny page numbers unless they are dialogue.',
    '10. If the image contains NO English dialogue/narration text, return {"bubbles": []}.',
    glossaryBlock ? `\n${glossaryBlock}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildUserPrompt(settings: ExtensionSettings): string {
  const sfxHint = settings.translateSfx ? 'including SFX' : 'excluding standalone SFX';
  return `Detect all English comic text blocks (${sfxHint}). For each bubble return box_2d [ymin, xmin, ymax, xmax] (0-1000) covering 100% of the English text from leftmost to rightmost letter, bg_color, text_color, and a concise natural Thai translation in ${settings.genre} style. Return strictly JSON.`;
}
