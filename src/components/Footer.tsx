import React from 'react';
import { Star8Rosette } from './IslamicDecoration';
import { BrandLogo } from './BrandLogo';
import { HONORED_PERSONS } from '../data/persons';
import { Heart, Sparkles, ExternalLink } from 'lucide-react';

interface FooterProps {
  setActiveTab: (tab: string) => void;
  onOpenDedication: () => void;
  onOpenPrayerTimes?: () => void;
  onOpenBackup?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  setActiveTab,
  onOpenDedication,
  onOpenBackup,
}) => {
  const go = (tab: string) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="w-full bg-[#04120D] text-stone-200 border-t border-white/10 pt-14 pb-28 lg:pb-12 text-right transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Rosette Divider */}
        <div className="flex items-center justify-center gap-3 mb-10 text-amber-500/50">
          <div className="h-px w-20 sm:w-40 bg-gradient-to-r from-transparent to-amber-500/45" />
          <Star8Rosette className="w-5 h-5 text-[#E6BA56]/85" />
          <div className="h-px w-20 sm:w-40 bg-gradient-to-l from-transparent to-amber-500/45" />
        </div>

        {/* Balanced 12-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 pb-12 border-b border-white/10">
          {/* Brand & Dedication Info (Col 1-4) */}
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <BrandLogo size="md" />
              <div className="flex flex-col">
                <span className="font-amiri text-2xl font-bold text-stone-100 leading-tight">
                  صدقة جارية
                </span>
                <span className="font-amiri text-xs text-[#E6BA56] font-bold">
                  عائلة الشهاوي
                </span>
              </div>
            </div>

            <p className="font-amiri text-sm sm:text-base text-stone-400 leading-relaxed">
              المنصة دي معموله بحب وصدقة جارية لوجه الله عن عائلة الشهاوي وأرواح عمامي الأربعة ربنا يرحمهم.. يا رب يتقبل من كل حد يقرأ أو يسبح هنا، ويجعله نور ورحمة في ميزان حسنات الجميع.
            </p>

            <div className="pt-1">
              <div className="text-xs text-[#E6BA56]/90 font-semibold mb-2">
                أهدي هذا العمل خالصاً عن أرواح حبايبنا:
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-stone-300 font-amiri">
                {HONORED_PERSONS.map((person) => (
                  <li key={person.id} className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500/80 shrink-0" />
                    <span>{person.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Column 2: Quran & Worship (Col 5-6) */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="text-sm font-bold text-stone-100">
              القرآن والعبادات
            </h4>
            <ul className="space-y-2 text-xs text-stone-400">
              <li>
                <button onClick={() => go('quran')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  القرآن الكريم (١١٤ سورة)
                </button>
              </li>
              <li>
                <button onClick={() => go('mushaf')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  المصحف الورقي (٦٠٤ صفحة)
                </button>
              </li>
              <li>
                <button onClick={() => go('recitations')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  التلاوات وكبار القراء
                </button>
              </li>
              <li>
                <button onClick={() => go('haramain')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  بث الحرمين المباشر
                </button>
              </li>
              <li>
                <button onClick={() => go('khatmah')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  الختمة القرآنية (٣٠ جزءاً)
                </button>
              </li>
              <li>
                <button onClick={() => go('prayer')} className="hover:text-[#E6BA56] transition-colors cursor-pointer text-amber-300/90 font-medium">
                  مواقيت الصلاة والأذان
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Adhkar, Duas & Family (Col 7-8) */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="text-sm font-bold text-stone-100">
              الأذكار والوفاء
            </h4>
            <ul className="space-y-2 text-xs text-stone-400">
              <li>
                <button onClick={() => go('adhkar')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  الأذكار وحصن المسلم
                </button>
              </li>
              <li>
                <button onClick={() => go('tasbeeh')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  السبحة الإلكترونية
                </button>
              </li>
              <li>
                <button onClick={() => go('duas')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  أدعية المتوفين والمغفرة
                </button>
              </li>
              <li>
                <button onClick={() => go('asma')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  أسماء الله الحسنى
                </button>
              </li>
              <li>
                <button onClick={() => go('persons')} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                  عن الأعمام الأربعة
                </button>
              </li>
              <li>
                <button onClick={() => go('owner_sadaqah')} className="hover:text-[#E6BA56] transition-colors cursor-pointer text-amber-300/90 font-medium">
                  صدقة صاحب المنصة
                </button>
              </li>
              {onOpenBackup && (
                <li>
                  <button onClick={onOpenBackup} className="hover:text-[#E6BA56] transition-colors cursor-pointer">
                    النسخ الاحتياطي للبيانات
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Column 4: Sincere Prayer & CTA Glass Card (Col 9-12) */}
          <div className="md:col-span-4 space-y-4 liquid-glass-hud p-5 sm:p-6 rounded-3xl self-start">
            <h4 className="text-sm font-bold text-[#E6BA56] flex items-center gap-2">
              <Heart className="w-4 h-4 text-[#E6BA56]" />
              <span>أثر مستمر ودعاء لا ينقطع</span>
            </h4>
            <p className="font-amiri text-sm text-stone-200 leading-relaxed">
              قال رسول الله ﷺ: «إِذَا مَاتَ الإنْسَانُ انْقَطَعَ عنْه عَمَلُهُ إِلَّا مِن ثَلَاثَةٍ: إِلَّا مِن صَدَقَةٍ جَارِيَةٍ، أَوْ عِلْمٍ يُنْتَفَعُ بِهِ، أَوْ وَلَدٍ صَالِحٍ يَدْعُو له».
            </p>
            <button
              onClick={onOpenDedication}
              className="w-full py-2.5 px-4 text-xs font-bold rounded-full dmda-gold-gradient text-white shadow-sm dmda-tactile-btn transition-all cursor-pointer flex items-center justify-center gap-2 border border-amber-300/35"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-100" />
              <span>أهدِ ثواباً وقراءة الآن</span>
            </button>
          </div>
        </div>

        {/* Bottom Credits & Copyright (Fixed dir="ltr" attribute) */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
          <span className="font-medium text-center sm:text-right">
            صدقة جارية - عائلة الشهاوي · جميع الحقوق محفوظة لوجه الله تعالى
          </span>

          <div dir="ltr" className="flex items-center gap-1.5 text-stone-300 text-left">
            <span className="font-medium">Designed &amp; Developed by</span>
            <a
              href="https://medoandroid.github.io/DevMeDoAnDrOiD/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#E6BA56] hover:text-amber-300 underline underline-offset-4 decoration-amber-500/60 transition-colors inline-flex items-center gap-1 group"
              title="Mohamed Ayman Portfolio"
            >
              <span>Mohamed Ayman</span>
              <ExternalLink className="w-3 h-3 text-amber-400/80 group-hover:text-amber-300 transition-colors" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
