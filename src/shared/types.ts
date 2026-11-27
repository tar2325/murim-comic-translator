export type AiProvider = 'gemini' | 'anthropic';

export type GenreMode = 'murim' | 'action_system' | 'general';

export type TranslationMode = 'continuous_scroll' | 'single_viewport';

export type GeminiModelId =
  | 'gemini-3.8-flash'
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-hydrogen'
  | 'gemini-4-argon';

export type ClaudeModelId =
  | 'claude-3-7-sonnet-latest'
  | 'claude-3-5-sonnet-latest'
  | 'claude-3-5-haiku-latest';

export type AnyAiModelId = GeminiModelId | ClaudeModelId;

export type BubbleType =
  | 'speech'
  | 'thought'
  | 'narration'
  | 'shout'
  | 'sfx'
  | 'system_window';

export type GlossaryCategory =
  | 'sect'
  | 'martial_art'
  | 'honorific'
  | 'character'
  | 'other';

export interface GlossaryEntry {
  id: string;
  source: string;
  target: string;
  category: GlossaryCategory;
  enabled: boolean;
}

export interface ExtensionSettings {
  provider: AiProvider;
  apiKey: string; // Gemini API Key
  model: GeminiModelId;
  claudeApiKey: string; // Anthropic Claude API Key
  claudeModel: ClaudeModelId;
  genre: GenreMode;
  translationMode: TranslationMode;
  lookaheadPx: number;
  maxConcurrency: number;
  translateSfx: boolean;
  showFloatingBar: boolean;
  fontScale: number;
  fontFamily: 'Kanit' | 'Sarabun' | 'Prompt';
  glossary: GlossaryEntry[];
}

export type Box2D = [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0-1000

export interface DetectedBubble {
  /** Tight [ymin, xmin, ymax, xmax] normalized to 0-1000 covering ALL English text inside the bubble. */
  box_2d: Box2D;
  /** Position [ymin, xmin, ymax, xmax] (0-1000) of the Stage 1 cleaned PNG background patch. */
  patch_box_2d?: Box2D;
  /** Stage 1 transparent-outside RGBA PNG data URL that erases English ink inside the bubble. */
  clean_patch_url?: string;
  /** Stage 2 centered, collision-free box [ymin, xmin, ymax, xmax] (0-1000) for Thai typesetting. */
  safe_text_box_2d?: Box2D;
  source_text: string;
  translated_text: string;
  bubble_type: BubbleType;
  /** Hex background color matching bubble interior (e.g. #FFFFFF or #111111). */
  bg_color: string;
  /** Hex foreground text color contrasting clearly with bg_color (e.g. #111111 or #F8FAFC). */
  text_color: string;
}

export interface ImageSlicePlan {
  sliceIndex: number;
  yStart: number;
  sliceHeight: number;
  totalHeight: number;
}

export interface ViewportMetrics {
  scrollX: number;
  scrollY: number;
  viewportWidth: number;
  viewportHeight: number;
}

export interface ViewportOverlayItem extends DetectedBubble {
  id: string;
  docLeft: number;
  docTop: number;
  width: number;
  height: number;
}

export interface PanelTranslationStatus {
  panelId: string;
  status: 'pending' | 'translating' | 'done' | 'error';
  bubbles: DetectedBubble[];
  error?: string;
}
