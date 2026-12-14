import React, { useState, useEffect } from 'react';
import { BrandLogo } from './BrandLogo';

interface SplashScreenProps {
  onFinish?: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem('sadaqah_pwa_splash_seen') !== 'true';
    } catch {
      return false;
    }
  });

  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);

  useEffect(() => {
    if (!isVisible) return;

    // Minimum display time for high-end animation feel: 1.25s
    const timer = setTimeout(() => {
      handleDismiss();
    }, 1350);

    return () => clearTimeout(timer);
  }, [isVisible]);

  const handleDismiss = () => {
    setIsFadingOut(true);
    try {
      sessionStorage.setItem('sadaqah_pwa_splash_seen', 'true');
    } catch {}

    setTimeout(() => {
      setIsVisible(false);
      if (onFinish) onFinish();
    }, 450);
  };

  if (!isVisible) return null;

  return (
    <div
      onClick={handleDismiss}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#06110D] text-stone-100 select-none cursor-pointer transition-opacity duration-500 ease-out ${
        isFadingOut ? 'opacity-0 scale-102 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      dir="rtl"
      aria-label="شاشة البداية"
    >
      {/* Background ambient lighting */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(14,79,60,0.45)_0%,rgba(6,17,13,0.97)_70%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(230,186,86,0.12)_0%,transparent_48%)] pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-sm space-y-5 animate-fade-scale">
        
        {/* Bespoke Islamic Brand Crest */}
        <div className="relative flex items-center justify-center w-24 h-24 sm:w-28 sm:h-28">
          <div className="absolute inset-0 rounded-full bg-[#E6BA56]/15 blur-2xl" />
          <BrandLogo size="xl" className="relative z-10" />
        </div>

        {/* Bismillah Calligraphy */}
        <p className="font-amiri text-amber-200/85 text-sm sm:text-base tracking-wide">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </p>

        {/* Brand Name */}
        <div className="space-y-1.5">
          <h1 className="font-amiri text-3xl sm:text-4xl font-bold tracking-tight text-[#FAF8F3]">
            صدقة جارية
          </h1>
          <p className="text-[#E6BA56] text-sm sm:text-base font-bold font-amiri tracking-wide">
            عائلة الشهاوي
          </p>
        </div>

        {/* Spiritual Subtitle */}
        <p className="text-[12px] sm:text-xs text-emerald-100/70 font-normal max-w-xs leading-relaxed">
          القرآن الكريم · المصحف الورقي · الأذكار · مواقيت الصلاة · بث الحرمين
        </p>

        {/* Smooth Loader Bar */}
        <div className="w-44 h-1 bg-emerald-950 rounded-full overflow-hidden mt-3 border border-amber-500/15">
          <div className="h-full bg-gradient-to-r from-amber-700 via-[#E6BA56] to-amber-500 rounded-full shimmer-bg w-full" />
        </div>

        <span className="text-[11px] text-emerald-200/50 hover:text-amber-200/80 pt-1 transition-colors">
          انقر في أي مكان للدخول الفوري
        </span>
      </div>
    </div>
  );
};
