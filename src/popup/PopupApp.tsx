import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Play,
  Sparkles,
  Swords,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ContentCommandMessage, sendToBackground } from '../shared/messaging';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../shared/storage';
import {
  ClaudeModelId,
  ExtensionSettings,
  GeminiModelId,
  GenreMode,
} from '../shared/types';

export const PopupApp: React.FC = () => {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  const update = async (partial: Partial<ExtensionSettings>) => {
    const next = await saveSettings(partial);
    setSettings(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1200);
  };

  const isClaude = settings.provider === 'anthropic';
  const activeKey = isClaude ? settings.claudeApiKey : settings.apiKey;
  const activeModel = isClaude ? settings.claudeModel : settings.model;

  const handleTestKey = async () => {
    setTestingKey(true);
    setTestResult(null);
    const res = await sendToBackground({
      type: 'TEST_API_KEY',
      provider: settings.provider,
      apiKey: activeKey,
      model: activeModel,
    });
    setTestingKey(false);
    if (res.ok) {
      setTestResult({ ok: true, msg: res.message ?? 'เชื่อมต่อสำเร็จ!' });
    } else {
      setTestResult({ ok: false, msg: res.error });
    }
  };

  const sendCommandToActiveTab = async (cmd: ContentCommandMessage) => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    try {
      await chrome.tabs.sendMessage(tab.id, cmd);
      window.close();
    } catch {
      setTestResult({
        ok: false,
        msg: 'ไม่สามารถสั่งแปลบนหน้านี้ได้ (ลองรีเฟรชหน้าอ่านการ์ตูนแล้วกดใหม่อีกครั้ง)',
      });
    }
  };

  const activeGlossaryCount = settings.glossary.filter((g) => g.enabled).length;

  return (
    <div className="p-4 space-y-4 bg-slate-950 text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
            <Swords className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wide text-white leading-tight">
              Murim &amp; Comic Translator
            </h1>
            <p className="text-[11px] text-slate-400">
              กดแปลครั้งเดียว ทับไทยเนียน เลื่อนอ่านยาวทั้งตอน
            </p>
          </div>
        </div>
        {savedNotice && (
          <span className="text-[11px] text-emerald-400 font-medium">บันทึกแล้ว ✓</span>
        )}
      </div>

      {/* Primary Action Button */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => sendCommandToActiveTab({ type: 'CMD_TOGGLE_CONTINUOUS_TRANSLATE' })}
          className="col-span-2 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold text-sm shadow-lg shadow-sky-500/20 transition cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>เริ่มแปลทั้งตอน (เลื่อนอ่านเลย • Alt+T)</span>
        </button>

        <button
          type="button"
          onClick={() => sendCommandToActiveTab({ type: 'CMD_TOGGLE_OVERLAYS' })}
          className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition cursor-pointer"
        >
          สลับ ไทย ↔ EN
        </button>
        <button
          type="button"
          onClick={() => sendCommandToActiveTab({ type: 'CMD_CLEAR_OVERLAYS' })}
          className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>ล้างคำแปลหน้านี้</span>
        </button>
      </div>

      {/* Provider Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
        <button
          type="button"
          onClick={() => update({ provider: 'gemini' })}
          className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 ${
            settings.provider === 'gemini'
              ? 'bg-sky-500 text-white shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>🔵 Google Gemini</span>
        </button>
        <button
          type="button"
          onClick={() => update({ provider: 'anthropic' })}
          className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 ${
            settings.provider === 'anthropic'
              ? 'bg-amber-600 text-white shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>🟣 Anthropic Claude</span>
        </button>
      </div>

      {/* API Key Section */}
      <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <KeyRound className={`w-3.5 h-3.5 ${isClaude ? 'text-amber-400' : 'text-sky-400'}`} />
            <span>{isClaude ? 'Anthropic Claude API Key' : 'Google Gemini API Key'}</span>
          </label>
          <a
            href={isClaude ? 'https://console.anthropic.com/settings/keys' : 'https://aistudio.google.com/apikey'}
            target="_blank"
            rel="noreferrer"
            className={`text-[11px] hover:underline ${isClaude ? 'text-amber-400' : 'text-sky-400'}`}
          >
            {isClaude ? 'ขอคีย์ที่ Anthropic Console' : 'ขอคีย์ฟรีที่ AI Studio'}
          </a>
        </div>

        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <input
              type={showKey ? 'text' : 'password'}
              value={isClaude ? settings.claudeApiKey : settings.apiKey}
              onChange={(e) =>
                update(isClaude ? { claudeApiKey: e.target.value } : { apiKey: e.target.value })
              }
              placeholder={isClaude ? 'sk-ant-api03-...' : 'AIzaSy...'}
              className="w-full pl-2.5 pr-8 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
              aria-label="ซ่อนหรือแสดงคีย์"
            >
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <button
            type="button"
            disabled={testingKey || !activeKey.trim()}
            onClick={handleTestKey}
            className={`px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
              isClaude ? 'text-amber-300' : 'text-sky-300'
            }`}
          >
            {testingKey ? 'กำลังเช็ก...' : 'ทดสอบคีย์'}
          </button>
        </div>

        {testResult && (
          <div
            className={`flex items-start gap-1.5 text-[11px] pt-0.5 ${
              testResult.ok ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            )}
            <span>{testResult.msg}</span>
          </div>
        )}
      </div>

      {/* Genre & Model Settings */}
      <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            แนวการ์ตูน &amp; สำนวนแปล
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'murim', label: '⚔️ มูริม' },
                { id: 'action_system', label: '🔥 ระบบ/ต่อสู้' },
                { id: 'general', label: '📖 ทั่วไป' },
              ] as { id: GenreMode; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => update({ genre: item.id })}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  settings.genre === item.id
                    ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="flex items-center gap-1 text-xs font-medium text-slate-300 mb-1">
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>{isClaude ? 'โมเดล Claude' : 'โมเดล Gemini'}</span>
            </label>
            {isClaude ? (
              <select
                value={settings.claudeModel}
                onChange={(e) => update({ claudeModel: e.target.value as ClaudeModelId })}
                className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              >
                <option value="claude-3-7-sonnet-latest">3.7 Sonnet (แนะนำ — ฉลาด แปลแม่น)</option>
                <option value="claude-3-5-sonnet-latest">3.5 Sonnet (ยอดนิยม)</option>
                <option value="claude-3-5-haiku-latest">3.5 Haiku (เร็ว ประหยัด)</option>
              </select>
            ) : (
              <select
                value={settings.model}
                onChange={(e) => update({ model: e.target.value as GeminiModelId })}
                className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                <option value="gemini-3.8-flash">3.8 Flash (แนะนำ — เร็ว ฉลาด)</option>
                <option value="gemini-3.5-flash-lite">3.5 Flash-Lite (ประหยัด)</option>
                <option value="gemini-4-hydrogen">4 Hydrogen (สมดุลสูง)</option>
                <option value="gemini-4-argon">4 Argon (สำนวนลึกซึ้ง)</option>
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              ฟอนต์การ์ตูนไทย
            </label>
            <select
              value={settings.fontFamily}
              onChange={(e) =>
                update({ fontFamily: e.target.value as ExtensionSettings['fontFamily'] })
              }
              className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            >
              <option value="Kanit">Kanit (มังฮวาอ่านง่าย)</option>
              <option value="Prompt">Prompt (คมชัดทันสมัย)</option>
              <option value="Sarabun">Sarabun (อ่านสบายตา)</option>
            </select>
          </div>
        </div>

        {/* Font scale & Toggles */}
        <div>
          <div className="flex justify-between text-xs text-slate-300 mb-1">
            <span>ขนาดตัวอักษรไทย</span>
            <span className="text-sky-400 font-medium">{Math.round(settings.fontScale * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.8}
            max={1.35}
            step={0.05}
            value={settings.fontScale}
            onChange={(e) => update({ fontScale: Number(e.target.value) })}
            className="w-full accent-sky-500 cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.translateSfx}
              onChange={(e) => update({ translateSfx: e.target.checked })}
              className="accent-sky-500 rounded"
            />
            <span>แปลเสียงเอฟเฟกต์ (SFX) ด้วย</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showFloatingBar}
              onChange={(e) => update({ showFloatingBar: e.target.checked })}
              className="accent-sky-500 rounded"
            />
            <span>แสดงแถบลอยบนเว็บ</span>
          </label>
        </div>
      </div>

      {/* Glossary Shortcut */}
      <button
        type="button"
        onClick={() => chrome.runtime.openOptionsPage()}
        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 transition cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-400" />
          <div className="text-left">
            <div className="text-xs font-medium text-slate-100">
              จัดการสมุดคำศัพท์มูริม (Custom Glossary)
            </div>
            <div className="text-[11px] text-slate-400">
              เปิดใช้งานอยู่ {activeGlossaryCount} คำ (เพิ่มชื่อสำนัก/ตัวละครได้)
            </div>
          </div>
        </div>
        <span className="text-xs text-sky-400">เปิด →</span>
      </button>
    </div>
  );
};
