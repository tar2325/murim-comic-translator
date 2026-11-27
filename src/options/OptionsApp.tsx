import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Plus,
  RotateCcw,
  Search,
  Swords,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_MURIM_GLOSSARY } from '../shared/murimGlossary';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../shared/storage';
import { ExtensionSettings, GlossaryCategory, GlossaryEntry } from '../shared/types';

const CATEGORY_LABELS: Record<GlossaryCategory, string> = {
  martial_art: 'วรยุทธ์ / ลมปราณ',
  sect: 'สำนัก / ตระกูล / ฝ่าย',
  honorific: 'คำเรียกขาน / ตำแหน่ง',
  character: 'ชื่อตัวละคร',
  other: 'สำนวน / อื่นๆ',
};

export const OptionsApp: React.FC = () => {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<GlossaryCategory | 'all'>('all');
  const [newSource, setNewSource] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newCategory, setNewCategory] = useState<GlossaryCategory>('character');
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2400);
  };

  const persistGlossary = async (glossary: GlossaryEntry[], message?: string) => {
    const next = await saveSettings({ glossary });
    setSettings(next);
    if (message) flashNotice(message);
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSource.trim() || !newTarget.trim()) return;
    const entry: GlossaryEntry = {
      id: `custom-${Date.now()}`,
      source: newSource.trim(),
      target: newTarget.trim(),
      category: newCategory,
      enabled: true,
    };
    await persistGlossary([entry, ...settings.glossary], `เพิ่มคำศัพท์ "${entry.source}" แล้ว`);
    setNewSource('');
    setNewTarget('');
  };

  const handleToggleEntry = async (id: string) => {
    const updated = settings.glossary.map((g) =>
      g.id === id ? { ...g, enabled: !g.enabled } : g
    );
    await persistGlossary(updated);
  };

  const handleDeleteEntry = async (id: string) => {
    const updated = settings.glossary.filter((g) => g.id !== id);
    await persistGlossary(updated, 'ลบคำศัพท์แล้ว');
  };

  const handleResetDefaults = async () => {
    if (!window.confirm('ต้องการรีเซ็ตสมุดคำศัพท์กลับเป็นค่าเริ่มต้นแนวมูริมหรือไม่?')) return;
    await persistGlossary([...DEFAULT_MURIM_GLOSSARY], 'รีเซ็ตคลังศัพท์มูริมมาตรฐานแล้ว');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(settings.glossary, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'murim-glossary.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as GlossaryEntry[];
      if (!Array.isArray(parsed)) throw new Error('Invalid JSON array');
      const sanitized: GlossaryEntry[] = parsed
        .filter((x) => x && typeof x.source === 'string' && typeof x.target === 'string')
        .map((x, idx) => ({
          id: x.id || `imp-${Date.now()}-${idx}`,
          source: x.source.trim(),
          target: x.target.trim(),
          category: x.category in CATEGORY_LABELS ? x.category : 'other',
          enabled: x.enabled !== false,
        }));
      await persistGlossary(sanitized, `นำเข้าคำศัพท์ ${sanitized.length} รายการเรียบร้อย!`);
    } catch {
      flashNotice('ไฟล์ JSON ไม่ถูกต้อง กรุณาตรวจสอบรูปแบบ');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return settings.glossary.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.source.toLowerCase().includes(q) || item.target.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, search, settings.glossary]);

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
            <Swords className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">
              สมุดคำศัพท์มูริม &amp; ตั้งค่าการแปลต่อเนื่อง
            </h1>
            <p className="text-xs text-slate-400">
              กำหนดคำแปลชื่อสำนัก วรยุทธ์ และชื่อตัวละครเฉพาะเรื่อง เพื่อให้ AI แปลตรงกันตลอดทั้งตอน
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-xs text-slate-300 hover:text-rose-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>รีเซ็ตค่าเริ่มต้น</span>
          </button>
        </div>
      </header>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium">
          {notice}
        </div>
      )}

      {/* Continuous Scroll Tuning */}
      <section className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            ระยะแปลล่วงหน้าขณะเลื่อนอ่าน (Lookahead Pre-fetch):{' '}
            <span className="text-sky-400">{settings.lookaheadPx} px</span>
          </label>
          <input
            type="range"
            min={800}
            max={5000}
            step={200}
            value={settings.lookaheadPx}
            onChange={async (e) => {
              const next = await saveSettings({ lookaheadPx: Number(e.target.value) });
              setSettings(next);
            }}
            className="w-full accent-sky-500 cursor-pointer"
          />
          <p className="text-[11px] text-slate-500 mt-0.5">
            ค่ายิ่งสูงยิ่งแปลรอไว้ล่วงหน้าหลายช่องก่อนเลื่อนถึง (แนะนำ 2000–3000 px)
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            จำนวนภาพที่ส่งแปลพร้อมกัน (Concurrency):{' '}
            <span className="text-sky-400">{settings.maxConcurrency} ภาพ</span>
          </label>
          <input
            type="range"
            min={1}
            max={4}
            step={1}
            value={settings.maxConcurrency}
            onChange={async (e) => {
              const next = await saveSettings({ maxConcurrency: Number(e.target.value) });
              setSettings(next);
            }}
            className="w-full accent-sky-500 cursor-pointer"
          />
          <p className="text-[11px] text-slate-500 mt-0.5">
            แนะนำ 2 ภาพ เพื่อความลื่นไหลโดยไม่ติด Rate Limit ของ Free Tier
          </p>
        </div>
      </section>

      {/* Add Custom Term Form */}
      <form
        onSubmit={handleAddEntry}
        className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <BookOpen className="w-4 h-4 text-amber-400" />
          <span>เพิ่มคำศัพท์เฉพาะเรื่อง (เช่น ชื่อพระเอก, ชื่อสำนัก, ท่าไม้ตาย)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={newSource}
            onChange={(e) => setNewSource(e.target.value)}
            placeholder="ภาษาอังกฤษ เช่น Chung Myung หรือ Plum Blossom Sword"
            className="md:col-span-4 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
          <input
            type="text"
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
            placeholder="คำแปลไทย เช่น ชองมยอง หรือ เพลงกระบี่ดอกเหมย"
            className="md:col-span-4 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as GlossaryCategory)}
            className="md:col-span-2 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
          >
            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="md:col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มคำศัพท์</span>
          </button>
        </div>
      </form>

      {/* Filter & Table */}
      <section className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden">
        <div className="p-3.5 border-b border-slate-800 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาคำศัพท์ภาษาอังกฤษ หรือภาษาไทย..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as GlossaryCategory | 'all')}
            className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none"
          >
            <option value="all">ทุกหมวดหมู่ ({settings.glossary.length})</option>
            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="divide-y divide-slate-800/80 max-h-[480px] overflow-y-auto">
          {filtered.map((entry) => (
            <div
              key={entry.id}
              className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition"
            >
              <label className="flex items-center gap-3 flex-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={entry.enabled}
                  onChange={() => handleToggleEntry(entry.id)}
                  className="accent-sky-500 w-4 h-4 rounded"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 flex-1">
                  <span
                    className={`text-xs font-medium ${
                      entry.enabled ? 'text-slate-100' : 'text-slate-500 line-through'
                    }`}
                  >
                    {entry.source}
                  </span>
                  <span
                    className={`text-xs ${
                      entry.enabled ? 'text-sky-300' : 'text-slate-600 line-through'
                    }`}
                  >
                    → {entry.target}
                  </span>
                </div>
              </label>

              <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-slate-800 text-[10px] text-slate-400">
                {CATEGORY_LABELS[entry.category]}
              </span>

              <button
                type="button"
                onClick={() => handleDeleteEntry(entry.id)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                aria-label="ลบคำศัพท์"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
