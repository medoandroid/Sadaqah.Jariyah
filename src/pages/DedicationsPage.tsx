import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Heart,
  BookOpen,
  CircleDot,
  Clock,
  Plus,
  HeartHandshake,
  Eye
} from 'lucide-react';
import {
  getRecentDedications,
  getDedicationStats,
  subscribeDedications,
} from '../services/dedicationService';
import { metricsService, ProjectMetrics } from '../services/metricsService';
import { DedicationRecord } from '../types';
import { HONORED_PERSONS } from '../data/persons';
import { storageService } from '../services/storageService';

interface DedicationsPageProps {
  onOpenDedicationModal: () => void;
}

export const DedicationsPage: React.FC<DedicationsPageProps> = ({ onOpenDedicationModal }) => {
  const [recentList, setRecentList] = useState<DedicationRecord[]>(() => getRecentDedications());
  const [stats, setStats] = useState(() => getDedicationStats());
  const [projectMetrics, setProjectMetrics] = useState<ProjectMetrics>(() => metricsService.getMetrics());
  const [filterPerson, setFilterPerson] = useState<string>('all');

  useEffect(() => {
    const unsubDed = subscribeDedications(() => {
      setRecentList(getRecentDedications());
      setStats(getDedicationStats());
    });
    const unsubMetrics = metricsService.subscribe(setProjectMetrics);
    return () => {
      unsubDed();
      unsubMetrics();
    };
  }, []);

  const realTasbeehCount = storageService.getNumber('tasbeeh_total', 0);
  const totalTasbeehDisplay = Math.max(stats.totalTasbeehs, realTasbeehCount, projectMetrics.tasbeehs);
  const totalPrayersDisplay = Math.max(stats.totalPrayers, projectMetrics.dedications);
  const totalSurahsDisplay = Math.max(stats.totalSurahsRecited, projectMetrics.surahsRead);

  const filteredDedications = recentList.filter((item) => {
    if (filterPerson === 'all') return true;
    return item.targetPersonId === filterPerson || item.targetPersonId === 'all';
  });

  const formatTimestamp = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / (1000 * 60));
    if (mins < 1) return 'الآن';
    if (mins < 60) return `منذ ${mins} دقيقة`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `منذ ${hours} ساعة`;
    const days = Math.floor(hours / 24);
    return `منذ ${days} يوم`;
  };

  const getTypeIcon = (type: DedicationRecord['type']) => {
    switch (type) {
      case 'surah':
        return <BookOpen className="w-4 h-4 text-amber-700 dark:text-[#E6BA56]" />;
      case 'tasbeeh':
        return <CircleDot className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />;
      case 'dua':
      default:
        return <Heart className="w-4 h-4 text-amber-700 dark:text-[#E6BA56]" />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 text-right">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <div className="inline-flex items-center gap-1.5 text-amber-800 dark:text-[#E6BA56] text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>إهداء الأعمال الصالحة والبر</span>
        </div>
        <h1 className="font-amiri text-3xl sm:text-5xl font-bold text-stone-900 dark:text-stone-100">
          سجل الأعمال الصالحة المهداة
        </h1>
        <p className="font-amiri text-base sm:text-lg text-stone-600 dark:text-stone-400 leading-relaxed">
          سجل تفاعلي حقيقي يجتمع فيه ثواب قراءة القرآن والتسبيح والدعاء المقدم لأرواح المغفور لهم بإذن الله.
        </p>
      </div>

      {/* Live Impact Counter Bar (Synced with hidden project file) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {[
          { value: projectMetrics.views, label: 'مشاهدة وزيارة للمنصة', icon: Eye },
          { value: totalPrayersDisplay, label: 'دعوة وإهداء ثواب', icon: Heart },
          { value: totalTasbeehDisplay, label: 'تسبيحة واستغفار', icon: CircleDot },
          { value: totalSurahsDisplay + stats.totalKhatmahs, label: 'سورة وختمة مهداة', icon: BookOpen },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="p-5 rounded-[24px] liquid-glass-panel text-center space-y-1"
            >
              <div className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-amber-500/12 dark:bg-white/[0.06] text-amber-800 dark:text-[#E6BA56] mb-1">
                <Icon className="w-4 h-4" />
              </div>
              <div className="font-mono text-3xl font-bold text-amber-800 dark:text-[#E6BA56] tabular-nums">
                {metric.value}
              </div>
              <div className="text-xs text-stone-700 dark:text-stone-300 font-semibold">
                {metric.label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Action Banner */}
      <div className="p-6 sm:p-8 rounded-[28px] liquid-glass-panel flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1">
          <h2 className="font-amiri text-2xl font-bold text-stone-900 dark:text-stone-100">
            أهدِ ثواب عمل صالح الآن
          </h2>
          <p className="font-amiri text-sm sm:text-base text-stone-600 dark:text-stone-300">
            يمكنك إهداء ثواب قراءة سورة، أو تسبيح، أو دعاء مخلص ليصل إلى أرواحهم الكريمة ويُسجل فوراً.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenDedicationModal}
          className="w-full sm:w-auto px-6 py-3 rounded-full dmda-gold-gradient hover:brightness-110 text-white font-amiri text-base font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 shrink-0 dmda-tactile-btn"
        >
          <Plus className="w-5 h-5" />
          <span>إهداء ثواب جديد</span>
        </button>
      </div>

      {/* Filter and Feed */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[24px] liquid-glass-panel">
          <span className="text-xs font-bold text-stone-700 dark:text-stone-300 shrink-0">
            تصفية الإهداءات حسب المتوفى:
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterPerson('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs cursor-pointer transition-all ${
                filterPerson === 'all'
                  ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                  : 'bg-white/60 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 text-stone-700 dark:text-stone-300'
              }`}
            >
              الجميع
            </button>
            {HONORED_PERSONS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setFilterPerson(p.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-amiri cursor-pointer transition-all ${
                  filterPerson === p.id
                    ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                    : 'bg-white/60 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 text-stone-700 dark:text-stone-300'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* List of Real Dedications */}
        {filteredDedications.length === 0 ? (
          <div className="py-16 px-4 text-center rounded-[28px] liquid-glass-panel space-y-3">
            <HeartHandshake className="w-10 h-10 text-amber-700/60 dark:text-[#E6BA56]/60 mx-auto" />
            <div className="font-amiri text-xl font-bold text-stone-800 dark:text-stone-200">
              لا توجد إهداءات مسجلة بعد
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto leading-relaxed">
              سجل إهداءك الأول الآن بالدعاء لهم أو إهداء ثواب تلاوة وتسبيح ليظهر هنا فوراً في ميزان حسناتهم بإذن الله.
            </p>
            <button
              type="button"
              onClick={onOpenDedicationModal}
              className="mt-2 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full dmda-gold-gradient text-white text-xs font-bold hover:brightness-110 cursor-pointer dmda-tactile-btn"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إهداء ثواب أول عمل</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredDedications.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl dmda-glass-card flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/12 dark:bg-white/[0.06] border border-amber-500/20 flex items-center justify-center shrink-0">
                    {getTypeIcon(item.type)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-amiri text-base font-bold text-stone-900 dark:text-stone-100 leading-snug">
                      {item.title}
                    </div>
                    <div className="text-xs text-amber-800 dark:text-[#E6BA56] font-medium mt-0.5 truncate">
                      مهداة إلى: <span>{item.targetPersonName}</span>
                    </div>
                  </div>
                </div>

                <div className="text-left shrink-0">
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center justify-end gap-1 font-medium whitespace-nowrap">
                    <Clock className="w-3 h-3 text-amber-600 dark:text-[#E6BA56]" />
                    <span>{formatTimestamp(item.timestamp)}</span>
                  </div>
                  <div className="text-[11px] text-stone-700 dark:text-stone-300 font-semibold mt-1 whitespace-nowrap">
                    {item.donorName || 'فاعل خير'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Islamic Scholarly Reference on Gifting Deeds */}
      <div className="p-6 rounded-[26px] liquid-glass-panel text-stone-800 dark:text-stone-200 space-y-2">
        <h3 className="font-amiri text-lg font-bold text-amber-950 dark:text-[#E6BA56] flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-800 dark:text-[#E6BA56]" />
          <span>فضل وصول ثواب الأعمال الصالحة والدعاء للميت</span>
        </h3>
        <p className="font-amiri text-sm sm:text-base leading-relaxed text-stone-700 dark:text-stone-300">
          أجمع علماء الأمة على انتفاع الميت بدعاء الأحياء واستغفارهم والصدقة عنه.
          وكذلك ذهب جمهور أهل السنة والجماعة إلى وصول ثواب قراءة القرآن الكريم والتسبيح إذا وهب القارئ ثوابها للميت وسأل الله أن يوصله إليه، ففضل الله واسع ورحمته تسع كل شيء.
        </p>
      </div>
    </div>
  );
};
