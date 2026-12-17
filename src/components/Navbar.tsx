import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
  BookOpen,
  BookMarked,
  Headphones,
  Heart,
  Moon,
  Disc,
  Sparkles,
  Award,
  Users,
  Gift,
  Search,
  Volume2,
  Edit3,
  Wifi,
  WifiOff,
  Clock,
  FileJson,
  ShieldCheck,
  Tv,
  Menu,
  X,
  ChevronDown,
  LayoutGrid,
  Sun,
  ArrowUpLeft,
  Bell
} from 'lucide-react';
import { useAudio } from '../context/AudioContext';
import { useTheme } from '../context/ThemeContext';
import { userProfileService, UserProfile } from '../services/userProfileService';
import { useOfflineSync } from '../hooks/useOfflineSync';
import { BrandLogo } from './BrandLogo';
import type { NotificationsHubTab } from './NotificationSettingsModal';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenSearch: () => void;
  onOpenDedication: () => void;
  onOpenProfile?: () => void;
  onOpenOfflineManager?: () => void;
  onOpenPrayerTimes?: () => void;
  onOpenNotifications?: (tab?: NotificationsHubTab) => void;
  onOpenBackup?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenSearch,
  onOpenDedication,
  onOpenProfile,
  onOpenOfflineManager,
  onOpenPrayerTimes,
  onOpenNotifications,
  onOpenBackup,
}) => {
  const { isPlaying, currentSurah, currentRadio } = useAudio();
  const { isDarkMode, toggleDarkMode } = useTheme();
  const { isOnline, isFullyOfflineReady } = useOfflineSync();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(userProfileService.getProfile());
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    return userProfileService.subscribe((updated) => {
      setProfile(updated);
    });
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 14);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMoreOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleNavClick = (tabId: string) => {
    setActiveTab(tabId);
    setIsMobileMenuOpen(false);
    setIsMoreOpen(false);
  };

  // Clean 5-item primary segmented rail aligned with mobile bottom dock
  const primaryLinks = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'quran', label: 'القرآن', icon: BookOpen },
    { id: 'recitations', label: 'التلاوات', icon: Headphones },
    { id: 'adhkar', label: 'الأذكار', icon: Moon },
    { id: 'prayer', label: 'المواقيت', icon: Clock },
  ];

  const megaGroups = [
    {
      title: 'القرآن والبث المباشر',
      items: [
        { id: 'mushaf', label: 'المصحف المصور (الورقي)', desc: 'مصحف المدينة بـ ٦٠٤ صفحة وتقليب واقعي', icon: BookMarked },
        { id: 'khatmah', label: 'ختمة القرآن', desc: '٣٠ جزءاً مهداة ومتتابعة', icon: Award },
        { id: 'haramain', label: 'بث الحرمين المباشر', desc: 'مكة والمدينة بث حي ٢٤/٧', icon: Tv, isLive: true },
        { id: 'tasbeeh', label: 'السبحة الإلكترونية', desc: 'عداد تفاعلي وأذكار يومية', icon: Disc },
      ],
    },
    {
      title: 'السنن والتحصين',
      items: [
        { id: 'ruqyah', label: 'الرقية الشرعية', desc: 'آيات وأدعية الشفاء والتحصين', icon: ShieldCheck },
        { id: 'hadith', label: 'الأربعون النووية', desc: 'أحاديث نبوية وشرح ميسر', icon: BookOpen },
        { id: 'asma', label: 'أسماء الله الحسنى', desc: '٩٩ اسماً ومعانيها المباركة', icon: Sparkles },
      ],
    },
    {
      title: 'الدعاء والوفاء',
      items: [
        { id: 'duas', label: 'الأدعية المأثورة', desc: 'للمتوفين والرحمة والمغفرة', icon: Heart },
        { id: 'personalDua', label: 'أدعيتي الخاصة', desc: 'دفتر المناجاة الشخصي', icon: Edit3 },
        { id: 'persons', label: 'عن الأعمام الكرام', desc: 'سيرتهم والدعاء الخالص لهم', icon: Users },
        { id: 'owner_sadaqah', label: 'صدقة صاحب المنصة', desc: 'دعوة طيبة وصدقة جارية', icon: Sparkles },
        { id: 'dedications', label: 'سجل إهداء الثواب', desc: 'متابعة الإهداءات المسجلة', icon: Gift },
      ],
    },
  ];

  const allSecondaryItems = megaGroups.flatMap((g) => g.items);
  const activeSecondary = allSecondaryItems.find((item) => item.id === activeTab);

  return (
    <>
      <div
        className={`sticky z-40 w-full px-3 sm:px-5 lg:px-6 pointer-events-none transition-all duration-300 ${
          isScrolled ? 'top-2' : 'top-3'
        }`}
      >
        <header
          ref={headerRef}
          className={`max-w-7xl mx-auto pointer-events-auto rounded-[24px] lg:rounded-full liquid-glass-nav transition-all duration-300 relative overflow-visible ${
            isScrolled ? 'py-1.5 px-2.5 sm:px-3.5 lg:px-4' : 'py-2 px-3 sm:px-4 lg:px-5'
          }`}
        >
          {/* Apple Liquid Glass Top Specular Refraction Rim */}
          <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/95 dark:via-white/35 to-transparent pointer-events-none" />

          <div className="flex items-center justify-between gap-2 sm:gap-4">
            {/* Zone 1: Brand Lockup (Bespoke Crest Logo + Clean Wordmark) */}
            <button
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-2.5 text-right group cursor-pointer focus:outline-hidden shrink-0"
              aria-label="العودة إلى الصفحة الرئيسية - صدقة جارية"
            >
              <BrandLogo
                size="md"
                className="transition-transform duration-300 group-hover:scale-105"
              />
              <div className="flex flex-col text-right leading-none">
                <span className="font-amiri text-[18px] sm:text-[21px] font-bold tracking-tight text-stone-900 dark:text-[#FAF7F0] group-hover:text-emerald-900 dark:group-hover:text-[#FCE7A8] transition-colors whitespace-nowrap">
                  صدقة جارية
                </span>
                <span className="text-[11px] text-amber-800/90 dark:text-[#E6BA56]/90 font-semibold font-amiri mt-0.5 whitespace-nowrap">
                  عائلة الشهاوي
                </span>
              </div>
            </button>

            {/* Zone 2: Center Apple Liquid Glass Segmented Capsule */}
            <nav
              className="hidden lg:flex items-center gap-0.5 p-1 rounded-full liquid-glass-track"
              aria-label="التنقل الرئيسي"
            >
              {primaryLinks.map((link) => {
                const Icon = link.icon;
                const isActive =
                  activeTab === link.id || (link.id === 'quran' && activeTab === 'mushaf');
                return (
                  <button
                    key={link.id}
                    onClick={() => handleNavClick(link.id)}
                    className={`flex items-center gap-1.5 px-3.5 xl:px-4 py-2 text-[13px] transition-all duration-200 whitespace-nowrap rounded-full cursor-pointer group relative shrink-0 ${
                      isActive
                        ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                        : 'text-stone-700 dark:text-stone-300 font-medium hover:text-stone-950 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/[0.06] border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110 shrink-0 ${
                        isActive
                          ? 'text-amber-700 dark:text-[#E6BA56] stroke-[2.3px]'
                          : 'text-stone-500 dark:text-stone-400 group-hover:text-emerald-800 dark:group-hover:text-[#E6BA56] stroke-[1.8px]'
                      }`}
                    />
                    <span>{link.label}</span>
                  </button>
                );
              })}

              {/* Sections Sheet Trigger */}
              <button
                onClick={() => setIsMoreOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 px-3.5 xl:px-4 py-2 text-[13px] transition-all duration-200 whitespace-nowrap rounded-full cursor-pointer group relative shrink-0 ${
                  activeSecondary || isMoreOpen
                    ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                    : 'text-stone-700 dark:text-stone-300 font-medium hover:text-stone-950 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/[0.06] border border-transparent'
                }`}
                aria-expanded={isMoreOpen}
                aria-haspopup="menu"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
                <span className="max-w-[100px] truncate">
                  {activeSecondary ? activeSecondary.label : 'الأقسام'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 shrink-0 ${
                    isMoreOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </nav>

            {/* Zone 3: Apple Liquid Glass Action Orbs + Primary Gold CTA */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Live Haramain Glass Capsule (Real 24/7 Live Stream) */}
              <button
                onClick={() => handleNavClick('haramain')}
                className={`inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'haramain'
                    ? 'bg-red-600/15 dark:bg-red-500/20 text-red-700 dark:text-red-200 border border-red-500/45 shadow-[0_4px_16px_rgba(239,68,68,0.2)]'
                    : 'apple-glass-orb text-stone-800 dark:text-stone-100 hover:text-red-700 dark:hover:text-red-300'
                }`}
                title="البث المباشر للحرمين الشريفين ٢٤/٧"
                aria-label="البث المباشر للحرمين الشريفين"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                </span>
                <Tv className="w-3.5 h-3.5 text-red-500 shrink-0" />
                <span className="hidden sm:inline">الحرمين</span>
              </button>

              {/* Active Audio Indicator (2XL only so nav stays airy) */}
              {isPlaying && (currentSurah || currentRadio) && (
                <button
                  onClick={() => handleNavClick(currentRadio ? 'haramain' : 'quran')}
                  className="hidden 2xl:inline-flex items-center gap-1.5 h-10 px-3 rounded-full apple-glass-orb text-emerald-900 dark:text-emerald-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  title="تلاوة أو إذاعة جارية حالياً"
                >
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate max-w-[84px]">
                    {currentRadio ? currentRadio.name : currentSurah?.name}
                  </span>
                </button>
              )}

              {/* Search Circular Glass Orb */}
              <button
                onClick={onOpenSearch}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 hover:text-emerald-950 dark:hover:text-[#FCE7A8] flex items-center justify-center cursor-pointer shrink-0"
                aria-label="البحث الشامل في المنصة"
                title="بحث شامل (⌘K)"
              >
                <Search className="w-4 h-4 shrink-0" />
              </button>

              {/* Theme Toggle Circular Glass Orb */}
              <button
                onClick={toggleDarkMode}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full apple-glass-orb text-stone-700 dark:text-[#E6BA56] flex items-center justify-center cursor-pointer shrink-0"
                aria-label={isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
                title={isDarkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
              >
                {isDarkMode ? (
                  <Sun className="w-4 h-4 text-[#E6BA56]" />
                ) : (
                  <Moon className="w-4 h-4 text-emerald-900" />
                )}
              </button>

              {/* Primary Luminous Gold Capsule CTA */}
              <button
                onClick={onOpenDedication}
                className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-3.5 sm:px-4.5 text-xs sm:text-[13px] font-bold text-white dmda-gold-gradient hover:brightness-110 rounded-full shadow-[0_8px_20px_-6px_rgba(162,107,13,0.52),inset_0_1px_0_rgba(255,255,255,0.35)] transition-all cursor-pointer whitespace-nowrap shrink-0 dmda-tactile-btn border border-amber-300/40"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-100 shrink-0" />
                <span>إهداء ثواب</span>
              </button>

              {/* Mobile Menu Circular Glass Orb */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-full apple-glass-orb text-stone-800 dark:text-stone-100 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="القائمة الشاملة"
                title="فتح قائمة الأقسام"
              >
                {isMobileMenuOpen ? (
                  <X className="w-4.5 h-4.5 text-amber-700 dark:text-[#E6BA56]" />
                ) : (
                  <Menu className="w-4.5 h-4.5" />
                )}
              </button>
            </div>
          </div>

          {/* Viewport-Centered Apple Liquid Glass Mega Sheet (Never Clips Off Screen) */}
          {isMoreOpen && (
            <div
              role="menu"
              className="hidden lg:block absolute inset-x-0 top-full mt-3 mx-auto w-[min(740px,calc(100vw-3rem))] rounded-[28px] liquid-glass-panel p-5 z-50 animate-fade-scale"
            >
              {/* Specular Top Edge */}
              <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/95 dark:via-white/30 to-transparent pointer-events-none" />

              <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-stone-200/75 dark:border-white/10">
                <div className="flex items-center gap-2.5">
                  <BrandLogo size="sm" />
                  <div>
                    <div className="font-amiri text-base font-bold text-stone-900 dark:text-stone-100 leading-tight">
                      دليل أقسام المنصة المباركة
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      انتقال مباشر ومنظم لجميع أبواب القرآن والبث والأذكار والدعاء
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setIsMoreOpen(false)}
                  className="w-8 h-8 rounded-full apple-glass-orb text-stone-500 hover:text-stone-800 dark:text-stone-300 dark:hover:text-white flex items-center justify-center cursor-pointer"
                  aria-label="إغلاق القائمة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4">
                {megaGroups.map((group) => (
                  <div key={group.title} className="space-y-1.5">
                    <div className="text-[11px] font-bold text-amber-800 dark:text-[#E6BA56] px-2.5 pb-1">
                      {group.title}
                    </div>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isSecActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => handleNavClick(item.id)}
                            className={`w-full flex items-start gap-2.5 p-2.5 rounded-2xl text-right transition-all cursor-pointer group ${
                              isSecActive
                                ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8]'
                                : 'hover:bg-white/75 dark:hover:bg-white/[0.07] border border-transparent text-stone-800 dark:text-stone-200'
                            }`}
                          >
                            <span
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                isSecActive
                                  ? 'bg-emerald-800 dark:bg-[#E6BA56] text-white dark:text-stone-950'
                                  : 'bg-amber-500/12 dark:bg-white/[0.07] text-amber-800 dark:text-[#E6BA56] group-hover:bg-amber-500/20'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold truncate">
                                  {item.label}
                                </span>
                                {'isLive' in item && item.isLive && (
                                  <span className="relative flex h-2 w-2 shrink-0">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-stone-500 dark:text-stone-400 line-clamp-1 block mt-0.5">
                                {item.desc}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Utilities Footer inside Mega Sheet */}
              <div className="mt-4 pt-3.5 border-t border-stone-200/75 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {onOpenNotifications && (
                    <button
                      onClick={() => {
                        setIsMoreOpen(false);
                        onOpenNotifications('permissions');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 font-medium cursor-pointer"
                    >
                      <Bell className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>الأذونات والإشعارات</span>
                    </button>
                  )}
                  {onOpenOfflineManager && (
                    <button
                      onClick={() => {
                        setIsMoreOpen(false);
                        onOpenOfflineManager();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 font-medium cursor-pointer"
                    >
                      {isOnline ? (
                        <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                      )}
                      <span>{isFullyOfflineReady ? 'المصحف جاهز بدون نت' : 'مركز بدون إنترنت'}</span>
                    </button>
                  )}
                  {onOpenBackup && (
                    <button
                      onClick={() => {
                        setIsMoreOpen(false);
                        onOpenBackup();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 font-medium cursor-pointer"
                    >
                      <FileJson className="w-3.5 h-3.5 text-amber-600 dark:text-[#E6BA56]" />
                      <span>النسخ الاحتياطي</span>
                    </button>
                  )}
                </div>
                <button
                  onClick={() => handleNavClick('haramain')}
                  className="inline-flex items-center gap-1.5 text-amber-800 dark:text-[#E6BA56] font-bold hover:underline cursor-pointer"
                >
                  <span>مشاهدة الحرمين الآن</span>
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </header>
      </div>

      {/* Mobile Apple Liquid Glass Side Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden pointer-events-auto select-none" dir="rtl">
          {/* Frosted Backdrop */}
          <div
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#030D09]/65 backdrop-blur-md transition-opacity"
          />

          {/* Floating Apple Liquid Glass Drawer Sheet */}
          <aside className="fixed inset-y-2.5 right-2.5 w-[min(88vw,360px)] rounded-[28px] liquid-glass-panel flex flex-col justify-between overflow-hidden z-10 animate-fade-scale">
            <div className="flex-1 overflow-y-auto scrollbar-none">
              {/* Drawer Header */}
              <div className="p-4 border-b border-stone-200/75 dark:border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BrandLogo size="sm" />
                  <div>
                    <h3 className="font-amiri font-bold text-lg text-stone-900 dark:text-stone-100 leading-tight">
                      صدقة جارية
                    </h3>
                    <span className="text-[11px] text-amber-800 dark:text-[#E6BA56] font-bold font-amiri">
                      عائلة الشهاوي
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={toggleDarkMode}
                    className="w-9 h-9 rounded-full apple-glass-orb text-stone-700 dark:text-[#E6BA56] flex items-center justify-center cursor-pointer"
                    aria-label={isDarkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
                  >
                    {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-9 h-9 rounded-full apple-glass-orb text-stone-600 dark:text-stone-300 flex items-center justify-center cursor-pointer"
                    aria-label="إغلاق القائمة"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Kinship Identity Card */}
              {onOpenProfile && (
                <div className="p-3 mx-3 my-3 rounded-2xl bg-amber-500/10 dark:bg-white/[0.05] border border-amber-500/20 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Heart className="w-4 h-4 text-amber-700 dark:text-[#E6BA56] fill-amber-500/30 shrink-0" />
                    <div className="text-xs min-w-0">
                      <span className="font-bold text-amber-950 dark:text-[#FCE7A8] block truncate">
                        {userProfileService.getConnectionBadge(profile)}
                      </span>
                      {profile.userName && (
                        <span className="text-stone-600 dark:text-stone-400 text-[11px] truncate block">
                          {profile.userName}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      onOpenProfile();
                    }}
                    className="text-xs text-amber-800 dark:text-[#E6BA56] font-bold hover:underline shrink-0 cursor-pointer px-2 py-1"
                  >
                    تعديل
                  </button>
                </div>
              )}

              {/* Live Haramain Spotlight */}
              <div className="px-3 mb-2">
                <button
                  onClick={() => handleNavClick('haramain')}
                  className={`w-full p-3 rounded-2xl border flex items-center justify-between transition-all cursor-pointer ${
                    activeTab === 'haramain'
                      ? 'bg-gradient-to-l from-emerald-900 to-[#061812] text-white border-amber-400/50 shadow-md'
                      : 'bg-gradient-to-l from-emerald-950/92 to-[#071D15] text-white border-white/15 hover:border-amber-400/45'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-red-500/20 border border-red-400/35 flex items-center justify-center text-red-400 shrink-0">
                      <Tv className="w-4 h-4" />
                    </span>
                    <div className="text-right min-w-0">
                      <span className="text-xs font-bold text-white block truncate">
                        البث المباشر للحرمين الشريفين
                      </span>
                      <span className="text-[11px] text-emerald-200/80 block truncate">
                        مكة المكرمة والمدينة المنورة ٢٤/٧
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600/90 text-white text-[10px] font-bold shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    <span>مباشر</span>
                  </span>
                </button>
              </div>

              {/* Categorized Navigation Links */}
              <div className="p-3 space-y-4">
                {[
                  {
                    title: 'القرآن الكريم والتلاوات',
                    items: [
                      { id: 'home', label: 'الرئيسية', icon: Home },
                      { id: 'quran', label: 'القرآن الكريم والتفسير', icon: BookOpen },
                      { id: 'mushaf', label: 'المصحف الورقي', icon: BookMarked },
                      { id: 'recitations', label: 'التلاوات الخاشعة', icon: Headphones },
                      { id: 'khatmah', label: 'ختمة القرآن (٣٠ جزء)', icon: Award },
                    ],
                  },
                  {
                    title: 'الأذكار والسنن والمواقيت',
                    items: [
                      { id: 'tasbeeh', label: 'السبحة الإلكترونية', icon: Disc },
                      { id: 'adhkar', label: 'الأذكار وحصن المسلم', icon: Moon },
                      { id: 'prayer', label: 'مواقيت الصلاة والقبلة', icon: Clock },
                      { id: 'ruqyah', label: 'الرقية الشرعية', icon: ShieldCheck },
                      { id: 'hadith', label: 'الأربعون النووية', icon: BookOpen },
                      { id: 'asma', label: 'أسماء الله الحسنى', icon: Sparkles },
                    ],
                  },
                  {
                    title: 'الدعاء والوفاء',
                    items: [
                      { id: 'duas', label: 'الأدعية المأثورة للمتوفين', icon: Heart },
                      { id: 'personalDua', label: 'أدعيتي الخاصة', icon: Edit3 },
                      { id: 'persons', label: 'عن الأعمام الكرام', icon: Users },
                      { id: 'owner_sadaqah', label: 'صدقة صاحب المنصة', icon: Sparkles },
                      { id: 'dedications', label: 'سجل إهداء الثواب', icon: Gift },
                    ],
                  },
                ].map((section) => (
                  <div key={section.title}>
                    <span className="text-[11px] font-bold text-amber-800/90 dark:text-[#E6BA56]/90 px-2.5 block mb-1.5">
                      {section.title}
                    </span>
                    <div className="space-y-1">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => handleNavClick(item.id)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[42px] rounded-2xl text-xs font-medium text-right transition-all cursor-pointer ${
                              isActive
                                ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                                : 'text-stone-700 dark:text-stone-200 hover:bg-white/70 dark:hover:bg-white/[0.06]'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive
                                  ? 'text-amber-700 dark:text-[#E6BA56]'
                                  : 'text-amber-700/80 dark:text-[#E6BA56]/80'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Utility Dock */}
            <div className="p-3 border-t border-stone-200/75 dark:border-white/10 space-y-2">
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenDedication();
                }}
                className="w-full py-2.5 rounded-full dmda-gold-gradient hover:brightness-110 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-100" />
                <span>إهداء ثواب وقراءة الآن</span>
              </button>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {onOpenNotifications && (
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      onOpenNotifications('permissions');
                    }}
                    className="min-h-[40px] py-2 px-2 rounded-full apple-glass-orb text-stone-800 dark:text-stone-100 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">الأذونات والإشعارات</span>
                  </button>
                )}
                {onOpenPrayerTimes && (
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      onOpenPrayerTimes();
                    }}
                    className="min-h-[40px] py-2 px-2 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-[#E6BA56] shrink-0" />
                    <span className="truncate">المواقيت</span>
                  </button>
                )}
                {onOpenOfflineManager && (
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      onOpenOfflineManager();
                    }}
                    className="min-h-[40px] py-2 px-2 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isOnline ? (
                      <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <WifiOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    )}
                    <span className="truncate">{isOnline ? 'بدون نت' : 'منقطع'}</span>
                  </button>
                )}
                {onOpenBackup && (
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      onOpenBackup();
                    }}
                    className="min-h-[40px] py-2 px-2 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5 text-amber-600 dark:text-[#E6BA56] shrink-0" />
                    <span className="truncate">نسخ احتياطي</span>
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
