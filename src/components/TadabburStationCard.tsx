import React, { useState } from 'react';
import {
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  BookOpen,
  Volume2,
  Heart,
  Share2,
  Lightbulb,
  Compass
} from 'lucide-react';
import {
  TadabburItem,
  TADABBUR_ITEMS,
  getDailyTadabbur,
  getRandomTadabbur,
} from '../data/tadabburData';
import { playPeacefulChime, playTasbeehBeadSound } from '../utils/soundEffects';
import { useAudio } from '../context/AudioContext';

interface TadabburStationCardProps {
  onSelectSurah: (surahNumber: number) => void;
  onOpenMushaf?: () => void;
  showToast?: (msg: string) => void;
}

export const TadabburStationCard: React.FC<TadabburStationCardProps> = ({
  onSelectSurah,
  showToast,
}) => {
  const [currentTadabbur, setCurrentTadabbur] = useState<TadabburItem>(() => getDailyTadabbur());
  const [isRandomMode, setIsRandomMode] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [copied, setCopied] = useState<boolean>(false);
  const { playSurah } = useAudio();

  const handleNextRandom = () => {
    playTasbeehBeadSound();
    setIsRandomMode(true);
    let next: TadabburItem;
    if (selectedCategory !== 'all') {
      const filtered = TADABBUR_ITEMS.filter(
        (i) => i.category === selectedCategory && i.id !== currentTadabbur.id
      );
      next =
        filtered.length > 0
          ? filtered[Math.floor(Math.random() * filtered.length)]
          : getRandomTadabbur(currentTadabbur.id);
    } else {
      next = getRandomTadabbur(currentTadabbur.id);
    }
    setCurrentTadabbur(next);
    showToast?.('تم استدعاء ومضة تدبر جديدة');
  };

  const handleResetToDaily = () => {
    playPeacefulChime();
    setIsRandomMode(false);
    setSelectedCategory('all');
    setCurrentTadabbur(getDailyTadabbur());
    showToast?.('العودة إلى آية ومحطة تدبر اليوم');
  };

  const handleCategoryFilter = (catKey: string) => {
    playTasbeehBeadSound();
    setSelectedCategory(catKey);
    if (catKey === 'all') {
      setCurrentTadabbur(getRandomTadabbur(currentTadabbur.id));
    } else {
      const match = TADABBUR_ITEMS.filter((i) => i.category === catKey);
      if (match.length > 0) {
        setCurrentTadabbur(match[Math.floor(Math.random() * match.length)]);
      }
    }
    setIsRandomMode(true);
  };

  const handleCopy = () => {
    const textToCopy = `﴿${currentTadabbur.text}﴾\n[سورة ${currentTadabbur.surahName} : الآية ${currentTadabbur.ayahNumber}]\n\nومضة تدبر:\n${currentTadabbur.tadabbur}\n\nأثر وتطبيق في يومك:\n${currentTadabbur.action}\n\nدعاء مستنبط:\n${currentTadabbur.supplication}\n\n- منصة صدقة جارية`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    showToast?.('تم نسخ الآية والتدبر للمشاركة');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareTadabbur = async () => {
    const textToShare = `﴿${currentTadabbur.text}﴾\n[سورة ${currentTadabbur.surahName} : الآية ${currentTadabbur.ayahNumber}]\n\nومضة تدبر:\n${currentTadabbur.tadabbur}\n\nتطبيق عملي:\n${currentTadabbur.action}\n\n- صدقة جارية`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `تدبر سورة ${currentTadabbur.surahName}`,
          text: textToShare,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(textToShare);
      showToast?.('تم نسخ التدبر جاهزاً للمشاركة');
    } catch {
      showToast?.('تعذر النسخ التلقائي، يمكنك تحديد النص يدوياً');
    }
  };

  const categories = [
    { key: 'all', label: 'كل الموضوعات' },
    { key: 'peace', label: 'السكينة والطمأنينة' },
    { key: 'relief', label: 'تفريج الكروب' },
    { key: 'hope', label: 'الأمل والرضا' },
    { key: 'parents', label: 'بر الوالدين والوفاء' },
    { key: 'gratitude', label: 'الشكر والزيادة' },
    { key: 'forgiveness', label: 'المغفرة والرحمة' },
  ];

  return (
    <div className="relative overflow-hidden rounded-[28px] liquid-glass-panel p-5 sm:p-8 space-y-6 text-right">
      {/* Top Header Strip */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-stone-200/70 dark:border-white/10 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-800 dark:text-[#E6BA56]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isRandomMode ? 'ومضة تدبر مختارة' : 'آية ومحطة تدبر اليوم'}</span>
            </span>
            <span className="text-stone-300 dark:text-stone-600" aria-hidden="true">·</span>
            <span className="font-semibold text-stone-700 dark:text-stone-200">
              سورة {currentTadabbur.surahName} (الآية {currentTadabbur.ayahNumber})
            </span>
            <span className="text-stone-300 dark:text-stone-600" aria-hidden="true">·</span>
            <span className="text-stone-500 dark:text-stone-400 font-medium">
              {currentTadabbur.categoryLabel}
            </span>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            تأملات قرآنية وتطبيق عملي في يومك مع دعاء مستنبط من الآية
          </p>
        </div>

        {/* Rotation & Mode Controls */}
        <div className="flex items-center gap-2 shrink-0 self-stretch sm:self-auto justify-end">
          {isRandomMode && (
            <button
              onClick={handleResetToDaily}
              className="px-3.5 py-2 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              title="العودة لآية اليوم"
            >
              آية اليوم
            </button>
          )}

          <button
            onClick={handleNextRandom}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-950 hover:bg-emerald-900 dark:bg-white/12 dark:hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer active:scale-95 shadow-xs whitespace-nowrap"
            title="اختيار آية أخرى من أكثر من ٤٠ آية مختارة"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#E6BA56]" />
            <span>آية وتدبر آخر</span>
          </button>
        </div>
      </div>

      {/* Interactive Category Segmented Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {categories.map((c) => {
          const isSelected = selectedCategory === c.key;
          return (
            <button
              key={c.key}
              onClick={() => handleCategoryFilter(c.key)}
              className={`px-3.5 py-1.5 rounded-full shrink-0 transition-all cursor-pointer font-medium text-xs whitespace-nowrap ${
                isSelected
                  ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                  : 'bg-stone-100/75 dark:bg-white/[0.04] text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-white/[0.08] border border-transparent'
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Quranic Ayah Display */}
      <div className="py-6 px-4 sm:px-8 rounded-3xl bg-white/75 dark:bg-[#05140F]/75 border border-stone-200/70 dark:border-white/10 relative">
        <p className="font-amiri text-2xl sm:text-3xl lg:text-4xl font-bold text-stone-900 dark:text-[#FAF7F0] leading-[2.1] text-center">
          ﴿{currentTadabbur.text}﴾
        </p>
      </div>

      {/* Insight & Practical Action (Clean hairline split without nested heavy boxes) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-[#E6BA56]">
            <Lightbulb className="w-4 h-4 shrink-0" />
            <span>ومضة وتأمل إيماني</span>
          </div>
          <p className="font-sans text-sm sm:text-[15px] text-stone-800 dark:text-stone-200 leading-relaxed">
            {currentTadabbur.tadabbur}
          </p>
        </div>

        <div className="space-y-2 md:border-r md:border-stone-200/70 md:dark:border-white/10 md:pr-6">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-400">
            <Compass className="w-4 h-4 shrink-0" />
            <span>أثر وتطبيق عملي في يومك</span>
          </div>
          <p className="font-sans text-sm sm:text-[15px] text-stone-800 dark:text-stone-200 leading-relaxed">
            {currentTadabbur.action}
          </p>
        </div>
      </div>

      {/* Supplication Snippet */}
      {currentTadabbur.supplication && (
        <div className="pt-4 border-t border-stone-200/70 dark:border-white/10 flex items-start gap-2.5">
          <Heart className="w-4 h-4 text-amber-700 dark:text-[#E6BA56] shrink-0 mt-1" />
          <div className="min-w-0">
            <span className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-0.5">
              دعاء مستنبط من أنوار الآية
            </span>
            <p className="font-amiri text-base sm:text-lg leading-relaxed text-amber-950 dark:text-[#FCE7A8]">
              «{currentTadabbur.supplication}»
            </p>
          </div>
        </div>
      )}

      {/* Bottom Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-stone-200/70 dark:border-white/10 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 font-semibold cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'تم النسخ' : 'نسخ التدبر'}</span>
          </button>

          <button
            onClick={handleShareTadabbur}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full apple-glass-orb text-emerald-800 dark:text-emerald-300 font-semibold cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>مشاركة</span>
          </button>

          <button
            onClick={() => onSelectSurah(currentTadabbur.surahNumber)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full apple-glass-orb text-amber-900 dark:text-[#E6BA56] font-semibold cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>قراءة سورة {currentTadabbur.surahName}</span>
          </button>
        </div>

        <button
          onClick={() => playSurah(currentTadabbur.surahNumber)}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full dmda-gold-gradient hover:brightness-110 text-white font-bold transition-all cursor-pointer shadow-xs dmda-tactile-btn whitespace-nowrap"
        >
          <Volume2 className="w-4 h-4 text-amber-100" />
          <span>استماع للسورة كاملة</span>
        </button>
      </div>
    </div>
  );
};
