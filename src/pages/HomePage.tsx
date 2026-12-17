import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  BookMarked,
  Headphones,
  Flame,
  CircleDot,
  Users,
  Sparkles,
  Heart,
  ArrowLeft,
  Volume2,
  Award,
  ShieldCheck,
  Clock,
  FileJson,
  RotateCcw,
  Copy,
  Check,
  Search,
  Moon,
  Sun,
  CheckCircle2,
  Bookmark,
  Tv,
  Disc,
  Eye
} from 'lucide-react';
import { HONORED_PERSONS, GENERAL_DEDICATION_DUA } from '../data/persons';
import { Star8Rosette, ArabesqueDivider, BismillahHeader } from '../components/IslamicDecoration';
import { getDedicationStats, recordDedication, subscribeDedications } from '../services/dedicationService';
import { metricsService, ProjectMetrics } from '../services/metricsService';
import { useAudio } from '../context/AudioContext';
import { storageService } from '../services/storageService';
import { userProfileService, UserProfile, UNCLE_NAMES, TargetUncleId } from '../services/userProfileService';
import { playTasbeehBeadSound, playPeacefulChime } from '../utils/soundEffects';
import { triggerHaptic } from '../utils/haptics';
import { prayerTimesService } from '../services/prayerTimesService';
import { PrayerTimesResult } from '../utils/prayerTimes';
import { dailyWirdService } from '../services/dailyWirdService';
import { tasbeehSyncService } from '../services/tasbeehSyncService';
import { TadabburStationCard } from '../components/TadabburStationCard';
import {
  EGYPTIAN_MOODS,
  getEgyptianEntryByMood,
  EgyptianMoodKey,
  EgyptianCompanionEntry,
} from '../data/egyptianCompanionData';
import { getLastReadBookmark } from '../services/quranService';
import heroCourtyardImg from '../assets/images/hero_madinah_courtyard_1796220436112.jpg';
import lanternSanctuaryImg from '../assets/images/recitation_lantern_sanctuary_1796220436298.jpg';

interface HomePageProps {
  setActiveTab: (tab: string) => void;
  onOpenDedication: () => void;
  onSelectPerson: (personId: string) => void;
  onSelectSurah: (surahNum: number) => void;
  onOpenProfile?: () => void;
  onOpenPrayerTimes?: () => void;
  onOpenBackup?: () => void;
  onOpenSearch?: () => void;
  onOpenEgyptianCompanion?: () => void;
}

type PortalGroupKey = 'all' | 'quran' | 'worship' | 'family';

export const HomePage: React.FC<HomePageProps> = ({
  setActiveTab,
  onOpenDedication,
  onSelectPerson,
  onSelectSurah,
  onOpenProfile,
  onOpenPrayerTimes,
  onOpenBackup,
  onOpenSearch,
  onOpenEgyptianCompanion,
}) => {
  const [profile, setProfile] = useState<UserProfile>(userProfileService.getProfile());
  const [portalGroup, setPortalGroup] = useState<PortalGroupKey>('all');
  const [stats, setStats] = useState(() => getDedicationStats());
  const [projectMetrics, setProjectMetrics] = useState<ProjectMetrics>(() => metricsService.getMetrics());
  const [ameenSent, setAmeenSent] = useState(false);

  useEffect(() => {
    return userProfileService.subscribe((updated) => {
      setProfile(updated);
    });
  }, []);

  const [tasbeehLiveTotal, setTasbeehLiveTotal] = useState<number>(() => tasbeehSyncService.getState().totalLifetimeCount);

  useEffect(() => {
    const unsubMetrics = metricsService.subscribe(setProjectMetrics);
    const unsubDed = subscribeDedications(() => {
      setStats(getDedicationStats());
    });
    const unsubTasbeeh = tasbeehSyncService.subscribe((tState) => {
      setTasbeehLiveTotal(tState.totalLifetimeCount);
      setQuickTasbeehCount(tState.totalLifetimeCount);
    });
    return () => {
      unsubMetrics();
      unsubDed();
      unsubTasbeeh();
    };
  }, []);

  const totalTasbeehDisplay = Math.max(stats.totalTasbeehs, tasbeehLiveTotal, projectMetrics.tasbeehs);
  const totalDedicationsDisplay = Math.max(projectMetrics.dedications, stats.totalPrayers);
  const totalQuranDisplay = Math.max(
    projectMetrics.surahsRead + projectMetrics.khatmahParts,
    stats.totalSurahsRecited + stats.totalKhatmahs
  );
  const { playSurah } = useAudio();

  const lastReadBookmark = useMemo(() => getLastReadBookmark(), []);
  const lastMushafPage = useMemo(() => storageService.getNumber('paper_mushaf_page', 0), []);

  const [nowDate, setNowDate] = useState(() => new Date());
  const [prayerResult, setPrayerResult] = useState<PrayerTimesResult>(() => prayerTimesService.getPrayerTimes());

  useEffect(() => {
    const timer = setInterval(() => setNowDate(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    return prayerTimesService.subscribe((res) => {
      setPrayerResult(res);
    });
  }, []);

  const [egyptianMood, setEgyptianMood] = useState<EgyptianMoodKey>('lazy_quran');
  const [egyptianEntry, setEgyptianEntry] = useState<EgyptianCompanionEntry>(() =>
    getEgyptianEntryByMood('lazy_quran')
  );

  const [quickTasbeehCount, setQuickTasbeehCount] = useState<number>(() =>
    storageService.getNumber('tasbeeh_total', 0)
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const handleSelectEgyptianMood = (mood: EgyptianMoodKey) => {
    playTasbeehBeadSound();
    setEgyptianMood(mood);
    setEgyptianEntry(getEgyptianEntryByMood(mood));
  };

  const handleNextEgyptianEntry = () => {
    playTasbeehBeadSound();
    setEgyptianEntry(getEgyptianEntryByMood(egyptianMood, egyptianEntry.id));
    showToast('تم استدعاء خاطر وتذكير جديد');
  };

  const todayKey = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, [nowDate]);

  const [dailyTasks, setDailyTasks] = useState(() =>
    storageService.get<Record<string, boolean>>(`daily_wird_checklist_${todayKey}`, {
      quran: false,
      adhkar: false,
      tasbeeh: false,
      dua: false,
    })
  );

  const [wirdData, setWirdData] = useState(() => dailyWirdService.getWirdData());

  const toggleTask = (key: 'quran' | 'adhkar' | 'tasbeeh' | 'dua') => {
    triggerHaptic('selection');
    playTasbeehBeadSound();
    const updated = { ...dailyTasks, [key]: !dailyTasks[key] };
    setDailyTasks(updated);
    storageService.set(`daily_wird_checklist_${todayKey}`, updated);

    const allDone = Object.values(updated).every(Boolean);
    if (allDone && !Object.values(dailyTasks).every(Boolean)) {
      triggerHaptic('success');
      playPeacefulChime();
      const res = dailyWirdService.addProgress(1);
      setWirdData(res.data);
      showToast('ما شاء الله! اكتمل وردك اليومي المبارك بالكامل، كتب الله أجرك');
    } else {
      showToast(updated[key] ? 'تم إنجاز العمل المبارك بنجاح' : 'تم إلغاء التحديد');
    }
  };

  const completedTasksCount = Object.values(dailyTasks).filter(Boolean).length;
  const tasksPercent = Math.round((completedTasksCount / 4) * 100);

  const spiritualRecommendation = useMemo(() => {
    const day = nowDate.getDay();
    const hour = nowDate.getHours();

    if (day === 5 || (day === 4 && hour >= 18)) {
      return {
        title: 'يوم الجمعة المبارك',
        desc: 'نورٌ ما بين الجمعتين؛ سنّة قراءة سورة الكهف والاستكثار من الصلاة على النبي ﷺ.',
        actionText: 'قراءة سورة الكهف',
        icon: Sparkles,
        onClick: () => {
          onSelectSurah(18);
          setActiveTab('quran');
        },
      };
    }

    if (hour >= 21 || hour < 4) {
      return {
        title: 'سنّة الليل وقبل النوم',
        desc: 'سورة الملك هي المانعة المنجية من عذاب القبر، احرص على تلاوتها قبل نومك.',
        actionText: 'قراءة سورة الملك',
        icon: Moon,
        onClick: () => {
          onSelectSurah(67);
          setActiveTab('quran');
        },
      };
    }

    if (hour >= 4 && hour < 12) {
      return {
        title: 'بركة الصباح الباكر',
        desc: 'استفتح يومك بأذكار الصباح لتكون في حفظ الله ومعيته حتى تمسي.',
        actionText: 'فتح أذكار الصباح',
        icon: Sun,
        onClick: () => setActiveTab('adhkar'),
      };
    }

    return {
      title: 'حصن المساء واستجابة الدعاء',
      desc: 'قراءة أذكار المساء تحصين للنفس واستجلاب للسكينة وطمأنينة القلب.',
      actionText: 'فتح أذكار المساء',
      icon: Moon,
      onClick: () => setActiveTab('adhkar'),
    };
  }, [nowDate, onSelectSurah, setActiveTab]);

  const handleQuickDhikr = (phrase: string) => {
    triggerHaptic('light');
    playTasbeehBeadSound(tasbeehSyncService.getState().activeMaterial);
    tasbeehSyncService.recordQuickExternalTasbeeh(phrase);
    recordDedication('tasbeeh', phrase, 'all', 1, profile.userName || 'مسبح');
    showToast(`كتب الله أجرك: «${phrase}»`);
  };

  const handleInstantDedicateParty = () => {
    triggerHaptic('success');
    playTasbeehBeadSound();
    const uncleTitle = UNCLE_NAMES[profile.targetUncleId] || 'عمامنا الأربعة';
    const note = `إهداء ثواب وزيارة بنية (${userProfileService.getConnectionBadge(profile)}) لـ ${uncleTitle}`;
    recordDedication('dua', note, profile.targetUncleId, 1, profile.userName || 'زائر كريم');
    showToast(`تقبل الله إهداءك وثواب زيارتك لـ ${uncleTitle}`);
  };

  const handleQuickSwitchParty = (targetId: TargetUncleId) => {
    triggerHaptic('selection');
    playTasbeehBeadSound();
    userProfileService.setQuickParty(targetId, profile.connectionType || 'friend', profile.kinshipTitle);
    showToast(`تم تحديد الطرف الأقرب: ${UNCLE_NAMES[targetId]}`);
  };

  const handleInstantAmeen = () => {
    triggerHaptic('success');
    playPeacefulChime();
    setAmeenSent(true);
    recordDedication(
      'dua',
      'آمين — دعاء بالرحمة والمغفرة لعائلة الشهاوي والأعمام الأربعة',
      'all',
      1,
      profile.userName || 'زائر كريم'
    );
    showToast('آمين يا رب العالمين — تم تسجيل دعائك وإهداء ثوابه');
    setTimeout(() => setAmeenSent(false), 1800);
  };

  const handleCopyPartyDua = () => {
    const prayer = userProfileService.getSmartTailoredPrayers(profile)[0];
    if (prayer) {
      navigator.clipboard.writeText(
        `«${prayer.arabic}»\n\n[إهداء صدقة جارية - صلة: ${userProfileService.getConnectionBadge(profile)}]`
      );
      showToast('تم نسخ دعاء صلتك لمشاركته أو حفظه');
    }
  };

  const portalCards: Array<{
    id: string;
    group: Exclude<PortalGroupKey, 'all'>;
    title: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
    category: string;
    actionText: string;
    isLive?: boolean;
  }> = [
    {
      id: 'quran',
      group: 'quran',
      title: 'القرآن الكريم كاملاً',
      subtitle: '١١٤ سورة مرتلة بالرسم العثماني برواية حفص، مع القراءة المتصلة والتفسير والاستماع.',
      icon: BookOpen,
      category: 'تلاوة وتفسير',
      actionText: 'بدء التلاوة',
    },
    {
      id: 'mushaf',
      group: 'quran',
      title: 'المصحف الورقي المصور',
      subtitle: 'طبعة مجمع الملك فهد ٦٠٤ صفحة بدقة عالية وتقليب صفحات مريح مع حفظ الموضع.',
      icon: BookMarked,
      category: 'طبعة المدينة',
      actionText: 'تصفح المصحف',
    },
    {
      id: 'recitations',
      group: 'quran',
      title: 'التلاوات والإذاعات والوسائط',
      subtitle: 'أكثر من ٢٤٠ قارئاً، وإذاعات قرآنية، وتفاسير صوتية، وقوائم استماع وتنزيل أوفلاين.',
      icon: Headphones,
      category: 'صوتيات وقوائم',
      actionText: 'فتح التلاوات',
    },
    {
      id: 'haramain',
      group: 'quran',
      title: 'بث الحرمين الشريفين المباشر',
      subtitle: 'مشاهدة واستماع مباشر ٢٤/٧ من المسجد الحرام والمسجد النبوي مع تبديل جودات وسيرفرات.',
      icon: Tv,
      category: 'بث حي ٢٤/٧',
      actionText: 'مشاهدة البث الآن',
      isLive: true,
    },
    {
      id: 'khatmah',
      group: 'quran',
      title: 'الختمة القرآنية المهداة',
      subtitle: 'ختمة تشاركية مباركة (٣٠ جزءاً) لإهداء ثوابها كاملة لأرواح المتوفين الكرام.',
      icon: Award,
      category: 'ختمات تشاركية',
      actionText: 'المشاركة في الختمة',
    },
    {
      id: 'prayer',
      group: 'worship',
      title: 'مواقيت الصلاة والأذان والقبلة',
      subtitle: 'مواقيت دقيقة حية حسب موقعك مع أصوات كبار المؤذنين والعد التنازلي واتجاه القبلة.',
      icon: Clock,
      category: 'شعائر وأذان',
      actionText: 'عرض المواقيت',
    },
    {
      id: 'adhkar',
      group: 'worship',
      title: 'حصن المسلم والأذكار',
      subtitle: 'أذكار الصباح والمساء والصلاة والنوم والاستيقاظ مع عدادات تفاعلية ميسرة.',
      icon: CircleDot,
      category: 'حصن المسلم',
      actionText: 'تصفح الأذكار',
    },
    {
      id: 'tasbeeh',
      group: 'worship',
      title: 'السبحة الإلكترونية المطورة',
      subtitle: 'سبحة تفاعلية مع عداد شخصي، سبحة عائمة فوق الصفحات، وأصوات خرز هادئة.',
      icon: Disc,
      category: 'ذكر وتسبيح',
      actionText: 'بدء التسبيح',
    },
    {
      id: 'ruqyah',
      group: 'worship',
      title: 'الرقية الشرعية الشاملة',
      subtitle: 'آيات وأدعية الشفاء والتحصين من القرآن الكريم وصحيح السنة مع عدادات تكرار.',
      icon: ShieldCheck,
      category: 'شفاء وتحصين',
      actionText: 'قراءة الرقية',
    },
    {
      id: 'hadith',
      group: 'worship',
      title: 'الأربعون النووية كاملة',
      subtitle: 'جوامع الكلم النبوي بالتشكيل مع الشرح الميسر والفوائد المستفادة.',
      icon: BookOpen,
      category: 'السنة المطهرة',
      actionText: 'تصفح الأحاديث',
    },
    {
      id: 'asma',
      group: 'worship',
      title: 'أسماء الله الحسنى ومعانيها',
      subtitle: '٩٩ اسماً مباركاً مع الشرح الإيماني المستفيض وتدبر صفات الجلال والجمال.',
      icon: Sparkles,
      category: 'معرفة وتأمل',
      actionText: 'تدبر الأسماء',
    },
    {
      id: 'duas',
      group: 'family',
      title: 'مكتبة أدعية المتوفين',
      subtitle: 'أدعية نبوية ومأثورة للمغفرة ونور القبر والفسحة فيه، وجوامع الدعاء.',
      icon: Flame,
      category: 'أدعية مأثورة',
      actionText: 'قراءة الأدعية',
    },
    {
      id: 'personalDua',
      group: 'family',
      title: 'أدعيتي ومناجاتي الخاصة',
      subtitle: 'اكتب أدعيتك الخاصة بقلب حاضر واحفظها محلياً لترديدها في أوقات الإجابة.',
      icon: Heart,
      category: 'مناجاة شخصية',
      actionText: 'أدعيتي المحفوظة',
    },
    {
      id: 'persons',
      group: 'family',
      title: 'عنهم (سيرتهم ووفاء لهم)',
      subtitle: 'صفحات تذكارية ودعاء خالص لعمامي الأربعة رحمهم الله مع حفظ طيب ذكراهم.',
      icon: Users,
      category: 'تخليد ووفاء',
      actionText: 'سيرتهم والدعاء',
    },
    {
      id: 'owner_sadaqah',
      group: 'family',
      title: 'صدقة صاحب ومُنشئ المنصة',
      subtitle: 'دعوة طيبة وصدقة جارية لصاحب هذا العمل ولوالديه في حياته وبعد وفاته.',
      icon: Sparkles,
      category: 'صدقة جارية',
      actionText: 'عرض الصفحة',
    },
    {
      id: 'companion',
      group: 'family',
      title: 'خواطر وتذكير بالخير',
      subtitle: 'تذكير هادئ بالقرآن والورد وكلمات طيبة تشرح الصدر وتعينك على الطاعة.',
      icon: Sparkles,
      category: 'خواطر وتذكرة',
      actionText: 'عرض الخواطر',
    },
    {
      id: 'backup',
      group: 'family',
      title: 'النسخ الاحتياطي وحفظ البيانات',
      subtitle: 'تصدير نسخة احتياطية لعلاماتك وأدعيتك واسترجاعها بأمان على أي جهاز.',
      icon: FileJson,
      category: 'أمان وتخزين',
      actionText: 'إدارة النسخ',
    },
  ];

  const visiblePortals = useMemo(
    () => (portalGroup === 'all' ? portalCards : portalCards.filter((c) => c.group === portalGroup)),
    [portalGroup]
  );

  const portalFilterTabs: Array<{ key: PortalGroupKey; label: string; count: number }> = [
    { key: 'all', label: 'جميع الأقسام', count: portalCards.length },
    { key: 'quran', label: 'القرآن والبث', count: portalCards.filter((c) => c.group === 'quran').length },
    { key: 'worship', label: 'الذكر والمواقيت', count: portalCards.filter((c) => c.group === 'worship').length },
    { key: 'family', label: 'الدعاء والوفاء', count: portalCards.filter((c) => c.group === 'family').length },
  ];

  const quickLaunchItems = [
    { id: 'mushaf', label: 'المصحف المصور', sub: lastMushafPage > 1 ? `ص ${lastMushafPage}` : '٦٠٤ صفحة', icon: BookMarked },
    { id: 'recitations', label: 'التلاوات', sub: '٢٤٠+ قارئ', icon: Headphones },
    { id: 'prayer', label: 'مواقيت الصلاة', sub: prayerResult?.nextPrayer?.arabicName || 'الأذان', icon: Clock },
    { id: 'adhkar', label: 'الأذكار', sub: 'حصن المسلم', icon: CircleDot },
    { id: 'tasbeeh', label: 'السبحة', sub: `${quickTasbeehCount}`, icon: Disc },
    { id: 'haramain', label: 'بث الحرمين', sub: 'مباشر ٢٤/٧', icon: Tv, isLive: true },
  ];

  return (
    <div className="space-y-10 sm:space-y-14 pb-12">
      {/* Floating Apple Liquid Glass Toast */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 liquid-glass-hud text-stone-100 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-2 max-w-[92vw] text-center animate-fade-scale">
          <Sparkles className="w-4 h-4 text-[#E6BA56] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* =====================================================================
          1. HERO SANCTUARY — Focused Hierarchy, Immediate Actions & Family Honor
         ===================================================================== */}
      <section className="relative overflow-hidden pt-5 pb-10 sm:pt-10 sm:pb-14 border-b border-stone-200/70 dark:border-white/10 bg-[#F4F0E6] dark:bg-[#05140E]">
        {/* Architectural Backdrop */}
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          <img
            src={heroCourtyardImg}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-24 dark:opacity-28 scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#F8F5EC]/86 via-[#F6F2E8]/82 to-[#F6F4EF] dark:from-[#04120D]/82 dark:via-[#061A13]/84 dark:to-[#050F0B]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(180,123,21,0.12)_0%,transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(230,186,86,0.11)_0%,transparent_60%)]" />
        </div>

        <div className="absolute inset-0 opacity-[0.025] dark:opacity-[0.045] pointer-events-none flex items-center justify-center">
          <Star8Rosette className="w-[540px] h-[540px] text-emerald-950 dark:text-[#E6BA56]" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5 sm:space-y-6">
          {/* Top Live Utility Bar (Next Prayer + Search + Reflections) */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            {prayerResult && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onOpenPrayerTimes?.();
                }}
                className="inline-flex items-center gap-2 px-3.5 min-h-[38px] rounded-full apple-glass-orb text-stone-800 dark:text-[#F5EFE2] font-medium cursor-pointer native-tap"
                title="اضغط لعرض مواقيت الصلوات اليومية"
              >
                <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
                <span>
                  القادمة:{' '}
                  <strong className="text-emerald-900 dark:text-[#FCE7A8] tabular-nums">
                    {prayerResult.nextPrayer.arabicName} ({prayerResult.nextPrayer.time})
                  </strong>
                </span>
                <span className="text-stone-400 dark:text-stone-500 hidden sm:inline">·</span>
                <span className="hidden sm:inline text-amber-800 dark:text-[#E6BA56] font-semibold tabular-nums">
                  متبقي {prayerResult.nextPrayer.remainingFormatted}
                </span>
              </button>
            )}

            {onOpenSearch && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onOpenSearch();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full apple-glass-orb text-stone-700 dark:text-[#F0E9D8] font-medium cursor-pointer native-tap"
              >
                <Search className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
                <span>بحث سريع</span>
                <kbd className="hidden sm:inline px-1.5 py-0.5 text-[10px] font-mono bg-stone-200/70 dark:bg-white/10 rounded text-stone-600 dark:text-stone-300">
                  ⌘K
                </kbd>
              </button>
            )}

            {onOpenEgyptianCompanion && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onOpenEgyptianCompanion();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full apple-glass-orb text-stone-800 dark:text-[#FCE7A8] font-medium cursor-pointer native-tap"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
                <span>خواطر وتذكير</span>
              </button>
            )}
          </div>

          <BismillahHeader className="mb-0.5" />

          {/* Main Display Title & Warm Intention */}
          <div className="space-y-2.5 max-w-3xl mx-auto">
            <h1 className="font-amiri text-4xl sm:text-6xl lg:text-[66px] font-bold text-[#082B20] dark:text-[#FAF7F0] tracking-tight leading-[1.15]">
              صَدَقَةٌ جَارِيَة
            </h1>
            <p className="font-amiri text-lg sm:text-xl font-bold text-[#9A650E] dark:text-[#F3CF7A] tracking-wide">
              عائلة الشهاوي
            </p>
            <div className="h-0.5 w-28 sm:w-36 bg-gradient-to-r from-transparent via-amber-600/75 dark:via-[#E6BA56]/80 to-transparent mx-auto" />
            <p className="font-amiri text-base sm:text-lg text-stone-700 dark:text-[#E7E2D6] leading-relaxed pt-1">
              المكان ده اتعمل بحب وخلوص نية لوجه الله الكريم، صدقة جارية عن عائلة الشهاوي وأرواح حبايب قلبي عمامي الأربعة ربنا يرحمهم ويجعل قبورهم روضة من رياض الجنة.. يا رب يتقبل منكم ومننا ويجعل كل حرف وتسبيحة نور وبركة:
            </p>
          </div>

          {/* Primary Sanctuary Action Bar (Above the Fold!) */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('quran');
              }}
              className="px-6 min-h-[48px] rounded-full dmda-gold-gradient dmda-tactile-btn native-tap text-white font-amiri text-base sm:text-lg font-bold shadow-[0_12px_26px_-6px_rgba(162,107,13,0.52)] border border-amber-300/40 cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              <BookOpen className="w-4.5 h-4.5 text-amber-100 shrink-0" />
              <span>القرآن الكريم والمصحف</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('recitations');
              }}
              className="px-5 min-h-[48px] rounded-full apple-glass-orb native-tap text-stone-900 dark:text-[#FCE7A8] font-amiri text-base sm:text-lg font-bold cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              <Headphones className="w-4.5 h-4.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
              <span>التلاوات الخاشعة</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('haramain');
              }}
              className="px-5 min-h-[48px] rounded-full bg-emerald-950 hover:bg-emerald-900 text-white font-amiri text-base sm:text-lg font-bold shadow-md dmda-tactile-btn native-tap border border-white/15 cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
              </span>
              <span>بث الحرمين المباشر</span>
            </button>
          </div>

          {/* Continue Reading Resume Chips */}
          {(lastReadBookmark || lastMushafPage > 1) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {lastReadBookmark && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onSelectSurah(lastReadBookmark.surahNumber);
                    setActiveTab('quran');
                  }}
                  className="inline-flex items-center gap-2 px-4 min-h-[38px] rounded-full bg-emerald-950/90 hover:bg-emerald-900 text-stone-100 border border-amber-500/35 text-xs font-bold shadow-xs native-tap cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5 text-[#E6BA56] shrink-0" />
                  <span>
                    متابعة التلاوة: سورة {lastReadBookmark.surahName} (آية {lastReadBookmark.ayahNumber})
                  </span>
                  <ArrowLeft className="w-3.5 h-3.5 text-[#E6BA56] shrink-0" />
                </button>
              )}
              {lastMushafPage > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setActiveTab('mushaf');
                  }}
                  className="inline-flex items-center gap-2 px-4 min-h-[38px] rounded-full apple-glass-orb text-stone-800 dark:text-[#FCE7A8] text-xs font-bold native-tap cursor-pointer"
                >
                  <BookMarked className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
                  <span>المصحف المصور · ص {lastMushafPage}</span>
                  <ArrowLeft className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
                </button>
              )}
            </div>
          )}

          {/* Four Honored Family Members Memorial Grid (Compact 2x2 Mobile / 4-Col Desktop) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 pt-2">
            {HONORED_PERSONS.map((person, index) => (
              <button
                key={person.id}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onSelectPerson(person.id);
                  setActiveTab('persons');
                }}
                className="group relative p-3.5 sm:p-5 rounded-[22px] dmda-glass-card native-tap cursor-pointer text-center flex flex-col items-center justify-between"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 mb-2 rounded-xl bg-amber-500/12 dark:bg-[#E6BA56]/12 border border-amber-500/25 dark:border-[#E6BA56]/30 flex items-center justify-center text-amber-800 dark:text-[#F5D37B] font-amiri font-bold text-xs sm:text-sm group-hover:scale-105 transition-transform">
                  ٠{index + 1}
                </div>
                <h3 className="font-amiri text-base sm:text-xl font-bold text-stone-900 dark:text-[#FAF6EC] group-hover:text-amber-900 dark:group-hover:text-[#FCE7A8] transition-colors leading-snug">
                  {person.name}
                </h3>
                <div className="text-[11px] sm:text-xs text-amber-800/90 dark:text-[#E6BA56]/90 font-medium mt-0.5 line-clamp-1">
                  {person.relationTitle}
                </div>
                <div className="text-[11px] text-stone-600 dark:text-stone-300 font-semibold mt-2.5 flex items-center justify-center gap-1 group-hover:text-amber-800 dark:group-hover:text-[#FCE7A8] transition-colors">
                  <span>دعاء وإهداء</span>
                  <ArrowLeft className="w-3 h-3 transition-transform group-hover:-translate-x-1" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          1.5 NATIVE APP QUICK-ACCESS DOCK (6 Daily Worship Shortcuts)
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 sm:-mt-6">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 sm:gap-3">
          {quickLaunchItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="group p-3 sm:p-3.5 rounded-[22px] dmda-glass-card native-tap cursor-pointer flex flex-col items-center justify-center text-center gap-1.5 min-h-[86px]"
              >
                <div className="relative w-10 h-10 rounded-2xl bg-amber-500/12 dark:bg-white/[0.08] border border-amber-500/20 dark:border-white/12 text-amber-800 dark:text-[#F5D37B] flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Icon className="w-5 h-5 stroke-[1.9]" />
                  {item.isLive && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 ring-2 ring-white dark:ring-[#071510]" />
                    </span>
                  )}
                </div>
                <span className="font-amiri text-sm font-bold text-stone-900 dark:text-[#FAF6EC] leading-tight">
                  {item.label}
                </span>
                <span className="text-[10px] font-semibold text-stone-500 dark:text-stone-400 tabular-nums truncate max-w-full">
                  {item.sub}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          2. UNIFIED DAILY SPIRITUAL DASHBOARD (Time-Aware Banner + Wird + Dhikr)
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Context-Aware Time & Day Spiritual Banner */}
        {spiritualRecommendation && (
          <div className="p-4 sm:p-5 rounded-[26px] liquid-glass-panel flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 text-right border-amber-500/25">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 dark:bg-[#E6BA56]/15 border border-amber-500/25 text-amber-800 dark:text-[#F5D37B] flex items-center justify-center shrink-0">
                <spiritualRecommendation.icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-900 dark:text-[#F5D37B]">
                  {spiritualRecommendation.title}
                </div>
                <div className="text-xs sm:text-sm text-stone-700 dark:text-[#E5DFD3] leading-relaxed mt-0.5">
                  {spiritualRecommendation.desc}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                spiritualRecommendation.onClick();
              }}
              className="w-full sm:w-auto px-5 min-h-[42px] rounded-full dmda-gold-gradient text-white text-xs font-bold shrink-0 transition-all cursor-pointer shadow-xs dmda-tactile-btn native-tap whitespace-nowrap"
            >
              {spiritualRecommendation.actionText}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Daily Wird Tracker (7 Cols) */}
          <div className="lg:col-span-7 p-5 sm:p-6 rounded-[28px] liquid-glass-panel text-right flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-stone-200/70 dark:border-white/10 pb-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100">
                        ورد اليوم المبارك
                      </h2>
                      {wirdData.streakDays > 0 && (
                        <span className="text-xs font-semibold text-amber-800 dark:text-[#E6BA56] inline-flex items-center gap-1">
                          <span>·</span>
                          <Flame className="w-3.5 h-3.5 text-amber-600" />
                          <span className="tabular-nums">سلسلة {wirdData.streakDays} يوم</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-600 dark:text-stone-400">
                      أعمال يومية يسيرة تعمر أوقاتك بالذكر وإهداء الأجر
                    </p>
                  </div>
                </div>

                <div className="text-right sm:text-left shrink-0">
                  <span className="text-[11px] text-stone-500 dark:text-stone-400 block">الإنجاز اليومي</span>
                  <span className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {completedTasksCount} من ٤ ({tasksPercent}%)
                  </span>
                </div>
              </div>

              {/* Clean Progress Bar */}
              <div className="w-full bg-stone-200/70 dark:bg-white/10 h-2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-600 to-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${tasksPercent}%` }}
                />
              </div>

              {/* Checklist Rows */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    key: 'quran' as const,
                    title: 'تلاوة صفحة من القرآن',
                    sub: 'قراءة خاشعة من المصحف',
                    actionText: 'المصحف',
                    onAction: () => setActiveTab('mushaf'),
                  },
                  {
                    key: 'adhkar' as const,
                    title: 'الأذكار اليومية',
                    sub: 'أذكار الصباح والمساء',
                    actionText: 'الأذكار',
                    onAction: () => setActiveTab('adhkar'),
                  },
                  {
                    key: 'tasbeeh' as const,
                    title: '١٠٠ تسبيحة واستغفار',
                    sub: 'خفيفتان على اللسان',
                    actionText: 'السبحة',
                    onAction: () => setActiveTab('tasbeeh'),
                  },
                  {
                    key: 'dua' as const,
                    title: 'دعاء وإهداء ثواب',
                    sub: 'للأرواح الكريمة والوالدين',
                    actionText: 'إهداء',
                    onAction: () => onOpenDedication(),
                  },
                ].map((item) => {
                  const isDone = dailyTasks[item.key];
                  return (
                    <div
                      key={item.key}
                      onClick={() => toggleTask(item.key)}
                      className={`p-3 rounded-2xl transition-all cursor-pointer flex items-center justify-between gap-2.5 text-right select-none ${
                        isDone
                          ? 'bg-emerald-500/12 dark:bg-emerald-500/15 border border-emerald-500/35 text-emerald-950 dark:text-emerald-200'
                          : 'bg-white/65 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 hover:border-amber-500/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : 'border-2 border-stone-300 dark:border-stone-600 bg-white dark:bg-transparent'
                          }`}
                        >
                          {isDone && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-bold leading-tight truncate ${
                              isDone ? 'line-through opacity-80' : 'text-stone-900 dark:text-stone-100'
                            }`}
                          >
                            {item.title}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate mt-0.5">
                            {item.sub}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          item.onAction();
                        }}
                        className="px-2.5 py-1 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 text-[11px] font-bold shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        {item.actionText}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* One-Tap Fast Dhikr Station (5 Cols) */}
          <div className="lg:col-span-5 p-5 sm:p-6 rounded-[28px] liquid-glass-panel text-right flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-stone-200/70 dark:border-white/10 pb-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-800 dark:text-[#E6BA56] flex items-center justify-center shrink-0">
                    <Disc className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 truncate">
                      محطة الذكر السريع
                    </h2>
                    <p className="text-xs text-stone-600 dark:text-stone-400 truncate">
                      انقر على أي ذكر لتسجيله فوراً
                    </p>
                  </div>
                </div>

                <div className="text-left shrink-0">
                  <span className="text-[11px] text-stone-500 dark:text-stone-400 block">عدادك</span>
                  <span className="font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {quickTasbeehCount}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
                  'سُبْحَانَ اللَّهِ الْعَظِيمِ',
                  'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
                  'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
                  'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
                  'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
                ].map((phrase, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleQuickDhikr(phrase)}
                    className="p-2.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] hover:bg-emerald-50/90 dark:hover:bg-emerald-950/50 border border-stone-200/70 dark:border-white/10 hover:border-emerald-500/40 text-stone-900 dark:text-stone-100 transition-all active:scale-95 cursor-pointer text-center group"
                  >
                    <span className="font-amiri text-sm font-bold group-hover:text-emerald-800 dark:group-hover:text-emerald-300 block leading-snug">
                      {phrase}
                    </span>
                    <span className="text-[10px] text-stone-500 dark:text-stone-400 font-medium mt-0.5 block">
                      +١ تسبيحة
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-stone-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-stone-600 dark:text-stone-400">
                تريد السبحة الكاملة والعائمة؟
              </span>
              <button
                onClick={() => setActiveTab('tasbeeh')}
                className="font-bold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>فتح السبحة</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. ORGANIZED PLATFORM PORTALS HUB (Apple Liquid Glass Filter + Clean Grid)
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 text-right">
          <div>
            <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-stone-900 dark:text-stone-100">
              أبواب المنصة وأقسام الخير
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
              تنقّل بسلاسة بين أقسام القرآن والبث المباشر والأذكار والدعاء
            </p>
          </div>

          {/* Apple Liquid Glass Segmented Category Filter */}
          <div className="inline-flex items-center gap-1 p-1 rounded-full liquid-glass-track overflow-x-auto scrollbar-none max-w-full self-start md:self-auto">
            {portalFilterTabs.map((tab) => {
              const isSelected = portalGroup === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setPortalGroup(tab.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                      : 'text-stone-600 dark:text-stone-300 font-medium hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[10px] opacity-70 tabular-nums">{tab.count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Uniform Responsive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {visiblePortals.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  if (card.id === 'backup') {
                    onOpenBackup?.();
                  } else if (card.id === 'companion') {
                    onOpenEgyptianCompanion?.();
                  } else {
                    setActiveTab(card.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="group relative p-5 sm:p-6 rounded-[26px] dmda-glass-card native-tap cursor-pointer text-right flex flex-col justify-between transition-all duration-200"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/12 dark:bg-[#E6BA56]/12 border border-amber-500/20 dark:border-[#E6BA56]/25 text-amber-800 dark:text-[#F5D37B] flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                      <Icon className="w-5 h-5 stroke-[1.9]" />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-300 font-medium">
                      {card.isLive && (
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                        </span>
                      )}
                      <span>{card.category}</span>
                    </div>
                  </div>

                  <h3 className="font-amiri text-xl sm:text-2xl font-bold text-stone-900 dark:text-[#FAF6EC] group-hover:text-emerald-900 dark:group-hover:text-[#FCE7A8] transition-colors mb-1.5">
                    {card.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-stone-600 dark:text-[#D5DFDA] leading-relaxed mb-4">
                    {card.subtitle}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-stone-200/70 dark:border-white/10 text-xs font-bold text-amber-800 dark:text-[#F5D37B] group-hover:text-emerald-900 dark:group-hover:text-[#FCE7A8]">
                  <span>{card.actionText}</span>
                  <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          4. QUICK RECITATION SPOTLIGHT (Yaseen, Al-Mulk, Al-Waqiah)
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-6 sm:p-10 rounded-[32px] bg-[#051811] border border-white/15 text-stone-100 relative overflow-hidden shadow-2xl">
          <img
            src={lanternSanctuaryImg}
            alt="إضاءة مسجد هادئة للتلاوة الخاشعة"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-32 pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-[#04140E]/92 via-[#061D15]/84 to-[#04130D]/90 pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-5 space-y-2.5 text-right">
              <span className="text-xs tracking-wide text-[#E6BA56] font-semibold block">
                تلاوات خاشعة مهداه
              </span>
              <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-[#FAF8F2]">
                استمع لسور يس، والملك، والواقعة
              </h2>
              <p className="font-amiri text-stone-200/90 text-sm sm:text-base leading-relaxed">
                استمع بخشوع لأحب السور إلى القلوب بصوت كبار القراء، وأهدِ ثواب الاستماع لأرواح فقيد العائلة الكريمة.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { number: 36, name: 'يس', virtue: 'قلب القرآن ومغفرة للذنب' },
                { number: 67, name: 'الملك', virtue: 'المانعة من عذاب القبر' },
                { number: 56, name: 'الواقعة', virtue: 'سورة الرزق والنعيم' },
              ].map((s) => (
                <button
                  key={s.number}
                  onClick={() => playSurah(s.number)}
                  className="p-4 rounded-2xl liquid-glass-hud hover:border-[#E6BA56]/60 text-right transition-all cursor-pointer group dmda-tactile-btn"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-amiri text-lg font-bold text-white group-hover:text-[#E6BA56] transition-colors">
                      سورة {s.name}
                    </span>
                    <Volume2 className="w-4 h-4 text-[#E6BA56] group-hover:scale-110 transition-transform" />
                  </div>
                  <div className="text-xs text-emerald-100/75 leading-snug">
                    {s.virtue}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. DAILY TADABBUR STATION
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <TadabburStationCard
          onSelectSurah={onSelectSurah}
          onOpenMushaf={() => setActiveTab('mushaf')}
          showToast={showToast}
        />
      </section>

      {/* =====================================================================
          6. DEDICATION, KINSHIP & GENTLE REFLECTIONS (Balanced 2-Column Row)
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* General Opening Dedication Prayer */}
        <div className="p-6 sm:p-8 rounded-[28px] liquid-glass-panel text-center space-y-4">
          <div className="inline-flex items-center justify-center gap-2 text-amber-800 dark:text-[#E6BA56] text-xs font-bold">
            <Heart className="w-4 h-4 fill-amber-600/25" />
            <span>دعاء افتتاح المنصة الواصل لأرواحهم الكريمة</span>
          </div>

          <p className="font-amiri text-lg sm:text-xl text-stone-800 dark:text-stone-100 leading-relaxed max-w-3xl mx-auto">
            {GENERAL_DEDICATION_DUA}
          </p>

          <div className="pt-3 border-t border-stone-200/70 dark:border-white/10 flex flex-wrap items-center justify-center gap-3 text-xs text-amber-900 dark:text-[#E6BA56] font-medium">
            <button
              type="button"
              onClick={handleInstantAmeen}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full dmda-gold-gradient hover:brightness-110 text-white font-bold shadow-xs dmda-tactile-btn cursor-pointer"
            >
              <Heart className={`w-3.5 h-3.5 ${ameenSent ? 'fill-white text-white scale-110' : 'text-amber-100'} transition-transform`} />
              <span>{ameenSent ? 'تم تسجيل دعائك — آمين' : 'آمين يا رب العالمين (اضغط للدعاء)'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenDedication}
              className="px-4 py-2 rounded-full apple-glass-orb text-stone-800 dark:text-[#FCE7A8] font-bold cursor-pointer"
            >
              إهداء ثواب تلاوة أو ذكر
            </button>
          </div>
        </div>

        {/* Kinship Personalization + Gentle Reminders Side-by-Side */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Kinship & Tailored Prayer (7 Cols) */}
          <div className="lg:col-span-7 p-5 sm:p-6 rounded-[28px] liquid-glass-panel flex flex-col justify-between gap-4 text-right">
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-stone-200/70 dark:border-white/10 pb-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-800 dark:text-[#E6BA56] flex items-center justify-center shrink-0">
                    <Heart className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-amber-800 dark:text-[#E6BA56]">
                      {userProfileService.getConnectionBadge(profile)}
                    </div>
                    <h3 className="font-amiri text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 leading-snug">
                      {userProfileService.getGreetingText(profile)}
                    </h3>
                  </div>
                </div>

                {onOpenProfile && (
                  <button
                    onClick={onOpenProfile}
                    className="px-3.5 py-2 rounded-full apple-glass-orb text-amber-900 dark:text-[#E6BA56] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{profile.hasConfigured ? 'تخصيص الصلة' : 'حدد صلتك'}</span>
                  </button>
                )}
              </div>

              {/* Quick Party Switcher */}
              <div>
                <span className="text-xs text-stone-500 dark:text-stone-400 block mb-2 font-medium">
                  تخصيص الدعاء بلمسة واحدة:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'ramadan-elshahawy' as TargetUncleId, label: 'العم رمضان' },
                    { id: 'elshahawy-elshahawy' as TargetUncleId, label: 'العم الشهاوي' },
                    { id: 'elshafei-elshahawy' as TargetUncleId, label: 'العم الشافعي' },
                    { id: 'ahmed-elshahawy' as TargetUncleId, label: 'العم أحمد' },
                    { id: 'all' as TargetUncleId, label: 'الأربعة معاً' },
                  ].map((u) => {
                    const isActive = profile.targetUncleId === u.id;
                    return (
                      <button
                        key={u.id}
                        onClick={() => handleQuickSwitchParty(u.id)}
                        className={`text-xs px-3 py-1.5 rounded-full transition-all cursor-pointer font-medium whitespace-nowrap ${
                          isActive
                            ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                            : 'bg-white/60 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-white dark:hover:bg-white/[0.08]'
                        }`}
                      >
                        {u.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tailored Prayer Snippet */}
              <div className="pt-3 border-t border-stone-200/70 dark:border-white/10 space-y-2.5">
                <div className="text-xs font-bold text-amber-800 dark:text-[#E6BA56]">
                  دعاء مخصص لصلتك بـ ({UNCLE_NAMES[profile.targetUncleId]})
                </div>
                <p className="font-amiri text-base text-stone-800 dark:text-stone-200 leading-relaxed">
                  «{userProfileService.getSmartTailoredPrayers(profile)[0]?.arabic}»
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-200/70 dark:border-white/10">
              <button
                onClick={handleCopyPartyDua}
                className="px-3.5 py-2 rounded-full apple-glass-orb text-stone-700 dark:text-stone-200 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ الدعاء</span>
              </button>
              <button
                onClick={handleInstantDedicateParty}
                className="px-4 py-2 rounded-full dmda-gold-gradient hover:brightness-110 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shadow-xs dmda-tactile-btn"
              >
                <Heart className="w-3.5 h-3.5 text-amber-100" />
                <span>إهداء ثواب الزيارة الآن</span>
              </button>
            </div>
          </div>

          {/* Gentle Reflections & Companion (5 Cols) */}
          <div className="lg:col-span-5 p-5 sm:p-6 rounded-[28px] liquid-glass-panel flex flex-col justify-between gap-4 text-right">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-stone-200/70 dark:border-white/10 pb-3.5">
                <div className="min-w-0">
                  <h3 className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100">
                    خواطر وتذكير بالخير
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    كلمات طيبة تشرح الصدر وتعينك على الطاعة
                  </p>
                </div>
                <button
                  onClick={handleNextEgyptianEntry}
                  className="w-9 h-9 rounded-full apple-glass-orb text-stone-700 dark:text-[#E6BA56] flex items-center justify-center shrink-0 cursor-pointer"
                  title="خاطر آخر"
                  aria-label="خاطر آخر"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {/* Mood Selector */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {EGYPTIAN_MOODS.map((m) => {
                  const isSelected = egyptianMood === m.key;
                  return (
                    <button
                      key={m.key}
                      onClick={() => handleSelectEgyptianMood(m.key)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                        isSelected
                          ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                          : 'bg-white/60 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {/* Active Reflection Text */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-amber-800 dark:text-[#E6BA56]">
                    {egyptianEntry.title}
                  </span>
                  <span className="text-stone-400" aria-hidden="true">·</span>
                  <span className="text-stone-500 dark:text-stone-400">{egyptianEntry.badge}</span>
                </div>
                <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                  «{egyptianEntry.text}»
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-200/70 dark:border-white/10">
              <button
                onClick={() => {
                  playPeacefulChime();
                  if (egyptianEntry.actionType === 'quran' && egyptianEntry.targetSurahNumber) {
                    onSelectSurah(egyptianEntry.targetSurahNumber);
                    setActiveTab('quran');
                  } else {
                    setActiveTab(egyptianEntry.actionType);
                  }
                }}
                className="px-4 py-2 rounded-full bg-emerald-950 hover:bg-emerald-900 dark:bg-white/12 dark:hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#E6BA56]" />
                <span>{egyptianEntry.actionText}</span>
              </button>

              {onOpenEgyptianCompanion && (
                <button
                  onClick={onOpenEgyptianCompanion}
                  className="text-xs font-bold text-amber-800 dark:text-[#E6BA56] hover:underline cursor-pointer"
                >
                  عرض الكل
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          7. REAL LIVE IMPACT RECORD (Synced with hidden project metrics file)
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-[30px] liquid-glass-panel p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-right">
            <div className="space-y-1">
              <div className="text-xs font-bold text-amber-800 dark:text-[#E6BA56] inline-flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>سجل الأثر التفاعلي المباشر</span>
              </div>
              <h2 className="font-amiri text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">
                مشاهدات المنصة والأعمال الصالحة المهداة
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
                إحصائيات حقيقية محفوظة تتحدث تلقائياً مع كل زيارة، دعوة، تسبيحة، أو إهداء ثواب.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('dedications')}
              className="self-start sm:self-auto px-4 py-2 rounded-full apple-glass-orb text-xs font-bold text-amber-900 dark:text-[#FCE7A8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>عرض سجل الإهداءات</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5 text-center">
            {[
              { value: projectMetrics.views, label: 'زيارة ومشاهدة للمنصة' },
              { value: totalDedicationsDisplay, label: 'دعوة وإهداء ثواب' },
              { value: totalTasbeehDisplay, label: 'تسبيحة واستغفار' },
              { value: totalQuranDisplay, label: 'سورة وختمة مهداة' },
            ].map((metric) => (
              <div
                key={metric.label}
                className="p-4 sm:p-5 rounded-2xl bg-white/65 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10"
              >
                <div className="font-mono text-3xl sm:text-4xl font-bold text-amber-800 dark:text-[#E6BA56] tabular-nums">
                  {metric.value}
                </div>
                <div className="text-xs text-stone-700 dark:text-stone-300 font-semibold mt-1.5">
                  {metric.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ArabesqueDivider />
    </div>
  );
};
