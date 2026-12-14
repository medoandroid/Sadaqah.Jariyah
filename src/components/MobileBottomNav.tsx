import React, { useState, useEffect } from 'react';
import {
  Home,
  BookOpen,
  BookMarked,
  Headphones,
  Heart,
  Disc,
  Users,
  LayoutGrid,
  X,
  Clock,
  ShieldCheck,
  Sparkles,
  Award,
  Edit3,
  Gift,
  Moon,
  Tv,
  Sun,
  Eye,
  ArrowUpLeft
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { metricsService, ProjectMetrics } from '../services/metricsService';

interface MobileBottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ activeTab, setActiveTab }) => {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const { isDarkMode, toggleDarkMode } = useTheme();
  const [metrics, setMetrics] = useState<ProjectMetrics>(() => metricsService.getMetrics());

  useEffect(() => {
    return metricsService.subscribe(setMetrics);
  }, []);

  // Lock body scroll and listen for Escape while the sheet is open
  useEffect(() => {
    if (!isMoreOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMoreOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isMoreOpen]);

  // Spacious 4 core tabs + 1 "الأقسام" tab = 5 comfortable touch targets
  const mainTabs = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'quran', label: 'القرآن', icon: BookOpen },
    { id: 'mushaf', label: 'المصحف', icon: BookMarked },
    { id: 'tasbeeh', label: 'السبحة', icon: Disc },
  ];

  // Exact 4 + 4 + 4 balanced 2x2 groups (zero orphan cards) + Haramain featured banner on top
  const groupedMoreTabs = [
    {
      title: 'القرآن والعبادات اليومية',
      items: [
        { id: 'recitations', label: 'التلاوات الخاشعة', icon: Headphones, desc: 'كبار القراء والقوائم' },
        { id: 'khatmah', label: 'الختمة القرآنية', icon: Award, desc: '٣٠ جزءاً مهداة' },
        { id: 'prayer', label: 'مواقيت الصلاة', icon: Clock, desc: 'الأذان واتجاه القبلة' },
        { id: 'adhkar', label: 'أذكار المسلم', icon: Moon, desc: 'حصن المسلم اليومي' },
      ],
    },
    {
      title: 'السنن والتحصين',
      items: [
        { id: 'ruqyah', label: 'الرقية الشرعية', icon: ShieldCheck, desc: 'آيات وأدعية الشفاء' },
        { id: 'hadith', label: 'الأربعون النووية', icon: BookOpen, desc: 'الأحاديث والشرح' },
        { id: 'asma', label: 'أسماء الله الحسنى', icon: Sparkles, desc: '٩٩ اسماً ومعانيها' },
        { id: 'duas', label: 'الأدعية المأثورة', icon: Heart, desc: 'للمتوفين والمغفرة' },
      ],
    },
    {
      title: 'الدعاء والوفاء',
      items: [
        { id: 'personalDua', label: 'أدعيتي الخاصة', icon: Edit3, desc: 'مناجاتك المحفوظة' },
        { id: 'persons', label: 'عن الأعمام الكرام', icon: Users, desc: 'سيرتهم والدعاء لهم' },
        { id: 'dedications', label: 'سجل الإهداءات', icon: Gift, desc: 'توثيق الأعمال الصالحة' },
        { id: 'owner_sadaqah', label: 'صدقة صاحب المنصة', icon: Sparkles, desc: 'دعوة طيبة وجارية' },
      ],
    },
  ];

  const isMoreActive =
    activeTab === 'haramain' ||
    groupedMoreTabs.some((g) => g.items.some((t) => t.id === activeTab));

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    setIsMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Apple Liquid Glass Sections Bottom Sheet (Flex-bounded, zero clipping, zero text crush) */}
      {isMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#030D09]/70 backdrop-blur-md flex items-end justify-center p-2.5 sm:p-4"
          onClick={() => setIsMoreOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="أقسام المنصة المباركة"
          dir="rtl"
        >
          <div
            className="w-full max-w-md max-h-[84dvh] flex flex-col overflow-hidden liquid-glass-panel rounded-[28px] text-right animate-fade-scale"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Fixed Top Drag Handle & Header */}
            <div className="shrink-0 px-4 pt-3 pb-3.5 border-b border-stone-200/75 dark:border-white/10">
              <div className="w-10 h-1 rounded-full bg-stone-400/40 dark:bg-white/20 mx-auto mb-3" />

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-amiri text-lg font-bold text-stone-900 dark:text-stone-100 leading-tight truncate">
                    أقسام المنصة المباركة
                  </h2>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate mt-0.5">
                    اختر القسم للانتقال المباشر
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className="h-9 px-3 rounded-full apple-glass-orb text-xs font-semibold text-stone-700 dark:text-[#E6BA56] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {isDarkMode ? <Sun className="w-3.5 h-3.5 shrink-0" /> : <Moon className="w-3.5 h-3.5 shrink-0" />}
                    <span>{isDarkMode ? 'نهاري' : 'ليلي'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMoreOpen(false)}
                    className="w-9 h-9 rounded-full apple-glass-orb text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="إغلاق قائمة الأقسام"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Body (Proper flex-1 min-h-0 overscroll-contain) */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-4 scrollbar-none">
              {/* Full-Width Featured Live Haramain Banner */}
              <button
                type="button"
                onClick={() => handleSelectTab('haramain')}
                className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-right transition-all cursor-pointer ${
                  activeTab === 'haramain'
                    ? 'bg-gradient-to-l from-emerald-900 to-[#061812] text-white border-amber-400/55 shadow-md'
                    : 'bg-gradient-to-l from-emerald-950/92 to-[#071D15] text-white border-white/15 hover:border-amber-400/45'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-400/35 flex items-center justify-center text-red-400 shrink-0">
                    <Tv className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-white truncate">
                        بث الحرمين الشريفين
                      </span>
                      <span className="relative flex h-2 w-2 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                      </span>
                    </div>
                    <span className="text-[11px] text-emerald-100/80 block truncate mt-0.5">
                      مكة المكرمة والمدينة المنورة · بث حي ٢٤/٧
                    </span>
                  </div>
                </div>
                <ArrowUpLeft className="w-4 h-4 text-[#E6BA56] shrink-0" />
              </button>

              {/* Exact 2x2 Balanced Section Grids (Vertical-stack tiles for full text room) */}
              {groupedMoreTabs.map((group) => (
                <div key={group.title} className="space-y-2">
                  <div className="text-[11px] font-bold text-amber-800 dark:text-[#E6BA56] px-1">
                    {group.title}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {group.items.map((tab) => {
                      const Icon = tab.icon;
                      const isCurrent = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => handleSelectTab(tab.id)}
                          className={`w-full min-w-0 p-3 rounded-2xl text-right transition-all flex flex-col items-start justify-between gap-2 cursor-pointer min-h-[86px] ${
                            isCurrent
                              ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8]'
                              : 'bg-white/70 dark:bg-white/[0.045] border border-stone-200/75 dark:border-white/10 text-stone-900 dark:text-stone-100 hover:bg-white dark:hover:bg-white/[0.08]'
                          }`}
                        >
                          <div className="w-8 h-8 rounded-xl bg-amber-500/14 dark:bg-white/[0.08] flex items-center justify-center text-amber-800 dark:text-[#E6BA56] shrink-0">
                            <Icon className="w-4 h-4 stroke-[2]" />
                          </div>
                          <div className="w-full min-w-0">
                            <span className="text-xs font-bold leading-snug block truncate">
                              {tab.label}
                            </span>
                            <span className="text-[10px] text-stone-500 dark:text-stone-400 block truncate mt-0.5">
                              {tab.desc}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Compact Live Impact Footer Strip */}
            <div className="shrink-0 px-4 py-2.5 border-t border-stone-200/75 dark:border-white/10 bg-white/40 dark:bg-black/20 flex items-center justify-between gap-2 text-[11px] text-stone-600 dark:text-stone-300 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Eye className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56]" />
                  <strong className="tabular-nums text-stone-900 dark:text-stone-100">{metrics.views}</strong>
                  <span>زيارة</span>
                </span>
                <span className="text-stone-300 dark:text-stone-600" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Heart className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <strong className="tabular-nums text-stone-900 dark:text-stone-100">{metrics.dedications}</strong>
                  <span>إهداء</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSelectTab('dedications')}
                className="text-amber-800 dark:text-[#E6BA56] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                سجل الأثر
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Apple iOS 26 Floating Liquid Glass 5-Tab Capsule Dock */}
      <nav
        aria-label="التنقل السفلي"
        className="lg:hidden fixed bottom-2.5 inset-x-3 z-40 max-w-md mx-auto pointer-events-none pb-[env(safe-area-inset-bottom)]"
      >
        <div className="pointer-events-auto relative rounded-full liquid-glass-nav p-1.5">
          {/* Specular Top Glass Edge */}
          <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/95 dark:via-white/30 to-transparent pointer-events-none" />

          <div className="grid grid-cols-5 gap-1 items-center">
            {mainTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-full transition-all duration-200 cursor-pointer relative min-h-[46px] ${
                    isActive
                      ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                      : 'text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] mb-0.5 transition-transform ${
                      isActive
                        ? 'stroke-[2.3px] text-amber-700 dark:text-[#E6BA56] scale-105'
                        : 'stroke-[1.8px]'
                    }`}
                  />
                  <span className="text-[10px] leading-tight whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}

            {/* Sections Sheet Trigger */}
            <button
              type="button"
              onClick={() => setIsMoreOpen((prev) => !prev)}
              className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-full transition-all duration-200 cursor-pointer relative min-h-[46px] ${
                isMoreActive || isMoreOpen
                  ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white'
              }`}
              aria-expanded={isMoreOpen}
            >
              <LayoutGrid
                className={`w-[18px] h-[18px] mb-0.5 transition-transform ${
                  isMoreActive || isMoreOpen
                    ? 'stroke-[2.3px] text-amber-700 dark:text-[#E6BA56] scale-105'
                    : 'stroke-[1.8px]'
                }`}
              />
              <span className="text-[10px] leading-tight whitespace-nowrap">
                الأقسام
              </span>
            </button>
          </div>
        </div>
      </nav>
    </>
  );
};
