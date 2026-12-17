import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  BellRing,
  X,
  Sparkles,
  Clock,
  Volume2,
  Moon,
  CheckCircle2,
  AlertCircle,
  Heart,
  Send,
  Info,
  ShieldCheck,
  Check,
  RefreshCw,
  Sunrise,
  Sun,
  Sunset,
  Smartphone,
  MapPin,
  LocateFixed,
  CalendarPlus,
  Plus,
  Trash2,
  ShieldAlert,
  Wand2,
} from 'lucide-react';
import {
  notificationService,
  DhikrNotificationSettings,
} from '../services/notificationService';
import {
  prayerTimesService,
  PrayerSettings,
  PrayerAlertId,
} from '../services/prayerTimesService';
import {
  backgroundNotificationBridge,
  BackgroundEngineStatus,
} from '../services/backgroundNotificationBridge';
import { PrayerTimesResult } from '../utils/prayerTimes';
import { CustomSelect } from './CustomSelect';
import { PWAInstallButton } from './PWAInstallButton';

export type NotificationsHubTab = 'permissions' | 'prayer' | 'dhikr';

interface NotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: NotificationsHubTab;
}

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, h) => {
  const suffix = h >= 12 ? 'مساءً' : 'صباحاً';
  const display = h % 12 || 12;
  return {
    value: String(h),
    label: `${display}:00 ${suffix}`,
  };
});

const INTERVAL_PRESETS = [
  { mins: 5, label: '٥ دقائق' },
  { mins: 10, label: '١٠ دقائق' },
  { mins: 15, label: '١٥ دقيقة' },
  { mins: 30, label: '٣٠ دقيقة' },
  { mins: 60, label: 'ساعة' },
  { mins: 120, label: 'ساعتين' },
];

export const NotificationSettingsModal: React.FC<NotificationSettingsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'prayer',
}) => {
  const [activeTab, setActiveTab] = useState<NotificationsHubTab>(initialTab);
  const [dhikrSettings, setDhikrSettings] = useState<DhikrNotificationSettings>(() =>
    notificationService.getSettings()
  );
  const [prayerSettings, setPrayerSettings] = useState<PrayerSettings>(() =>
    prayerTimesService.getSettings()
  );
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimesResult>(() =>
    prayerTimesService.getPrayerTimes()
  );
  const [engineStatus, setEngineStatus] = useState<BackgroundEngineStatus>(() =>
    backgroundNotificationBridge.getStatus()
  );
  const [feedback, setFeedback] = useState<{ type: 'success' | 'warn'; text: string } | null>(null);
  const [isSendingTest, setIsSendingTest] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isRunningWizard, setIsRunningWizard] = useState<boolean>(false);
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);
  const [isExportingIcs, setIsExportingIcs] = useState<boolean>(false);

  // Custom interval & custom daily reminder inputs
  const [customMinutesInput, setCustomMinutesInput] = useState<string>(() =>
    String(notificationService.getSettings().intervalMinutes)
  );
  const [newReminderTitle, setNewReminderTitle] = useState<string>('');
  const [newReminderTime, setNewReminderTime] = useState<string>('09:00');
  const [countdownTick, setCountdownTick] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setFeedback(null);
    const currentDhikr = notificationService.getSettings();
    setDhikrSettings(currentDhikr);
    setCustomMinutesInput(String(currentDhikr.intervalMinutes));
    setPrayerSettings(prayerTimesService.getSettings());
    setPrayerTimes(prayerTimesService.getPrayerTimes());
    void backgroundNotificationBridge.refreshAllPermissions();

    const unsubDhikr = notificationService.subscribe((next) => {
      setDhikrSettings(next);
      setCustomMinutesInput(String(next.intervalMinutes));
    });
    const unsubPrayer = prayerTimesService.subscribe((res, setts) => {
      setPrayerTimes(res);
      setPrayerSettings(setts);
    });
    const unsubStatus = backgroundNotificationBridge.subscribeStatus(setEngineStatus);

    const timer = setInterval(() => {
      setCountdownTick((t) => t + 1);
    }, 1000);

    return () => {
      clearInterval(timer);
      unsubDhikr();
      unsubPrayer();
      unsubStatus();
    };
  }, [isOpen, initialTab]);

  const nextPrayerAlert = useMemo(
    () => prayerTimesService.getNextScheduledAlert(),
    [prayerSettings, prayerTimes]
  );

  const nextDhikrCountdown = useMemo(() => {
    void countdownTick;
    return notificationService.getNextCountdownInfo();
  }, [dhikrSettings, engineStatus.permission, countdownTick]);

  const activeLocation = useMemo(
    () => prayerTimesService.getActiveLocation(),
    [prayerSettings]
  );

  if (!isOpen) return null;

  const isNotifGranted = engineStatus.permission === 'granted';
  const isNotifDenied = engineStatus.permission === 'denied';
  const isGeoGranted = engineStatus.geoPermission === 'granted';
  const isGeoDenied = engineStatus.geoPermission === 'denied';

  const handleOneTapEnableAll = async () => {
    setIsRunningWizard(true);
    setFeedback(null);

    const messages: string[] = [];

    // 1. Notifications permission + enable Prayer & Dhikr background engines
    const perm = await backgroundNotificationBridge.requestPermission();
    if (perm === 'granted') {
      await prayerTimesService.setEnableNotifications(true);
      notificationService.saveSettings({ enabled: true, lastNotificationTimestamp: Date.now() });
      await backgroundNotificationBridge.requestPeriodicSync();
      messages.push('تم تفعيل إشعارات الخلفية ومواقيت الصلاة');
    } else {
      messages.push('لم يُمنح إذن الإشعارات من المتصفح');
    }

    // 2. Precise GPS Location
    const gpsRes = await prayerTimesService.detectGPSLocation();
    if (gpsRes.success) {
      messages.push(`تم تحديد عنوانك الدقيق: ${gpsRes.label}`);
    } else {
      messages.push('يمكنك تحديد عنوانك يدوياً من صفحة المواقيت');
    }

    await backgroundNotificationBridge.refreshAllPermissions();
    setIsRunningWizard(false);

    setFeedback({
      type: perm === 'granted' ? 'success' : 'warn',
      text: messages.join(' · '),
    });
  };

  const handleRequestGpsOnly = async () => {
    setIsLocatingGps(true);
    setFeedback(null);
    const res = await prayerTimesService.detectGPSLocation();
    await backgroundNotificationBridge.refreshAllPermissions();
    setIsLocatingGps(false);
    if (res.success) {
      setFeedback({
        type: 'success',
        text: `تم ضبط المواقيت حسب عنوانك الدقيق: ${res.fullAddress || res.label}`,
      });
    } else {
      setFeedback({
        type: 'warn',
        text: res.error || 'تعذر الوصول للموقع الجغرافي.',
      });
    }
  };

  const handleTogglePrayerNotifications = async (enabled: boolean) => {
    setFeedback(null);
    const ok = await prayerTimesService.setEnableNotifications(enabled);
    if (enabled && !ok) {
      setFeedback({
        type: 'warn',
        text: 'إذن الإشعارات غير مسموح به حالياً. يرجى السماح بالإشعارات من شريط عنوان المتصفح.',
      });
    } else if (enabled) {
      setFeedback({
        type: 'success',
        text: 'تم تفعيل إشعارات مواقيت الصلاة ومزامنة جدول اليوم مع محرك الخلفية.',
      });
    }
  };

  const handleToggleDhikrNotifications = async (enabled: boolean) => {
    setFeedback(null);
    if (enabled && !isNotifGranted) {
      const result = await notificationService.requestPermission();
      if (result !== 'granted') {
        setFeedback({
          type: 'warn',
          text: 'إذن الإشعارات غير مسموح به حالياً. يرجى تفعيله من إعدادات المتصفح.',
        });
        return;
      }
    }
    notificationService.saveSettings({
      enabled,
      ...(enabled ? { lastNotificationTimestamp: Date.now() } : {}),
    });
    if (enabled) {
      setFeedback({
        type: 'success',
        text: `تم تفعيل الإشعارات الدورية كل ${dhikrSettings.intervalMinutes} دقيقة ومزامنتها في الخلفية.`,
      });
    }
  };

  const handleApplyCustomMinutes = () => {
    const parsed = parseInt(customMinutesInput, 10);
    if (isNaN(parsed) || parsed < 1 || parsed > 720) {
      setFeedback({ type: 'warn', text: 'يرجى إدخال عدد دقائق صحيح بين ١ و ٧٢٠ دقيقة.' });
      return;
    }
    notificationService.saveSettings({
      intervalMinutes: parsed,
      lastNotificationTimestamp: Date.now(),
    });
    setFeedback({
      type: 'success',
      text: `تم ضبط الإشعار الفوري المتكرر كل ${parsed} دقيقة بنجاح.`,
    });
  };

  const handleAddDailyReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReminderTitle.trim()) {
      setFeedback({ type: 'warn', text: 'اكتب عنوان التذكير قبل الإضافة.' });
      return;
    }
    notificationService.addCustomDailyReminder(
      newReminderTitle.trim(),
      `موعد التذكير اليومي المخصص: ${newReminderTitle.trim()}`,
      newReminderTime
    );
    setNewReminderTitle('');
    setFeedback({
      type: 'success',
      text: `تمت إضافة تذكير يومي جديد الساعة ${newReminderTime} ومزامنته مع محرك الخلفية.`,
    });
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    setFeedback(null);
    await backgroundNotificationBridge.refreshAllPermissions();
    await backgroundNotificationBridge.ensureServiceWorkerReady();
    prayerTimesService.syncScheduleToBackground();
    notificationService.syncScheduleToBackground();
    await backgroundNotificationBridge.requestPeriodicSync();
    backgroundNotificationBridge.triggerBackgroundCheckNow();
    setTimeout(() => {
      setIsSyncing(false);
      setFeedback({
        type: 'success',
        text: 'تم فحص الأذونات ومزامنة مواقيت الصلاة والأذكار مع محرك الخلفية بنجاح.',
      });
    }, 350);
  };

  const handleExportCalendarICS = async () => {
    setIsExportingIcs(true);
    setFeedback(null);
    const ok = await prayerTimesService.export7DaysPrayerICS();
    setIsExportingIcs(false);
    if (ok) {
      setFeedback({
        type: 'success',
        text: 'تم تنزيل ملف تنبيهات الصلاة لمدة ٧ أيام (.ics). افتحه لإضافة التنبيهات لتقويم جهازك كي تعمل ١٠٠٪ حتى عند إغلاق المتصفح.',
      });
    } else {
      setFeedback({
        type: 'warn',
        text: 'تعذر تجهيز ملف التقويم حالياً. حاول مرة أخرى.',
      });
    }
  };

  const handleSendTest = async () => {
    setIsSendingTest(true);
    setFeedback(null);
    const success =
      activeTab === 'dhikr'
        ? await notificationService.sendTestNotification()
        : await prayerTimesService.sendTestPrayerNotification();
    setIsSendingTest(false);
    if (success) {
      setFeedback({
        type: 'success',
        text:
          activeTab === 'dhikr'
            ? 'وصل إشعار الذكر التجريبي بنجاح! تفقد شريط الإشعارات على جهازك.'
            : 'وصل إشعار الصلاة التجريبي عبر محرك الخلفية! يمكنك النقر عليه لسماع الأذان.',
      });
    } else {
      setFeedback({
        type: 'warn',
        text: 'تعذر إرسال الإشعار التجريبي. تأكد من السماح بالإشعارات في المتصفح وإيقاف وضع عدم الإزعاج.',
      });
    }
  };

  const prayerItems: { id: PrayerAlertId; label: string; time: string; icon: React.ElementType }[] = [
    { id: 'fajr', label: 'الفجر', time: prayerTimes.fajr, icon: Sunrise },
    { id: 'sunrise', label: 'الشروق', time: prayerTimes.sunrise, icon: Sun },
    { id: 'dhuhr', label: 'الظهر', time: prayerTimes.dhuhr, icon: Sun },
    { id: 'asr', label: 'العصر', time: prayerTimes.asr, icon: Sun },
    { id: 'maghrib', label: 'المغرب', time: prayerTimes.maghrib, icon: Sunset },
    { id: 'isha', label: 'العشاء', time: prayerTimes.isha, icon: Moon },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/65 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] flex flex-col liquid-glass-panel rounded-3xl shadow-2xl overflow-hidden text-stone-900 dark:text-stone-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200/70 dark:border-white/10 bg-white/45 dark:bg-black/25">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/15 dark:bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-amiri text-xl font-bold text-stone-900 dark:text-amber-200 leading-tight">
                مركز الأذونات وإشعارات الخلفية
              </h3>
              <p className="text-[11px] text-stone-600 dark:text-stone-400">
                ضبط السماح بالإشعارات والموقع الدقيق وجدولة مواقيت الصلاة والأذكار الفورية
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Tab Segmented Switcher */}
        <div className="px-4 sm:px-5 pt-3 pb-2.5 bg-white/25 dark:bg-black/15 border-b border-stone-200/60 dark:border-white/10">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-stone-200/60 dark:bg-white/5 border border-stone-300/60 dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                setActiveTab('permissions');
                setFeedback(null);
              }}
              className={`min-h-[40px] py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'permissions'
                  ? 'bg-stone-900 dark:bg-amber-600 text-white shadow-sm'
                  : 'text-stone-700 dark:text-stone-300 hover:bg-white/60 dark:hover:bg-white/10'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>الأذونات والخلفية</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('prayer');
                setFeedback(null);
              }}
              className={`min-h-[40px] py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'prayer'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-stone-700 dark:text-stone-300 hover:bg-white/60 dark:hover:bg-white/10'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>مواقيت الصلاة</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('dhikr');
                setFeedback(null);
              }}
              className={`min-h-[40px] py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'dhikr'
                  ? 'bg-amber-700 text-white shadow-sm'
                  : 'text-stone-700 dark:text-stone-300 hover:bg-white/60 dark:hover:bg-white/10'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>الأذكار والمواعيد</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs sm:text-sm">
          {/* TAB 1: PERMISSIONS & CLOSED-BROWSER ENGINE */}
          {activeTab === 'permissions' && (
            <div className="space-y-4">
              {/* 1-Click Guided Activation Banner */}
              <div className="p-4 sm:p-5 rounded-2xl dmda-glass-emerald text-white space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h4 className="font-amiri text-lg font-bold text-amber-200">
                      التفعيل السريع لجميع الأذونات والموقع الدقيق
                    </h4>
                    <p className="text-[11px] text-stone-200 leading-relaxed">
                      بضغطة واحدة نطلب إذن الإشعارات + الموقع الجغرافي الدقيق (GPS) ونزامن مواقيت الصلاة والأذكار مع محرك الخلفية.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOneTapEnableAll}
                    disabled={isRunningWizard}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl dmda-gold-gradient hover:brightness-110 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    <Wand2 className={`w-4 h-4 ${isRunningWizard ? 'animate-spin' : ''}`} />
                    <span>{isRunningWizard ? 'جاري التفعيل...' : 'تفعيل الأذونات الآن'}</span>
                  </button>
                </div>
              </div>

              {/* Permission Row 1: System Notifications */}
              <div className="p-4 rounded-2xl bg-white/65 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isNotifGranted
                        ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
                        : isNotifDenied
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <Bell className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-bold text-stone-900 dark:text-stone-100">
                      إذن الإشعارات الفورية
                    </div>
                    <div className="text-[11px] text-stone-600 dark:text-stone-400">
                      الحالة:{' '}
                      <strong
                        className={
                          isNotifGranted
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isNotifDenied
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }
                      >
                        {isNotifGranted
                          ? 'مسموح ومفعّل'
                          : isNotifDenied
                          ? 'محظور من إعدادات المتصفح'
                          : 'بانتظار السماح'}
                      </strong>
                    </div>
                  </div>
                </div>

                {!isNotifGranted ? (
                  <button
                    type="button"
                    onClick={() => handleTogglePrayerNotifications(true)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition cursor-pointer shrink-0"
                  >
                    السماح بالإشعارات
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>جاهز</span>
                  </span>
                )}
              </div>

              {/* Permission Row 2: Precise Geolocation */}
              <div className="p-4 rounded-2xl bg-white/65 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isGeoGranted
                        ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
                        : isGeoDenied
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-bold text-stone-900 dark:text-stone-100">
                      إذن الوصول للعنوان الدقيق (GPS)
                    </div>
                    <div className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                      العنوان الحالي:{' '}
                      <strong className="text-stone-900 dark:text-stone-200">
                        {prayerSettings.customCoords?.fullAddress || `${activeLocation.name}، ${activeLocation.country}`}
                      </strong>
                      {prayerSettings.customCoords?.accuracyMeters && (
                        <span className="text-stone-500 dark:text-stone-400 tabular-nums">
                          {' '}· دقة ±{prayerSettings.customCoords.accuracyMeters}م
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRequestGpsOnly}
                  disabled={isLocatingGps}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <LocateFixed className={`w-3.5 h-3.5 ${isLocatingGps ? 'animate-spin' : ''}`} />
                  <span>{isLocatingGps ? 'جاري التحديد...' : isGeoGranted ? 'تحديث العنوان' : 'السماح وتحديد الموقع'}</span>
                </button>
              </div>

              {/* Closed-Browser Delivery Stack */}
              <div className="p-4 rounded-2xl bg-white/65 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-xs text-stone-900 dark:text-stone-100">
                    <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>استمرار الإشعارات حتى عند إغلاق المتصفح</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <PWAInstallButton variant="compact" />
                    <button
                      type="button"
                      onClick={handleManualSync}
                      disabled={isSyncing}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-200/75 dark:bg-white/10 hover:bg-stone-300/75 dark:hover:bg-white/15 text-stone-800 dark:text-stone-200 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>فحص ومزامنة</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-stone-200/70 dark:border-white/10 text-[11px]">
                  <div>
                    <span className="text-stone-500 dark:text-stone-400 block">محرك الخلفية (SW)</span>
                    <strong className="text-stone-900 dark:text-stone-200">
                      {engineStatus.swActive ? 'نشط ومثبّت' : 'جاري التهيئة'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-stone-500 dark:text-stone-400 block">المزامنة الدورية</span>
                    <strong className="text-stone-900 dark:text-stone-200">
                      {engineStatus.periodicSyncRegistered
                        ? 'مفعّلة بالنظام'
                        : engineStatus.triggersSupported
                        ? 'مجدول النظام مدعوم'
                        : 'مؤقت خلفي + PWA'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-stone-500 dark:text-stone-400 block">وضع التطبيق</span>
                    <strong className="text-stone-900 dark:text-stone-200">
                      {engineStatus.isStandalone ? 'تطبيق مثبّت (PWA)' : 'متصفح الويب'}
                    </strong>
                  </div>
                </div>

                {/* Native OS 7-Day Calendar Alarms (.ics) — 100% Guaranteed Closed-Browser */}
                <div className="pt-3 border-t border-stone-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-stone-900 dark:text-amber-200">
                      ضمان ١٠٠٪ للتنبيه عند إغلاق المتصفح والهاتف (تقويم النظام .ics)
                    </div>
                    <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                      في بعض هواتف أندرويد والآيفون، يوقف النظام المتصفح تماماً عند إغلاقه. أضف مواقيت ٧ أيام لتقويم جهازك بضغطة واحدة ليصلك تنبيه أصلي من النظام حتى بدون إنترنت.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCalendarICS}
                    disabled={isExportingIcs}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <CalendarPlus className="w-4 h-4" />
                    <span>{isExportingIcs ? 'جاري التجهيز...' : 'إضافة ٧ أيام للتقويم'}</span>
                  </button>
                </div>
              </div>

              {/* Unblock Instructions if any permission is denied */}
              {(isNotifDenied || isGeoDenied) && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-900 dark:text-rose-200 text-xs space-y-2">
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>كيفية فك حظر الأذونات في المتصفح:</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed opacity-95">
                    <li>اضغط على أيقونة الإعدادات أو القفل بجانب رابط الموقع في أعلى المتصفح.</li>
                    <li>افتح «الأذونات (Permissions)» وغيّر «الإشعارات» و«الموقع الجغرافي» إلى «السماح (Allow)».</li>
                    <li>اضغط «فحص ومزامنة» بالأعلى أو أعد تحميل الصفحة ليتم التفعيل فوراً.</li>
                  </ol>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PRAYER TIMES BACKGROUND NOTIFICATIONS */}
          {activeTab === 'prayer' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-600/[0.08] dark:bg-emerald-500/10 border border-emerald-600/25 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-bold text-stone-900 dark:text-stone-100">
                    تفعيل إشعارات مواقيت الصلاة في الخلفية
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                    تُرسل الإشعارات تلقائياً حسب عنوانك المعتمد:{' '}
                    <strong className="text-stone-900 dark:text-emerald-300">
                      {prayerSettings.customCoords?.fullAddress || activeLocation.name}
                    </strong>
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={prayerSettings.enableNotifications && isNotifGranted}
                    onChange={(e) => handleTogglePrayerNotifications(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-12 h-6 bg-stone-300 dark:bg-stone-700 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600" />
                </label>
              </div>

              {nextPrayerAlert && isNotifGranted && (
                <div className="px-4 py-3 rounded-2xl bg-white/65 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-stone-700 dark:text-stone-300">
                    <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>
                      التنبيه القادم:{' '}
                      <strong className="text-stone-900 dark:text-white">صلاة {nextPrayerAlert.prayerName}</strong>{' '}
                      الساعة{' '}
                      <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                        {nextPrayerAlert.timeFormatted}
                      </strong>
                    </span>
                  </div>
                  {nextPrayerAlert.preTimeFormatted && (
                    <span className="text-[11px] text-amber-800 dark:text-amber-300 font-semibold tabular-nums">
                      تذكير الاستعداد: {nextPrayerAlert.preTimeFormatted}
                    </span>
                  )}
                </div>
              )}

              {/* Pre-Prayer Reminder Selector */}
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>تذكير الاستعداد قبل الأذان:</span>
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-stone-400">للصلوات الخمس</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { mins: 0, label: 'بدون' },
                    { mins: 5, label: '٥ دقائق' },
                    { mins: 10, label: '١٠ دقائق' },
                    { mins: 15, label: '١٥ دقيقة' },
                  ].map((opt) => {
                    const active = prayerSettings.prePrayerMinutes === opt.mins;
                    return (
                      <button
                        key={opt.mins}
                        type="button"
                        onClick={() => prayerTimesService.setPrePrayerMinutes(opt.mins)}
                        className={`min-h-[40px] py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-emerald-700 text-white border-emerald-600 shadow-xs'
                            : 'bg-white/70 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:border-emerald-500/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Per-Prayer Toggles Grid */}
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 space-y-3">
                <span className="block text-xs font-bold text-stone-800 dark:text-stone-200">
                  تخصيص التنبيه لكل صلاة:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {prayerItems.map((item) => {
                    const IconComp = item.icon;
                    const enabled = prayerSettings.prayerAlerts[item.id] !== false;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => prayerTimesService.setPrayerAlert(item.id, !enabled)}
                        className={`min-h-[54px] p-3 rounded-2xl border flex items-center justify-between gap-2 transition cursor-pointer text-right ${
                          enabled
                            ? 'bg-emerald-600/10 dark:bg-emerald-500/15 border-emerald-600/35 text-stone-900 dark:text-emerald-100'
                            : 'bg-white/60 dark:bg-white/[0.02] border-stone-200 dark:border-white/10 text-stone-500 dark:text-stone-400'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <IconComp
                            className={`w-4 h-4 shrink-0 ${
                              enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-400'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{item.label}</div>
                            <div className="font-mono text-[11px] tabular-nums opacity-85">{item.time}</div>
                          </div>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                            enabled
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : 'border-stone-300 dark:border-stone-700'
                          }`}
                        >
                          {enabled && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Auto Adhan Audio + Calendar Export */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-stone-800 dark:text-stone-200">
                      <Volume2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>تشغيل صوت الأذان تلقائياً</span>
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      عند دخول الوقت أو النقر على الإشعار
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={prayerSettings.enableAdhanSound}
                      onChange={(e) => prayerTimesService.setEnableAdhanSound(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-stone-300 dark:bg-stone-700 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600" />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleExportCalendarICS}
                  disabled={isExportingIcs}
                  className="p-4 rounded-2xl bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/30 flex items-center justify-between gap-3 text-right transition cursor-pointer disabled:opacity-50"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-xs text-amber-950 dark:text-amber-200">
                      إضافة ٧ أيام لتقويم الهاتف (.ics)
                    </div>
                    <p className="text-[11px] text-stone-600 dark:text-stone-400">
                      تنبيه أصلي من النظام حتى عند إغلاق المتصفح
                    </p>
                  </div>
                  <CalendarPlus className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: PERIODIC INTERVALS & FIXED DAILY REMINDERS */}
          {activeTab === 'dhikr' && (
            <div className="space-y-4">
              {/* Master Toggle + Live Countdown */}
              <div className="p-4 rounded-2xl bg-amber-600/[0.08] dark:bg-amber-500/10 border border-amber-600/25 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-bold text-stone-900 dark:text-stone-100">
                      تفعيل الإشعارات الفورية الدورية والمواعيد اليومية
                    </div>
                    <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                      يصلك تذكير فوري كل مدة محددة تختارها بالإضافة إلى مواعيد الأذكار اليومية الثابتة.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={dhikrSettings.enabled && isNotifGranted}
                      onChange={(e) => handleToggleDhikrNotifications(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-12 h-6 bg-stone-300 dark:bg-stone-700 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600" />
                  </label>
                </div>

                {nextDhikrCountdown && (
                  <div className="pt-2.5 border-t border-amber-600/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>الإشعار التلقائي القادم بعد:</span>
                    </span>
                    <strong className="font-mono tabular-nums text-amber-900 dark:text-amber-200">
                      {nextDhikrCountdown.remainingLabel}
                    </strong>
                  </div>
                )}
              </div>

              {/* Flexible Interval Selector (Presets + Exact Custom Minutes) */}
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>إرسال إشعار فوري كل وقت محدد:</span>
                  </span>
                  <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 tabular-nums">
                    الحالي: كل {dhikrSettings.intervalMinutes} دقيقة
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {INTERVAL_PRESETS.map((preset) => {
                    const active = dhikrSettings.intervalMinutes === preset.mins;
                    return (
                      <button
                        key={preset.mins}
                        type="button"
                        onClick={() => {
                          notificationService.saveSettings({
                            intervalMinutes: preset.mins,
                            lastNotificationTimestamp: Date.now(),
                          });
                          setFeedback({
                            type: 'success',
                            text: `تم ضبط التكرار كل ${preset.label} بنجاح.`,
                          });
                        }}
                        className={`min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-amber-700 text-white border-amber-600'
                            : 'bg-white/70 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:border-amber-500/40'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Custom exact minutes input */}
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[11px] text-stone-600 dark:text-stone-400 shrink-0">
                    أو حدد دقائق مخصصة:
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={customMinutesInput}
                    onChange={(e) => setCustomMinutesInput(e.target.value)}
                    className="w-24 px-3 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-mono tabular-nums text-center text-stone-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                    aria-label="عدد الدقائق المخصص"
                  />
                  <span className="text-[11px] text-stone-500">دقيقة</span>
                  <button
                    type="button"
                    onClick={handleApplyCustomMinutes}
                    className="px-3.5 py-1.5 rounded-xl bg-stone-900 dark:bg-amber-600 hover:opacity-90 text-white text-xs font-bold transition cursor-pointer"
                  >
                    حفظ
                  </button>
                </div>
              </div>

              {/* Fixed Daily Clock-Time Reminders */}
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>مواعيد يومية ثابتة بالساعة:</span>
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-stone-400">تعمل يومياً في وقتها</span>
                </div>

                <div className="space-y-2">
                  {dhikrSettings.dailyReminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="p-2.5 rounded-xl bg-white/75 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={rem.enabled}
                          onChange={(e) =>
                            notificationService.updateDailyReminder(rem.id, { enabled: e.target.checked })
                          }
                          className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                            {rem.title}
                          </div>
                          {rem.fridayOnly && (
                            <span className="text-[10px] text-amber-700 dark:text-amber-300">يوم الجمعة فقط</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="time"
                          value={rem.time}
                          onChange={(e) =>
                            notificationService.updateDailyReminder(rem.id, { time: e.target.value })
                          }
                          className="px-2 py-1 rounded-lg bg-stone-100 dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-mono tabular-nums text-stone-900 dark:text-stone-100"
                          aria-label={`وقت ${rem.title}`}
                        />
                        {rem.isCustom && (
                          <button
                            type="button"
                            onClick={() => notificationService.removeDailyReminder(rem.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                            aria-label={`حذف ${rem.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add custom daily timed reminder */}
                <form onSubmit={handleAddDailyReminder} className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200/70 dark:border-white/10">
                  <input
                    type="text"
                    value={newReminderTitle}
                    onChange={(e) => setNewReminderTitle(e.target.value)}
                    placeholder="إضافة موعد يومي مخصص (مثلاً: ورد القرآن اليومي)"
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs text-stone-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                  />
                  <input
                    type="time"
                    value={newReminderTime}
                    onChange={(e) => setNewReminderTime(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-mono tabular-nums text-stone-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة</span>
                  </button>
                </form>
              </div>

              {/* Categories */}
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 space-y-3">
                <span className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>الأذكار والأدعية المفعّلة في التكرار:</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {[
                    { key: 'salawat' as const, label: 'الصلاة على النبي ﷺ', icon: Heart },
                    { key: 'istighfar' as const, label: 'الاستغفار وسيد الاستغفار', icon: Sparkles },
                    { key: 'tasbeeh' as const, label: 'التسبيح والتحميد', icon: Bell },
                    { key: 'hawqala' as const, label: 'الحوقلة (لا حول ولا قوة إلا بالله)', icon: ShieldCheck },
                    { key: 'baqiyat' as const, label: 'الباقيات الصالحات', icon: Sparkles },
                    { key: 'deceasedDuas' as const, label: 'أدعية المغفور لهم وعائلة الشهاوي', icon: Heart },
                  ].map((item) => {
                    const checked = dhikrSettings.categories[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          notificationService.saveSettings({
                            categories: {
                              ...dhikrSettings.categories,
                              [item.key]: !checked,
                            },
                          })
                        }
                        className={`min-h-[42px] p-2.5 rounded-xl border flex items-center justify-between transition cursor-pointer text-right ${
                          checked
                            ? 'bg-amber-500/15 border-amber-500/40 text-stone-900 dark:text-amber-200'
                            : 'bg-white/60 dark:bg-white/[0.02] border-stone-200 dark:border-white/10 text-stone-500 dark:text-stone-400'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <item.icon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </div>
                        <div
                          className={`w-4 h-4 rounded-md flex items-center justify-center border shrink-0 ${
                            checked
                              ? 'bg-amber-600 border-amber-500 text-white'
                              : 'border-stone-300 dark:border-stone-700'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quiet Hours */}
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-stone-800 dark:text-stone-200">
                      <Moon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>ساعات الهدوء الليلية</span>
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      توقف الأذكار المتكررة وقت النوم فقط (ولا تؤثر على تنبيه الفجر).
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={dhikrSettings.quietHoursEnabled}
                      onChange={(e) =>
                        notificationService.saveSettings({ quietHoursEnabled: e.target.checked })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-stone-300 dark:bg-stone-700 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600" />
                  </label>
                </div>

                {dhikrSettings.quietHoursEnabled && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-200/70 dark:border-white/10">
                    <div>
                      <span className="block text-[11px] font-bold text-stone-600 dark:text-stone-400 mb-1">
                        بداية الهدوء:
                      </span>
                      <CustomSelect<string>
                        value={String(dhikrSettings.quietStartHour)}
                        options={HOUR_OPTIONS}
                        onChange={(v) =>
                          notificationService.saveSettings({ quietStartHour: parseInt(v, 10) })
                        }
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] font-bold text-stone-600 dark:text-stone-400 mb-1">
                        نهاية الهدوء:
                      </span>
                      <CustomSelect<string>
                        value={String(dhikrSettings.quietEndHour)}
                        options={HOUR_OPTIONS}
                        onChange={(v) =>
                          notificationService.saveSettings({ quietEndHour: parseInt(v, 10) })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
                  : 'bg-amber-500/12 border-amber-500/35 text-amber-900 dark:text-amber-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Transparent Note */}
          <div className="p-3.5 rounded-2xl bg-stone-100/80 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 text-[11px] text-stone-600 dark:text-stone-400 space-y-1 leading-relaxed">
            <div className="flex items-center gap-1.5 text-stone-800 dark:text-amber-300 font-bold">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>نصيحة لضمان وصول كل إشعار:</span>
            </div>
            <p>
              لأفضل تجربة خلفية على الموبايل والكمبيوتر: ثبّت المنصة كتطبيق (PWA) واسمح بالإشعارات والموقع الدقيق. ولضمان وصول تنبيهات الصلاة ١٠٠٪ حتى عند إغلاق المتصفح تماماً على أندرويد وآيفون، استخدم زر «إضافة ٧ أيام للتقويم» لإضافتها مباشرة لتنبيهات النظام.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-stone-200/70 dark:border-white/10 bg-white/45 dark:bg-black/25 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSendTest}
            disabled={isSendingTest}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-stone-900/5 dark:bg-white/10 hover:bg-stone-900/10 dark:hover:bg-white/15 border border-stone-300/70 dark:border-white/15 text-stone-800 dark:text-stone-100 text-xs font-bold flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5 text-emerald-700 dark:text-amber-400" />
            <span>
              {isSendingTest
                ? 'جاري الإرسال...'
                : activeTab === 'dhikr'
                ? 'إرسال إشعار ذكر تجريبي'
                : 'إرسال إشعار صلاة تجريبي'}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-6 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition cursor-pointer shadow-sm"
          >
            حفظ وإغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
