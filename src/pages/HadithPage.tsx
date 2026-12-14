import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  Copy,
  Share2,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gift,
  Check,
  Minus,
  Plus
} from 'lucide-react';
import { NAWAWI_HADITHS, HadithItem } from '../data/hadithData';
import { storageService } from '../services/storageService';
import { recordDedication } from '../services/dedicationService';

interface HadithPageProps {
  onOpenDedication?: () => void;
}

export const HadithPage: React.FC<HadithPageProps> = ({ onOpenDedication }) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<number | null>(1);
  const [readHadiths, setReadHadiths] = useState<{ [id: number]: boolean }>(() => {
    return storageService.get<{ [id: number]: boolean }>('hadith_read_map', {});
  });
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [hadithFontSize, setHadithFontSize] = useState<number>(() =>
    storageService.getNumber('hadith_font_size', 22)
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    NAWAWI_HADITHS.forEach((h) => set.add(h.category));
    return ['all', ...Array.from(set)];
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const filteredHadiths = useMemo(() => {
    return NAWAWI_HADITHS.filter((h) => {
      const matchCat = selectedCategory === 'all' || h.category === selectedCategory;
      if (!matchCat) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        h.title.toLowerCase().includes(q) ||
        h.arabicText.toLowerCase().includes(q) ||
        h.narrator.toLowerCase().includes(q) ||
        h.explanation.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  const toggleReadStatus = (id: number) => {
    const next = !readHadiths[id];
    const newMap = { ...readHadiths, [id]: next };
    setReadHadiths(newMap);
    storageService.set('hadith_read_map', newMap);

    if (next) {
      showToast('تم تحديد الحديث كمقروء ومدروس');
      recordDedication('dua', `دراسة وتدبر الحديث الشريف رقم ${id}`, 'all', 1, 'دارس الحديث');
    }
  };

  const handleCopyHadith = (item: HadithItem) => {
    const text = `✨ [الحديث رقم ${item.id}: ${item.title}]\nعن ${item.narrator}:\n${item.arabicText}\nالمصدر: ${item.source}\nفوائد الحديث:\n${item.keyBenefits.map((b) => '• ' + b).join('\n')}`;
    navigator.clipboard.writeText(text);
    setCopiedId(item.id);
    showToast('تم نسخ الحديث الشريف مع فوائده');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSpeakHadith = (item: HadithItem) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('القراءة الصوتية غير مدعومة في هذا المتصفح');
      return;
    }

    if (speakingId === item.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(item.arabicText);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.9;

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    setSpeakingId(item.id);
    window.speechSynthesis.speak(utterance);
    showToast('جاري تلاوة الحديث الشريف...');
  };

  const completedCount = Object.values(readHadiths).filter(Boolean).length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 animate-in fade-in duration-300">
      
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 dark:bg-stone-100/95 text-stone-100 dark:text-stone-900 px-5 py-2.5 rounded-2xl shadow-xl text-sm font-medium border border-amber-500/30 flex items-center gap-2 backdrop-blur-md">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl dmda-glass-emerald text-white p-6 sm:p-8">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 text-right">
            <div className="text-amber-300 text-xs font-semibold tracking-wide">
              جوامع الكلم والسنة المطهرة
            </div>
            <h1 className="font-amiri text-2xl sm:text-3xl lg:text-4xl font-bold tracking-wide">
              الأربعون النووية مع الشرح والفوائد
            </h1>
            <p className="text-stone-200/85 text-sm max-w-xl font-sans leading-relaxed">
              الأحاديث الجامعة التي عليها مدار الإسلام، مضبوطة بالشكل مع الشرح المستفيض والفوائد الإيمانية والعملية.
            </p>
          </div>

          {/* Quick Progress Counter */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex flex-col items-center justify-center px-5 py-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 min-w-[96px]">
              <span className="text-xs text-amber-300 font-semibold">المقروء</span>
              <span className="text-2xl font-bold font-mono tabular-nums mt-0.5">
                {completedCount}/{NAWAWI_HADITHS.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Search, Categories & Font Size Controls */}
      <div className="p-4 rounded-3xl liquid-glass-panel space-y-3.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في الأحاديث الشريفة، الرواة، أو المعاني..."
              className="w-full pl-4 pr-10 py-2.5 rounded-2xl bg-white/80 dark:bg-black/25 border border-stone-200/80 dark:border-white/12 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-hidden focus:border-amber-600 text-xs sm:text-sm text-right"
            />
            <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Font Size Control */}
          <div className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-2xl liquid-glass-track self-end sm:self-auto">
            <span className="text-[11px] text-stone-500 dark:text-stone-400 pl-1">الخط:</span>
            <button
              type="button"
              onClick={() => {
                const next = Math.max(16, hadithFontSize - 2);
                setHadithFontSize(next);
                storageService.setNumber('hadith_font_size', next);
              }}
              className="p-1.5 rounded-lg hover:bg-white/70 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200 cursor-pointer"
              title="تصغير الخط"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono font-bold text-amber-800 dark:text-[#E6BA56] tabular-nums px-1">
              {hadithFontSize}
            </span>
            <button
              type="button"
              onClick={() => {
                const next = Math.min(34, hadithFontSize + 2);
                setHadithFontSize(next);
                storageService.setNumber('hadith_font_size', next);
              }}
              className="p-1.5 rounded-lg hover:bg-white/70 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200 cursor-pointer"
              title="تكبير الخط"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none text-xs">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl font-semibold shrink-0 transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-emerald-800 dark:bg-amber-600 text-white dark:text-stone-950 shadow-xs'
                    : 'bg-stone-100/80 dark:bg-white/6 text-stone-700 dark:text-stone-300 hover:bg-stone-200/80 dark:hover:bg-white/12'
                }`}
              >
                {cat === 'all' ? 'جميع الأحاديث' : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hadiths List */}
      <div className="space-y-5">
        {filteredHadiths.map((item) => {
          const isExpanded = expandedId === item.id;
          const isRead = !!readHadiths[item.id];
          const isSpeaking = speakingId === item.id;

          return (
            <div
              key={item.id}
              className={`rounded-3xl p-6 sm:p-7 transition-all text-right space-y-4 ${
                isRead
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-400/45 dark:border-emerald-700/50'
                  : 'dmda-glass-card'
              }`}
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 border-b border-stone-200/60 dark:border-white/10 pb-3">
                <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-mono font-bold text-amber-800 dark:text-[#E6BA56] tabular-nums">
                    الحديث {item.id}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleSpeakHadith(item)}
                    title={isSpeaking ? 'إيقاف القراءة' : 'استماع صوتي'}
                    className={`p-2 rounded-xl transition-all cursor-pointer ${
                      isSpeaking
                        ? 'bg-amber-600 text-white'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10'
                    }`}
                  >
                    {isSpeaking ? <VolumeX className="w-4 h-4 animate-pulse" /> : <Volume2 className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={() => handleCopyHadith(item)}
                    title="نسخ الحديث"
                    className="p-2 rounded-xl text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 transition-all cursor-pointer"
                  >
                    {copiedId === item.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={() => toggleReadStatus(item.id)}
                    title={isRead ? 'إلغاء التحديد كمقروء' : 'تحديد كمقروء'}
                    className={`p-2 rounded-xl transition-all cursor-pointer ${
                      isRead
                        ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/15'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Title & Narrator */}
              <div className="space-y-1">
                <h3 className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100">
                  {item.title}
                </h3>
                <p className="text-xs text-amber-800 dark:text-[#E6BA56] font-medium">
                  عن: {item.narrator}
                </p>
              </div>

              {/* Arabic Hadith Text */}
              <div className="p-4 sm:p-5 rounded-2xl bg-stone-50/85 dark:bg-black/25 border border-stone-200/70 dark:border-white/10">
                <p
                  className="font-amiri text-stone-900 dark:text-stone-100 leading-[2.2] text-justify"
                  style={{ fontSize: `${hadithFontSize}px` }}
                >
                  {item.arabicText}
                </p>
                <div className="text-xs text-stone-500 dark:text-stone-400 font-mono pt-3 border-t border-stone-200/60 dark:border-white/10 mt-3">
                  تخريج الحديث: {item.source}
                </div>
              </div>

              {/* Expand / Collapse Button for Explanation */}
              <div className="pt-1">
                <button
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  <span>{isExpanded ? 'إخفاء الشرح والفوائد' : 'عرض الشرح والفوائد المستفادة'}</span>
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {/* Explanation & Benefits */}
              {isExpanded && (
                <div className="p-5 rounded-2xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/20 space-y-3 animate-in fade-in duration-200">
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-amber-900 dark:text-amber-300">
                      الشرح والبيان:
                    </h4>
                    <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed font-sans">
                      {item.explanation}
                    </p>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-amber-500/15">
                    <h4 className="text-xs font-bold text-amber-900 dark:text-amber-300">
                      الدروس والفوائد العملية:
                    </h4>
                    <ul className="space-y-1 text-xs sm:text-sm text-stone-700 dark:text-stone-300 list-disc list-inside">
                      {item.keyBenefits.map((benefit, bIdx) => (
                        <li key={bIdx} className="leading-relaxed">
                          {benefit}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Dedication Trigger */}
      {onOpenDedication && (
        <div className="text-center pt-4">
          <button
            onClick={onOpenDedication}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-700 hover:bg-amber-800 text-white font-medium shadow-md transition-all cursor-pointer text-sm"
          >
            <Gift className="w-4 h-4" />
            <span>إهداء ثواب دراسة الأحاديث النبوية للمتوفين</span>
          </button>
        </div>
      )}

    </div>
  );
};
