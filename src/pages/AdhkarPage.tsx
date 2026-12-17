import React, { useState, useMemo } from 'react';
import {
  Sun,
  Moon,
  Sparkles,
  RotateCcw,
  CheckCircle,
  Heart,
  Volume2,
  VolumeX,
  Minus,
  Plus,
  Check,
  Shield,
  ShieldCheck,
  Search,
  BookOpen,
  Copy,
  Compass,
  Flame,
  CloudRain,
  Share2,
  Filter
} from 'lucide-react';
import { ADHKAR_LIST, ADHKAR_CATEGORIES } from '../data/adhkar';
import { HISN_MUSLIM_DATA, HISN_CATEGORIES, HisnDhikr } from '../data/hisnMuslim';
import { recordDedication } from '../services/dedicationService';
import { storageService } from '../services/storageService';
import { floatingSebhaService } from '../services/floatingSebhaService';
import { notificationService } from '../services/notificationService';
import { NotificationSettingsModal } from '../components/NotificationSettingsModal';
import { Star8Rosette, ArabesqueDivider } from '../components/IslamicDecoration';
import { playTasbeehBeadSound, playPeacefulChime } from '../utils/soundEffects';
import { triggerHaptic } from '../utils/haptics';
import { Move, Bell } from 'lucide-react';

interface AdhkarPageProps {
  onOpenDedication: () => void;
}

export const AdhkarPage: React.FC<AdhkarPageProps> = ({ onOpenDedication }) => {
  // Main view toggle: 'daily' (الأذكار الراتبة) vs 'hisn' (موسوعة حصن المسلم)
  const [mainView, setMainView] = useState<'daily' | 'hisn'>('hisn');

  // Daily Adhkar states
  const [activeCategory, setActiveCategory] = useState<string>('morning');
  const [dailyCounts, setDailyCounts] = useState<Record<string, number>>(() => {
    return storageService.get<Record<string, number>>('adhkar_daily_counts', {});
  });

  // Hisn al-Muslim states
  const [hisnCategory, setHisnCategory] = useState<string>('الكل');
  const [hisnSearch, setHisnSearch] = useState<string>('');
  const [hisnCounts, setHisnCounts] = useState<Record<string, number>>(() => {
    return storageService.get<Record<string, number>>('adhkar_hisn_counts', {});
  });

  const [isFloatingActive, setIsFloatingActive] = useState<boolean>(() => floatingSebhaService.isOpen());
  const [showNotificationModal, setShowNotificationModal] = useState<boolean>(false);
  const [adhkarFontSize, setAdhkarFontSize] = useState<number>(() =>
    storageService.getNumber('adhkar_font_size', 22)
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    storageService.get<boolean>('adhkar_sound_enabled', true)
  );
  const [hideCompleted, setHideCompleted] = useState<boolean>(false);

  // Sync counts & preferences to storage
  React.useEffect(() => {
    storageService.set('adhkar_daily_counts', dailyCounts);
  }, [dailyCounts]);

  React.useEffect(() => {
    storageService.set('adhkar_hisn_counts', hisnCounts);
  }, [hisnCounts]);

  React.useEffect(() => {
    storageService.setNumber('adhkar_font_size', adhkarFontSize);
  }, [adhkarFontSize]);

  React.useEffect(() => {
    storageService.set('adhkar_sound_enabled', soundEnabled);
  }, [soundEnabled]);

  React.useEffect(() => {
    return floatingSebhaService.subscribe((open) => {
      setIsFloatingActive(open);
    });
  }, []);

  // Feedback Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // ----------------------------------------------------
  // DAILY ADHKAR LOGIC
  // ----------------------------------------------------
  const currentDailyAdhkar = ADHKAR_LIST.filter((a) => a.category === activeCategory);

  const getDailyRemaining = (id: string, initial: number) => {
    if (dailyCounts[id] === undefined) return initial;
    return dailyCounts[id];
  };

  const handleDailyTap = (id: string, initial: number) => {
    const remaining = getDailyRemaining(id, initial);
    if (remaining > 0) {
      const next = remaining - 1;
      setDailyCounts({ ...dailyCounts, [id]: next });

      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(25);
      }

      if (next === 0) {
        if (soundEnabled) playPeacefulChime();
        showToast('اكتمل هذا الذكر المبارك، تقبل الله منكم');
      } else if (soundEnabled) {
        playTasbeehBeadSound();
      }
    }
  };

  const handleResetDailyCategory = () => {
    const nextCounts = { ...dailyCounts };
    currentDailyAdhkar.forEach((item) => {
      delete nextCounts[item.id];
    });
    setDailyCounts(nextCounts);
    showToast('تم إعادة تعيين عدادات هذه المجموعة');
  };

  const completedDailyCount = currentDailyAdhkar.filter(
    (item) => getDailyRemaining(item.id, item.count) === 0
  ).length;

  const dailyProgressPercent = currentDailyAdhkar.length > 0
    ? (completedDailyCount / currentDailyAdhkar.length) * 100
    : 0;

  // ----------------------------------------------------
  // HISN AL-MUSLIM LOGIC
  // ----------------------------------------------------
  const filteredHisnList = useMemo(() => {
    return HISN_MUSLIM_DATA.filter((item) => {
      const matchesSearch =
        hisnSearch.trim() === '' ||
        item.title.toLowerCase().includes(hisnSearch.toLowerCase()) ||
        item.text.toLowerCase().includes(hisnSearch.toLowerCase()) ||
        (item.occasion && item.occasion.toLowerCase().includes(hisnSearch.toLowerCase())) ||
        item.category.toLowerCase().includes(hisnSearch.toLowerCase());

      if (!matchesSearch) return false;

      if (hisnCategory === 'الكل') return true;
      return item.category === hisnCategory;
    });
  }, [hisnCategory, hisnSearch]);

  const getHisnRemaining = (id: string, initial: number) => {
    if (hisnCounts[id] === undefined) return initial;
    return hisnCounts[id];
  };

  const handleHisnTap = (id: string, initial: number) => {
    const remaining = getHisnRemaining(id, initial);
    if (remaining > 0) {
      const next = remaining - 1;
      setHisnCounts({ ...hisnCounts, [id]: next });

      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(25);
      }

      if (next === 0) {
        if (soundEnabled) playPeacefulChime();
        showToast('تقبل الله ذكرك وطاعتك وحصنك بحصنه المنيع');
      } else if (soundEnabled) {
        playTasbeehBeadSound();
      }
    }
  };

  const handleResetHisnCategory = () => {
    const nextCounts = { ...hisnCounts };
    filteredHisnList.forEach((item) => {
      delete nextCounts[item.id];
    });
    setHisnCounts(nextCounts);
    showToast('تم إعادة ضبط عدادات هذا القسم في حصن المسلم');
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast('تم نسخ الذكر المبارك إلى الحافظة');
  };

  const handleDedicateHisnDhikr = (item: HisnDhikr) => {
    recordDedication('tasbeeh', `ذكر من حصن المسلم: ${item.title}`, 'all', 1, 'ذاكر مستغفر');
    showToast(`تم إهداء ثواب (${item.title}) لأرواحهم الطاهرة`);
  };

  const completedHisnCount = filteredHisnList.filter(
    (item) => getHisnRemaining(item.id, item.count) === 0
  ).length;

  const hisnProgressPercent = filteredHisnList.length > 0
    ? (completedHisnCount / filteredHisnList.length) * 100
    : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-right select-none">
      
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-stone-900/95 text-amber-200 text-xs font-semibold shadow-2xl backdrop-blur-md border border-amber-500/25 animate-in fade-in zoom-in-95 duration-150 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Header Banner */}
      <div className="relative p-6 sm:p-10 rounded-3xl liquid-glass-panel overflow-hidden text-center">
        
        {/* Subtle geometric star watermark */}
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
          <Star8Rosette className="w-[460px] h-[460px] text-amber-900 dark:text-amber-200" />
        </div>

        <div className="relative z-10 max-w-3xl mx-auto space-y-3">
          <div className="text-xs font-semibold text-amber-800 dark:text-[#E6BA56] tracking-wide">
            «أَلا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ»
          </div>

          <h1 className="font-amiri text-3xl sm:text-5xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
            الأذكار النبوية وحصن المسلم
          </h1>

          <p className="font-amiri text-base sm:text-lg text-stone-600 dark:text-stone-300 leading-relaxed max-w-2xl mx-auto">
            موسوعة جامعة للأذكار اليومية من كتاب <strong className="text-amber-900 dark:text-amber-400">«حصن المسلم من أذكار الكتاب والسنة»</strong> وأوراد الصباح والمساء والصلوات مع عدادات تفاعلية ميسرة.
          </p>

          {/* Quick Action Controls (Floating Sebha, Notifications, Sound, Font Size) */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                const next = floatingSebhaService.toggle();
                setIsFloatingActive(next);
                showToast(next ? 'تم تفعيل السبحة العائمة' : 'تم إغلاق السبحة العائمة');
              }}
              className={`px-3.5 min-h-[40px] rounded-full flex items-center gap-1.5 font-bold transition-all cursor-pointer native-tap ${
                isFloatingActive
                  ? 'dmda-gold-gradient text-white shadow-md'
                  : 'apple-glass-orb text-amber-900 dark:text-[#FCE7A8]'
              }`}
            >
              <Move className="w-3.5 h-3.5" />
              <span>{isFloatingActive ? 'السبحة العائمة مفعّلة' : 'السبحة العائمة'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShowNotificationModal(true);
              }}
              className="px-3.5 min-h-[40px] rounded-full apple-glass-orb text-stone-700 dark:text-[#F5EFE2] hover:text-amber-900 dark:hover:text-[#FCE7A8] flex items-center gap-1.5 font-semibold cursor-pointer native-tap"
            >
              <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-[#E6BA56]" />
              <span>تنبيهات الأذكار</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setSoundEnabled((prev) => {
                  const next = !prev;
                  showToast(next ? 'تم تفعيل صوت التسبيح الهادئ' : 'تم كتم صوت التسبيح');
                  return next;
                });
              }}
              className={`px-3.5 min-h-[40px] rounded-full flex items-center gap-1.5 font-semibold transition cursor-pointer native-tap ${
                soundEnabled
                  ? 'bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-500/35 text-emerald-800 dark:text-emerald-300'
                  : 'apple-glass-orb text-stone-500 dark:text-stone-400'
              }`}
              title={soundEnabled ? 'كتم صوت العداد' : 'تفعيل صوت العداد'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? 'صوت العداد' : 'صامت'}</span>
            </button>

            <div className="inline-flex items-center gap-1 px-2 min-h-[40px] rounded-full liquid-glass-track">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setAdhkarFontSize((s) => Math.max(16, s - 2));
                }}
                className="p-1.5 rounded-full hover:bg-white/70 dark:hover:bg-white/10 text-stone-600 dark:text-stone-300 cursor-pointer"
                title="تصغير الخط"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono font-bold text-amber-800 dark:text-[#F5D37B] px-1.5 tabular-nums">
                {adhkarFontSize}
              </span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setAdhkarFontSize((s) => Math.min(34, s + 2));
                }}
                className="p-1.5 rounded-full hover:bg-white/70 dark:hover:bg-white/10 text-stone-600 dark:text-stone-300 cursor-pointer"
                title="تكبير الخط"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Apple Liquid Glass Section Switcher Tabs */}
          <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-2xl liquid-glass-track mt-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setMainView('hisn');
              }}
              className={`flex items-center gap-2 px-4 sm:px-5 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer native-tap ${
                mainView === 'hisn'
                  ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8]'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className={`w-4 h-4 ${mainView === 'hisn' ? 'text-amber-700 dark:text-[#E6BA56]' : 'text-amber-600/80'}`} />
              <span>موسوعة حصن المسلم</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setMainView('daily');
              }}
              className={`flex items-center gap-2 px-4 sm:px-5 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer native-tap ${
                mainView === 'daily'
                  ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8]'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <Sun className={`w-4 h-4 ${mainView === 'daily' ? 'text-amber-700 dark:text-[#E6BA56]' : 'text-amber-600/80'}`} />
              <span>أذكار الصباح والمساء واليوم</span>
            </button>
          </div>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* SECTION 1: HISN AL-MUSLIM (حصن المسلم)                                     */}
      {/* ========================================================================= */}
      {mainView === 'hisn' && (
        <div className="space-y-6">
          
          {/* Search & Topic Filters */}
          <div className="p-4 sm:p-5 rounded-3xl liquid-glass-panel space-y-4">
            
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={hisnSearch}
                onChange={(e) => setHisnSearch(e.target.value)}
                placeholder="ابحث في أدعية حصن المسلم: السفر، المطر، الوضوء، الكرب، المقابر، الطعام..."
                className="w-full pr-10 pl-4 py-2.5 text-xs sm:text-sm rounded-2xl bg-white/80 dark:bg-black/25 border border-stone-200/80 dark:border-white/12 focus:outline-hidden focus:border-amber-600 text-stone-900 dark:text-[#FAF6EC]"
              />
            </div>

            {/* Topic Filter Buttons */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {HISN_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setHisnCategory(cat);
                  }}
                  className={`px-3.5 min-h-[38px] rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer native-tap ${
                    hisnCategory === cat
                      ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                      : 'bg-white/60 dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

          </div>

          {/* Progress & Focus Filter Strip */}
          <div className="p-4 rounded-2xl liquid-glass-panel flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="text-xs font-medium text-stone-700 dark:text-stone-300 tabular-nums">
                الأذكار المنجزة: <strong className="text-amber-800 dark:text-[#E6BA56] font-mono text-sm">{completedHisnCount}</strong> من {filteredHisnList.length}
              </div>
              <div className="w-24 sm:w-44 bg-stone-200/70 dark:bg-white/10 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-l from-amber-500 to-emerald-600 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${hisnProgressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setHideCompleted((prev) => !prev)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                  hideCompleted
                    ? 'bg-emerald-800 text-white border-emerald-700'
                    : 'border-stone-200/80 dark:border-white/12 text-stone-600 dark:text-stone-300 hover:border-amber-400'
                }`}
              >
                <Filter className="w-3 h-3" />
                <span>{hideCompleted ? 'إظهار الكل' : 'إخفاء المنجز'}</span>
              </button>

              <button
                onClick={handleResetHisnCategory}
                className="flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-amber-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط</span>
              </button>
            </div>
          </div>

          {/* Empty State */}
          {filteredHisnList.length === 0 ? (
            <div className="py-16 text-center rounded-3xl liquid-glass-panel space-y-3">
              <Shield className="w-10 h-10 text-stone-300 dark:text-stone-600 mx-auto" />
              <div className="font-amiri text-lg font-bold text-stone-700 dark:text-stone-300">
                لا توجد نتائج مطابقة لبحثك
              </div>
              <p className="text-xs text-stone-500">
                جرب البحث بكلمة أخرى مثل: (المنزل، الوضوء، الاستيقاظ، الكرب، السفر).
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredHisnList
                .filter((item) => !hideCompleted || getHisnRemaining(item.id, item.count) > 0)
                .map((item) => {
                const remaining = getHisnRemaining(item.id, item.count);
                const isDone = remaining === 0;
                const itemPct = item.count > 0 ? Math.round(((item.count - remaining) / item.count) * 100) : 100;

                return (
                  <div
                    key={item.id}
                    className={`p-5 sm:p-6 rounded-3xl transition-all duration-200 text-right relative overflow-hidden ${
                      isDone
                        ? 'bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-400/50 dark:border-emerald-700/60'
                        : 'dmda-glass-card'
                    }`}
                  >
                    {/* Subtle per-card completion hairline */}
                    <div className="absolute top-0 inset-x-0 h-1 bg-stone-200/40 dark:bg-white/5">
                      <div
                        className="h-full bg-gradient-to-l from-amber-500 to-emerald-600 transition-all duration-300"
                        style={{ width: `${itemPct}%` }}
                      />
                    </div>

                    {/* Top Row: Clean Unboxed Editorial Metadata */}
                    <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap text-xs text-stone-500 dark:text-stone-400">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-amber-800 dark:text-[#E6BA56]">
                          {item.category}
                        </span>
                        {item.occasion && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.occasion}</span>
                          </>
                        )}
                      </div>

                      <span className="text-[11px] text-stone-400 font-mono">
                        {item.reference}
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="font-amiri text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 mb-3">
                      {item.title}
                    </h3>

                    {/* Arabic Dhikr Text */}
                    <div className="p-4 rounded-2xl bg-amber-50/30 dark:bg-[#071510]/80 border border-amber-200/40 dark:border-amber-500/15 mb-4 selection:bg-amber-100">
                      <p
                        className="font-amiri text-stone-900 dark:text-stone-100 leading-[2.3] select-text"
                        style={{ fontSize: `${adhkarFontSize}px` }}
                      >
                        «{item.text}»
                      </p>
                    </div>

                    {/* Virtue Box if present */}
                    {item.virtue && (
                      <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#0F271E]/60 border border-stone-200/60 dark:border-amber-500/15 text-xs text-stone-600 dark:text-stone-300 mb-4 leading-relaxed font-amiri">
                        <strong className="text-amber-900 dark:text-amber-400 font-bold">الفضل النبوي:</strong> {item.virtue}
                      </div>
                    )}

                    {/* Card Footer Toolbar */}
                    <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2 flex-wrap">
                      
                      {/* Secondary Actions (Copy & Dedicate) */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyText(item.text)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs transition-colors cursor-pointer"
                          title="نسخ نص الذكر"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">نسخ</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDedicateHisnDhikr(item)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-stone-800 hover:bg-amber-100/70 text-amber-900 dark:text-amber-300 text-xs font-semibold transition-all cursor-pointer"
                          title="إهداء ثواب هذا الذكر للمتوفين"
                        >
                          <Heart className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                          <span className="hidden sm:inline">إهداء ثوابه</span>
                        </button>
                      </div>

                      {/* Main Interactive Tap Counter */}
                      <button
                        type="button"
                        onClick={() => handleHisnTap(item.id, item.count)}
                        disabled={isDone}
                        className={`px-5 sm:px-6 py-2 rounded-xl font-bold transition-all flex items-center gap-2 cursor-pointer active:scale-95 ${
                          isDone
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 cursor-default'
                            : 'bg-amber-800 hover:bg-amber-900 text-white shadow-xs'
                        }`}
                      >
                        {isDone ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-xs">تم الإنجاز</span>
                          </>
                        ) : (
                          <>
                            <span className="text-xs">اضغط للعد</span>
                            <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center font-mono text-sm">
                              {remaining}
                            </span>
                          </>
                        )}
                      </button>

                    </div>

                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 2: DAILY REGULAR ADHKAR (أذكار الصباح والمساء وما بعد الصلاة)      */}
      {/* ========================================================================= */}
      {mainView === 'daily' && (
        <div className="space-y-6">
          
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-2 p-2 rounded-3xl liquid-glass-panel max-w-3xl mx-auto">
            {ADHKAR_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`py-2 px-3 sm:px-4 rounded-xl text-xs font-semibold transition-all cursor-pointer text-center ${
                    isActive
                      ? 'bg-emerald-800 dark:bg-amber-600 text-white dark:text-stone-950 shadow-xs font-bold'
                      : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100/80 dark:hover:bg-white/8'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>

          {/* Progress & Reset Strip */}
          <div className="p-4 rounded-2xl liquid-glass-panel flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="text-xs font-medium text-stone-700 dark:text-stone-300 tabular-nums">
                الإنجاز: <strong className="text-amber-800 dark:text-[#E6BA56] font-mono text-sm">{completedDailyCount}</strong> من {currentDailyAdhkar.length}
              </div>
              <div className="w-24 sm:w-40 bg-stone-200/70 dark:bg-white/10 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-l from-amber-500 to-emerald-600 h-full transition-all duration-300"
                  style={{ width: `${dailyProgressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setHideCompleted((prev) => !prev)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                  hideCompleted
                    ? 'bg-emerald-800 text-white border-emerald-700'
                    : 'border-stone-200/80 dark:border-white/12 text-stone-600 dark:text-stone-300 hover:border-amber-400'
                }`}
              >
                <Filter className="w-3 h-3" />
                <span>{hideCompleted ? 'إظهار الكل' : 'إخفاء المنجز'}</span>
              </button>

              <button
                onClick={handleResetDailyCategory}
                className="flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-amber-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط</span>
              </button>
            </div>
          </div>

          {/* Complete Batch Dedication Card */}
          {completedDailyCount === currentDailyAdhkar.length && currentDailyAdhkar.length > 0 && (
            <div className="p-6 rounded-2xl bg-emerald-50/85 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/60 text-emerald-950 dark:text-emerald-200 text-center space-y-3 animate-fade-scale">
              <CheckCircle className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h3 className="font-amiri text-2xl font-bold">
                هنيئاً لكم إتمام هذه الأذكار المباركة!
              </h3>
              <p className="font-amiri text-sm max-w-md mx-auto text-emerald-800 dark:text-emerald-300">
                أهدِ ثواب هذا الورد الطيب لأرواح عمامك الأربعة: رمضان، الشهاوي، الشافعي، وأحمد رحمهم الله جميعاً.
              </p>
              <button
                onClick={() => {
                  recordDedication('tasbeeh', `إتمام أذكار ${activeCategory}`, 'all', currentDailyAdhkar.length * 3);
                  showToast('تم تسجيل إهداء الثواب، تقبل الله منكم');
                }}
                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-2"
              >
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>إهداء ثواب الورد الآن</span>
              </button>
            </div>
          )}

          {/* Daily Adhkar Cards List */}
          <div className="space-y-4">
            {currentDailyAdhkar
              .filter((item) => !hideCompleted || getDailyRemaining(item.id, item.count) > 0)
              .map((item, index) => {
              const remaining = getDailyRemaining(item.id, item.count);
              const isDone = remaining === 0;
              const itemPct = item.count > 0 ? Math.round(((item.count - remaining) / item.count) * 100) : 100;

              return (
                <div
                  key={item.id}
                  className={`p-6 rounded-3xl transition-all text-right relative overflow-hidden ${
                    isDone
                      ? 'bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-400/50 dark:border-emerald-700/60'
                      : 'dmda-glass-card'
                  }`}
                >
                  <div className="absolute top-0 inset-x-0 h-1 bg-stone-200/40 dark:bg-white/5">
                    <div
                      className="h-full bg-gradient-to-l from-amber-500 to-emerald-600 transition-all duration-300"
                      style={{ width: `${itemPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 tabular-nums">
                      الذكر {index + 1}
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400 font-mono">
                      {item.reference}
                    </span>
                  </div>

                  {/* Text */}
                  <p
                    className="font-amiri text-stone-900 dark:text-stone-100 leading-[2.2] mb-4 selection:bg-amber-100"
                    style={{ fontSize: `${adhkarFontSize}px` }}
                  >
                    {item.text}
                  </p>

                  {/* Virtue if present */}
                  {item.virtue && (
                    <div className="p-3 rounded-xl bg-[#FAF9F5] dark:bg-[#0F271E]/60 border border-stone-100 dark:border-amber-500/15 text-xs text-stone-600 dark:text-stone-300 mb-5 leading-relaxed font-amiri">
                      <strong className="text-amber-900 dark:text-amber-400">الفضل:</strong> {item.virtue}
                    </div>
                  )}

                  {/* Counter interaction bar */}
                  <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
                    <div className="text-xs text-stone-500">
                      التكرار المطلوب: <strong className="text-stone-800 dark:text-stone-200 font-mono">{item.count}</strong>
                    </div>

                    <button
                      onClick={() => handleDailyTap(item.id, item.count)}
                      disabled={isDone}
                      className={`px-6 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 cursor-pointer active:scale-95 ${
                        isDone
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 cursor-default'
                          : 'bg-amber-800 hover:bg-amber-900 text-white shadow-xs'
                      }`}
                    >
                      {isDone ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                          <span className="text-xs">تم الإنجاز</span>
                        </>
                      ) : (
                        <>
                          <span className="text-xs">اضغط للعد</span>
                          <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center font-mono text-sm">
                            {remaining}
                          </span>
                        </>
                      )}
                    </button>
                  </div>

                </div>
              );
            })}
          </div>

        </div>
      )}

      <ArabesqueDivider />

      {/* Notification Settings Modal */}
      <NotificationSettingsModal
        isOpen={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
      />

    </div>
  );
};
