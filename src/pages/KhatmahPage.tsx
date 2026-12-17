import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  User,
  Heart,
  Sparkles,
  ShieldCheck,
  RotateCcw,
  Check,
  Plus,
  Search
} from 'lucide-react';
import { KhatmahJuz } from '../types';
import { getKhatmahData, reserveJuz, completeJuz } from '../services/khatmahService';
import { HONORED_PERSONS } from '../data/persons';
import { userProfileService } from '../services/userProfileService';
import { CustomSelect } from '../components/CustomSelect';
import { triggerHaptic } from '../utils/haptics';

const JUZ_START_SURAH: number[] = [
  1, 2, 2, 3, 4, 4, 5, 6, 7, 8,
  9, 11, 12, 15, 17, 18, 21, 23, 25, 27,
  29, 33, 36, 39, 41, 46, 51, 58, 67, 78,
];

interface KhatmahPageProps {
  onOpenSurah: (surahNumber: number) => void;
}

export const KhatmahPage: React.FC<KhatmahPageProps> = ({ onOpenSurah }) => {
  const profile = userProfileService.getProfile();
  const [juzList, setJuzList] = useState<KhatmahJuz[]>([]);
  const [selectedJuz, setSelectedJuz] = useState<KhatmahJuz | null>(null);
  const [readerName, setReaderName] = useState(profile.userName || '');
  const [targetPersonId, setTargetPersonId] = useState('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    setJuzList(getKhatmahData());
  }, []);

  const handleOpenReserve = (juz: KhatmahJuz) => {
    const currentProfile = userProfileService.getProfile();
    setReaderName(currentProfile.userName || '');
    setSelectedJuz(juz);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const handleReserve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJuz) return;

    const ok = reserveJuz(selectedJuz.juzNumber, readerName, targetPersonId);
    if (ok) {
      setJuzList(getKhatmahData());
      setSelectedJuz(null);
      setReaderName('');
      showToast(`تم حجز ${selectedJuz.name} بنجاح، جزاك الله خيراً`);
    }
  };

  const handleComplete = (juzNumber: number, name: string) => {
    const ok = completeJuz(juzNumber);
    if (ok) {
      setJuzList(getKhatmahData());
      showToast(`تقبل الله قراءتك لـ ${name} وجعلها نوراً لأرواحهم الكريمة`);
    }
  };

  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'reserved' | 'completed'>('all');
  const [juzSearch, setJuzSearch] = useState<string>('');

  const completedCount = juzList.filter((j) => j.status === 'completed').length;
  const reservedCount = juzList.filter((j) => j.status === 'reserved').length;
  const progressPercent = Math.round((completedCount / 30) * 100);

  const filteredJuzList = juzList.filter((juz) => {
    if (statusFilter !== 'all' && juz.status !== statusFilter) return false;
    if (juzSearch.trim()) {
      const q = juzSearch.trim().toLowerCase();
      return (
        juz.name.toLowerCase().includes(q) ||
        juz.startSurah.toLowerCase().includes(q) ||
        String(juz.juzNumber) === q
      );
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10 text-right">
      
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full liquid-glass-hud text-stone-100 text-xs font-semibold animate-fade-scale flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#E6BA56] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Apple Liquid Glass Header */}
      <div className="p-6 sm:p-8 rounded-[30px] liquid-glass-panel text-center space-y-3">
        <div className="text-xs font-bold text-amber-800 dark:text-[#F5D37B] tracking-wide">
          الختمة القرآنية التشاركية
        </div>
        <h1 className="font-amiri text-3xl sm:text-5xl font-bold text-stone-900 dark:text-[#FAF6EC]">
          ختمة القرآن الكريم المهداة
        </h1>
        <p className="font-amiri text-base sm:text-lg text-stone-600 dark:text-[#D8E2DC] leading-relaxed max-w-2xl mx-auto">
          شارك معنا في قراءة أجزاء من القرآن الكريم وإهداء ثوابها لأرواح: رمضان الشهاوي، الشهاوي الشهاوي، الشافعي الشهاوي، واحمد الشهاوي.
        </p>
      </div>

      {/* Khatmah Progress Card */}
      <div className="p-6 sm:p-8 rounded-3xl dmda-glass-emerald text-white space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="text-amber-300 text-xs font-semibold mb-1">
              الختمة الحالية الجارية
            </div>
            <h3 className="font-amiri text-2xl sm:text-3xl font-bold text-amber-100 tabular-nums">
              أُنجز {completedCount} من أصل 30 جزءاً ({progressPercent}%)
            </h3>
          </div>

          <div className="flex items-center gap-3 text-xs tabular-nums text-stone-200">
            <span className="text-emerald-300 font-semibold">مكتمل: {completedCount}</span>
            <span aria-hidden="true" className="text-white/25">·</span>
            <span className="text-amber-300 font-semibold">قيد القراءة: {reservedCount}</span>
            <span aria-hidden="true" className="text-white/25">·</span>
            <span className="text-stone-300">متاح: {30 - completedCount - reservedCount}</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-black/35 h-3 rounded-full overflow-hidden p-0.5 border border-white/15">
          <div
            className="h-full bg-gradient-to-l from-emerald-500 via-[#E6BA56] to-amber-500 rounded-full transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {completedCount === 30 && (
          <div className="p-4 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-sm flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
            <div>
              <strong>الحمد لله الذي بنعمته تتم الصالحات!</strong> تمت هذه الختمة بالكامل وأُهدي ثوابها لأرواحهم الكريمة، نسأل الله القبول.
            </div>
          </div>
        )}
      </div>

      {/* 30 Juz Grid & Filters */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl liquid-glass-panel">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl liquid-glass-track">
            {[
              { id: 'all', label: `الكل (30)` },
              { id: 'available', label: `متاح (${30 - completedCount - reservedCount})` },
              { id: 'reserved', label: `قيد القراءة (${reservedCount})` },
              { id: 'completed', label: `مكتمل (${completedCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'apple-glass-pill-active text-amber-900 dark:text-[#E6BA56] font-bold'
                    : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={juzSearch}
                onChange={(e) => setJuzSearch(e.target.value)}
                placeholder="ابحث برقم الجزء أو السورة..."
                className="w-full pr-8 pl-3 py-1.5 text-xs rounded-xl bg-white/80 dark:bg-black/25 border border-stone-200/80 dark:border-white/12 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:border-amber-600"
              />
            </div>
            <div className="text-xs text-stone-500 dark:text-stone-400 font-medium tabular-nums whitespace-nowrap">
              {filteredJuzList.length} جزء
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {filteredJuzList.map((juz) => {
            const isCompleted = juz.status === 'completed';
            const isReserved = juz.status === 'reserved';
            const isAvailable = juz.status === 'available';
            const startSurahNum = JUZ_START_SURAH[juz.juzNumber - 1] || 1;

            return (
              <div
                key={juz.juzNumber}
                className={`p-4 rounded-2xl transition-all flex flex-col justify-between text-right relative ${
                  isCompleted
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-400/50 dark:border-emerald-700/60'
                    : isReserved
                    ? 'bg-amber-50/80 dark:bg-amber-950/30 border border-amber-400/50 dark:border-amber-700/60'
                    : 'dmda-glass-card'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-7 h-7 rounded-lg bg-amber-500/12 dark:bg-amber-500/15 border border-amber-500/20 flex items-center justify-center font-mono text-xs font-bold text-amber-900 dark:text-[#E6BA56] tabular-nums">
                      {juz.juzNumber}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        isCompleted
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : isReserved
                          ? 'text-amber-800 dark:text-[#E6BA56]'
                          : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {isCompleted ? 'مكتمل' : isReserved ? 'قيد القراءة' : 'متاح'}
                    </span>
                  </div>

                  <h4 className="font-amiri text-lg font-bold text-stone-900 dark:text-stone-100">
                    {juz.name}
                  </h4>
                  <p className="text-[11px] text-stone-600 dark:text-stone-300 mb-3 truncate font-medium">
                    {juz.startSurah}
                  </p>

                  {isReserved && juz.readerName && (
                    <div className="text-[11px] text-amber-800 dark:text-amber-300 font-medium mb-3 flex items-center gap-1">
                      <User className="w-3 h-3 shrink-0" />
                      <span className="truncate">القارئ: {juz.readerName}</span>
                    </div>
                  )}

                  {isCompleted && juz.readerName && (
                    <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-medium mb-3 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span className="truncate">قراءة: {juz.readerName}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-stone-200/60 dark:border-white/10 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      onOpenSurah(startSurahNum);
                    }}
                    className="w-full min-h-[38px] px-2.5 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/75 dark:bg-white/6 hover:border-amber-400 text-stone-700 dark:text-[#F5EFE2] text-xs font-semibold transition-colors cursor-pointer native-tap flex items-center justify-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56]" />
                    <span>افتح للقراءة</span>
                  </button>

                  {isAvailable && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        handleOpenReserve(juz);
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl dmda-gold-gradient hover:brightness-110 text-white text-xs font-bold transition-all cursor-pointer native-tap flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>احجز هذا الجزء</span>
                    </button>
                  )}

                  {isReserved && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('success');
                        handleComplete(juz.juzNumber, juz.name);
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors cursor-pointer native-tap flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>تأكيد إتمام القراءة</span>
                    </button>
                  )}

                  {isCompleted && (
                    <div className="text-center text-xs font-bold text-emerald-700 dark:text-emerald-300 py-1 flex items-center justify-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>أُهدي ثوابه</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reservation Modal */}
      {selectedJuz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md liquid-glass-panel rounded-3xl p-6 text-right space-y-4 animate-fade-scale">
            <h3 className="font-amiri text-2xl font-bold text-stone-900 dark:text-stone-100">
              حجز {selectedJuz.name} للقراءة
            </h3>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              اختر هذا الجزء لتتلوه وتهدي ثوابه لأرواحهم الطاهرة.
            </p>

            <form onSubmit={handleReserve} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  اسم القارئ (اختياري)
                </label>
                <input
                  type="text"
                  value={readerName}
                  onChange={(e) => setReaderName(e.target.value)}
                  placeholder={profile.userName || 'فاعل خير'}
                  className="w-full px-3.5 py-2.5 text-xs bg-white/80 dark:bg-black/25 border border-stone-200/80 dark:border-white/15 text-stone-900 dark:text-[#FAF6EC] rounded-xl focus:outline-hidden focus:border-amber-600"
                />
              </div>

              <div>
                <CustomSelect
                  label="إهداء الثواب إلى:"
                  value={targetPersonId}
                  onChange={(val) => setTargetPersonId(String(val))}
                  options={[
                    { value: 'all', label: 'جميع الأرواح الأربعة معاً' },
                    ...(profile.closestRelative
                      ? [
                          {
                            value: 'custom_closest',
                            label: `طرفك الأقرب (${profile.closestRelative})`,
                            sublabel: 'إهداء خاص محفوظ في جهازك',
                            badge: 'مخصص',
                          },
                        ]
                      : []),
                    ...HONORED_PERSONS.map((p) => ({
                      value: p.id,
                      label: p.name,
                      sublabel: p.relationTitle,
                    })),
                  ]}
                  size="sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedJuz(null)}
                  className="px-3 py-1.5 rounded-lg text-xs text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  تأكيد الحجز والبدء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
