import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Clock,
  MapPin,
  Sparkles,
  Volume2,
  Calendar,
  LocateFixed,
  RefreshCw,
  Bell,
  BellOff,
  BellRing,
  Compass,
  ShieldCheck,
  Play,
  Square,
  Sun,
  Moon,
  Sunrise,
  Sunset,
  Send,
  Settings2,
  Search,
  CalendarPlus,
  Wand2,
  X,
} from 'lucide-react';
import {
  POPULAR_CITIES,
  CALCULATION_METHODS,
  ADHAN_VOICES,
  PrayerTimesResult,
  AdhanVoice,
} from '../utils/prayerTimes';
import {
  prayerTimesService,
  PrayerSettings,
  PrayerAlertId,
  AddressSearchResult,
} from '../services/prayerTimesService';
import {
  backgroundNotificationBridge,
  BackgroundEngineStatus,
} from '../services/backgroundNotificationBridge';
import { CustomSelect } from '../components/CustomSelect';
import { QiblaCompassCard } from '../components/QiblaCompassCard';
import { NotificationsHubTab } from '../components/NotificationSettingsModal';

interface PrayerTimesPageProps {
  onOpenNotifications?: (tab?: NotificationsHubTab) => void;
}

export const PrayerTimesPage: React.FC<PrayerTimesPageProps> = ({
  onOpenNotifications,
}) => {
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimesResult>(() => prayerTimesService.getPrayerTimes());
  const [settings, setSettings] = useState<PrayerSettings>(() => prayerTimesService.getSettings());
  const [isAdhanPlaying, setIsAdhanPlaying] = useState<boolean>(prayerTimesService.isAdhanPlaying());
  const [activeVoice, setActiveVoice] = useState<AdhanVoice | null>(prayerTimesService.getPlayingVoice());
  const [bgStatus, setBgStatus] = useState<BackgroundEngineStatus>(() =>
    backgroundNotificationBridge.getStatus()
  );
  const [locationStatus, setLocationStatus] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isTestingNotification, setIsTestingNotification] = useState<boolean>(false);
  const [isExportingIcs, setIsExportingIcs] = useState<boolean>(false);
  const [isQuickActivating, setIsQuickActivating] = useState<boolean>(false);
  const [dismissedSetupBanner, setDismissedSetupBanner] = useState<boolean>(false);

  // Precise Address Search State
  const [addressQuery, setAddressQuery] = useState<string>('');
  const [addressResults, setAddressResults] = useState<AddressSearchResult[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState<boolean>(false);
  const [isAddressDropdownOpen, setIsAddressDropdownOpen] = useState<boolean>(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubTimes = prayerTimesService.subscribe((res, setts) => {
      setPrayerTimes(res);
      setSettings(setts);
    });

    const unsubAdhan = prayerTimesService.subscribeAdhan((playing, voice) => {
      setIsAdhanPlaying(playing);
      setActiveVoice(voice);
    });

    const unsubBg = backgroundNotificationBridge.subscribeStatus((status) => {
      setBgStatus(status);
    });

    return () => {
      unsubTimes();
      unsubAdhan();
      unsubBg();
    };
  }, []);

  // Debounced worldwide Arabic address search
  useEffect(() => {
    const q = addressQuery.trim();
    if (q.length < 2) {
      setAddressResults([]);
      setIsSearchingAddress(false);
      return;
    }

    let cancelled = false;
    setIsSearchingAddress(true);
    const timer = setTimeout(async () => {
      const results = await prayerTimesService.searchAddressLocation(q);
      if (!cancelled) {
        setAddressResults(results);
        setIsSearchingAddress(false);
        setIsAddressDropdownOpen(true);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [addressQuery]);

  // Close address dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setIsAddressDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeLocation = useMemo(() => {
    return prayerTimesService.getActiveLocation();
  }, [settings]);

  const nextScheduledAlert = useMemo(() => {
    return prayerTimesService.getNextScheduledAlert();
  }, [settings, prayerTimes]);

  const showToast = (msg: string, ms = 3800) => {
    setLocationStatus(msg);
    setTimeout(() => {
      setLocationStatus((prev) => (prev === msg ? null : prev));
    }, ms);
  };

  const handleSelectCity = async (cityId: string) => {
    await prayerTimesService.setCity(cityId);
  };

  const handleSelectMethod = async (methodId: number) => {
    await prayerTimesService.setMethod(methodId);
  };

  const handleSelectAddress = async (item: AddressSearchResult) => {
    setIsAddressDropdownOpen(false);
    setAddressQuery('');
    setAddressResults([]);
    await prayerTimesService.selectAddressResult(item);
    showToast(`تم ضبط المواقيت حسب العنوان الدقيق: ${item.fullAddress}`, 4500);
  };

  const handleDetectGPS = async () => {
    setIsLocating(true);
    setLocationStatus('جاري تحديد عنوانك الدقيق عبر GPS وضبط طريقة الحساب المعتمدة...');
    const res = await prayerTimesService.detectGPSLocation();
    setIsLocating(false);

    if (res.success) {
      showToast(
        `تم تحديد عنوانك الدقيق: ${res.fullAddress || res.label}${
          res.accuracyMeters ? ` (دقة ±${res.accuracyMeters}م)` : ''
        }`,
        4500
      );
    } else {
      showToast(res.error || 'تعذر تحديد الموقع الجغرافي', 5000);
    }
  };

  const handleQuickActivatePermissions = async () => {
    setIsQuickActivating(true);
    const perm = await prayerTimesService.setEnableNotifications(true);
    const gps = await prayerTimesService.detectGPSLocation();
    await backgroundNotificationBridge.refreshAllPermissions();
    setIsQuickActivating(false);

    if (perm && gps.success) {
      showToast(`تم تفعيل إشعارات الخلفية وتحديد عنوانك الدقيق: ${gps.label}`, 4500);
    } else if (perm) {
      showToast('تم تفعيل إشعارات الصلاة في الخلفية. يمكنك البحث باسم حيك أو مدينتك لضبط العنوان.', 4500);
    } else if (gps.success) {
      showToast(`تم تحديد عنوانك (${gps.label}). افتح مركز الأذونات للسماح بالإشعارات.`, 4500);
    } else {
      onOpenNotifications?.('permissions');
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await prayerTimesService.refresh();
    setIsRefreshing(false);
    showToast('تم تحديث المواقيت ومزامنة جدول الخلفية من AlAdhan API', 3200);
  };

  const handleToggleAdhan = (voiceId?: string) => {
    prayerTimesService.playAdhan(voiceId);
  };

  const handleToggleAutoSound = () => {
    const newVal = !settings.enableAdhanSound;
    prayerTimesService.setEnableAdhanSound(newVal);
    showToast(newVal ? 'تم تفعيل صوت الأذان التلقائي عند دخول الوقت' : 'تم إيقاف صوت الأذان التلقائي');
  };

  const handleToggleNotifications = async () => {
    const newVal = !settings.enableNotifications;
    const permitted = await prayerTimesService.setEnableNotifications(newVal);
    if (newVal && !permitted) {
      showToast('لم يتم منح إذن الإشعارات من المتصفح. افتح مركز الأذونات لطريقة التفعيل.', 4500);
    } else {
      showToast(
        newVal
          ? 'تم تفعيل إشعارات مواقيت الصلاة في الخلفية ومزامنة جدول اليوم'
          : 'تم إيقاف إشعارات مواقيت الصلاة'
      );
    }
  };

  const handleTogglePrayerBell = async (prayerId: PrayerAlertId, prayerName: string) => {
    const currentlyEnabled = settings.prayerAlerts[prayerId] !== false;
    const nextVal = !currentlyEnabled;
    prayerTimesService.setPrayerAlert(prayerId, nextVal);

    if (nextVal && !settings.enableNotifications) {
      const ok = await prayerTimesService.setEnableNotifications(true);
      if (ok) {
        showToast(`تم تفعيل إشعارات الخلفية وتنبيه ${prayerName}`);
        return;
      }
    }
    showToast(nextVal ? `تم تفعيل تنبيه ${prayerName}` : `تم كتم تنبيه ${prayerName}`);
  };

  const handleTestPrayerNotification = async () => {
    setIsTestingNotification(true);
    const ok = await prayerTimesService.sendTestPrayerNotification();
    setIsTestingNotification(false);
    if (ok) {
      showToast('تم إرسال إشعار الصلاة التجريبي عبر محرك الخلفية بنجاح!', 4000);
    } else {
      showToast('تعذر إرسال الإشعار التجريبي. تأكد من السماح بالإشعارات في المتصفح.', 4500);
    }
  };

  const handleExportICS = async () => {
    setIsExportingIcs(true);
    const ok = await prayerTimesService.export7DaysPrayerICS();
    setIsExportingIcs(false);
    if (ok) {
      showToast('تم تنزيل ملف تنبيهات ٧ أيام (.ics) لتقويم النظام كي تعمل حتى عند إغلاق المتصفح.', 5000);
    } else {
      showToast('تعذر تجهيز ملف التقويم حالياً.', 3500);
    }
  };

  const cityOptions = useMemo(() => {
    return POPULAR_CITIES.map((c) => ({
      value: c.id,
      label: c.name,
      sublabel: `${c.country} ${c.region ? `• ${c.region}` : ''}`,
    }));
  }, []);

  const methodOptions = useMemo(() => {
    return CALCULATION_METHODS.map((m) => ({
      value: m.id,
      label: m.name,
      badge: `فجر: ${m.fajrAngle}° | عشاء: ${m.ishaAngle}°`,
    }));
  }, []);

  const adhanVoiceOptions = useMemo(() => {
    return ADHAN_VOICES.map((v) => ({
      value: v.id,
      label: v.name,
      sublabel: `${v.country} (${v.durationApprox})`,
    }));
  }, []);

  const currentPrayerId = prayerTimes.currentPrayer?.id;
  const nextPrayerId = prayerTimes.nextPrayer.id;

  const prayerCards: {
    id: PrayerAlertId;
    name: string;
    icon: React.ElementType;
    time: string;
    time24: string;
    isNext: boolean;
    isCurrent: boolean;
    desc: string;
  }[] = [
    {
      id: 'fajr',
      name: 'صلاة الفجر',
      icon: Sunrise,
      time: prayerTimes.fajr,
      time24: prayerTimes.fajr24,
      isNext: nextPrayerId === 'fajr',
      isCurrent: currentPrayerId === 'fajr',
      desc: 'أولى فرائض اليوم المبارك',
    },
    {
      id: 'sunrise',
      name: 'الشروق',
      icon: Sun,
      time: prayerTimes.sunrise,
      time24: prayerTimes.sunrise24,
      isNext: nextPrayerId === 'sunrise',
      isCurrent: currentPrayerId === 'sunrise',
      desc: 'نهاية وقت الفجر وبداية الإشراق',
    },
    {
      id: 'dhuhr',
      name: 'صلاة الظهر',
      icon: Sun,
      time: prayerTimes.dhuhr,
      time24: prayerTimes.dhuhr24,
      isNext: nextPrayerId === 'dhuhr',
      isCurrent: currentPrayerId === 'dhuhr',
      desc: 'عند زوال الشمس عن كبد السماء',
    },
    {
      id: 'asr',
      name: 'صلاة العصر',
      icon: Sun,
      time: prayerTimes.asr,
      time24: prayerTimes.asr24,
      isNext: nextPrayerId === 'asr',
      isCurrent: currentPrayerId === 'asr',
      desc: 'الصلاة الوسطى المباركة',
    },
    {
      id: 'maghrib',
      name: 'صلاة المغرب',
      icon: Sunset,
      time: prayerTimes.maghrib,
      time24: prayerTimes.maghrib24,
      isNext: nextPrayerId === 'maghrib',
      isCurrent: currentPrayerId === 'maghrib',
      desc: 'مع غروب الشمس وموعد الإفطار',
    },
    {
      id: 'isha',
      name: 'صلاة العشاء',
      icon: Moon,
      time: prayerTimes.isha,
      time24: prayerTimes.isha24,
      isNext: nextPrayerId === 'isha',
      isCurrent: currentPrayerId === 'isha',
      desc: 'خاتمة الفرائض اليومية وقيام الليل',
    },
  ];

  const isBgReady = settings.enableNotifications && bgStatus.permission === 'granted';
  const showSetupBanner = !dismissedSetupBanner && (!isBgReady || !settings.customCoords);

  return (
    <div
      className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 text-right animate-in fade-in duration-200 select-none"
      dir="rtl"
    >
      {/* Hero Header — Royal Emerald Liquid Glass */}
      <div className="relative overflow-hidden rounded-3xl dmda-glass-emerald text-white p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-400/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-xl">
            <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-200/90">
              <span className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-[#E6BA56]">
                <Clock className="w-5 h-5" />
              </span>
              <span className="font-semibold">{prayerTimes.sourceLabel}</span>
              <span className="text-white/30">·</span>
              <span className="text-stone-300">توقيت محلي دقيق حسب العنوان · ١٢ ساعة</span>
            </div>

            <h1 className="font-amiri text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
              مواقيت الصلاة والأذان
            </h1>

            <p className="text-stone-300 text-xs sm:text-sm font-sans leading-relaxed">
              مواقيت شرعية دقيقة حسب إحداثيات عنوانك أو حيك عبر AlAdhan API، مع ضبط تلقائي لطريقة الحساب وإشعارات الخلفية وتنبيهات التقويم.
            </p>
          </div>

          {/* Hijri & Gregorian Date Glass Tile */}
          <div className="bg-black/35 border border-amber-500/30 backdrop-blur-md rounded-2xl p-5 text-center sm:text-right shrink-0 min-w-[245px] shadow-lg">
            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-amber-300 text-xs font-bold mb-2">
              <Calendar className="w-4 h-4 text-amber-400" />
              <span>التاريخ المبارك</span>
            </div>

            <div className="font-amiri text-xl font-bold text-amber-100 mb-1 leading-snug">
              {prayerTimes.hijriDate.fullFormatted}
            </div>

            <div className="text-xs text-stone-300 font-sans">
              {prayerTimes.gregorianDate.formatted}
            </div>

            <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-stone-400">
              <span>المنطقة الزمنية:</span>
              <span className="font-mono text-amber-300/90 font-bold">{prayerTimes.timezone}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Non-Intrusive 1-Click Permissions & Precise Location Assistant */}
      {showSetupBanner && (
        <div className="p-4 sm:p-5 rounded-3xl liquid-glass-panel border border-amber-500/35 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
              <Wand2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                اضبط أذونات الإشعارات وعنوانك الدقيق بضغطة واحدة
              </div>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                للحصول على أدق توقيت للأذان في منطقتك ووصول إشعارات الصلاة والأذكار تلقائياً في الخلفية.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full md:w-auto justify-end">
            <button
              type="button"
              onClick={handleQuickActivatePermissions}
              disabled={isQuickActivating}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <LocateFixed className={`w-4 h-4 ${isQuickActivating ? 'animate-spin' : ''}`} />
              <span>{isQuickActivating ? 'جاري الضبط...' : 'تفعيل الأذونات والموقع الدقيق'}</span>
            </button>
            {onOpenNotifications && (
              <button
                type="button"
                onClick={() => onOpenNotifications('permissions')}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-stone-900/5 dark:bg-white/10 hover:bg-stone-900/10 dark:hover:bg-white/15 border border-stone-300/70 dark:border-white/15 text-stone-800 dark:text-stone-100 text-xs font-bold transition cursor-pointer"
              >
                إعدادات الأذونات
              </button>
            )}
            <button
              type="button"
              onClick={() => setDismissedSetupBanner(true)}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              aria-label="إخفاء التذكير"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Unified Precise Address Search, City & Calculation Method Panel */}
      <div className="p-4 sm:p-6 rounded-3xl liquid-glass-panel space-y-4">
        {/* Precise Street / District / Village Search Bar */}
        <div ref={searchBoxRef} className="relative">
          <label className="text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>ابحث بعنوانك الدقيق (الحي، الشارع، القرية، أو أي مدينة بالعالم):</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={addressQuery}
                onChange={(e) => setAddressQuery(e.target.value)}
                onFocus={() => {
                  if (addressResults.length > 0) setIsAddressDropdownOpen(true);
                }}
                placeholder="مثال: المعادي القاهرة، حي الجامعة المنصورة، مدينة نصر، حي العليا الرياض..."
                className="w-full min-h-[44px] pr-10 pl-9 py-2.5 rounded-xl bg-white/80 dark:bg-stone-900/80 border border-stone-300/80 dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600 transition"
              />
              {isSearchingAddress && (
                <RefreshCw className="w-4 h-4 text-emerald-600 animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
              )}
              {!isSearchingAddress && addressQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setAddressQuery('');
                    setAddressResults([]);
                    setIsAddressDropdownOpen(false);
                  }}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleDetectGPS}
              disabled={isLocating}
              className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition cursor-pointer active:scale-95 disabled:opacity-50 shrink-0"
              title="تحديد عنوانك الجغرافي الدقيق عبر GPS"
            >
              <LocateFixed className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
              <span>{isLocating ? 'جاري التحديد...' : 'تحديد عنواني عبر GPS'}</span>
            </button>
          </div>

          {/* Search Results Dropdown */}
          {isAddressDropdownOpen && addressResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 z-30 rounded-2xl liquid-glass-panel border border-stone-200 dark:border-white/15 shadow-2xl overflow-hidden divide-y divide-stone-200/70 dark:divide-white/10">
              {addressResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectAddress(item)}
                  className="w-full p-3.5 text-right hover:bg-emerald-600/10 dark:hover:bg-white/10 transition flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 line-clamp-1">
                        {item.fullAddress}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-stone-400 shrink-0">
                    {item.lat.toFixed(3)}, {item.lng.toFixed(3)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* City Dropdown + Fiqh Method + Refresh */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 pt-2 border-t border-stone-200/60 dark:border-white/10">
          <div className="flex-1">
            <label className="text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>أو اختر من المدن والمحافظات السريعة:</span>
            </label>
            <CustomSelect<string>
              value={settings.customCoords ? 'custom' : settings.cityId}
              onChange={(newCityId) => handleSelectCity(newCityId)}
              options={
                settings.customCoords
                  ? [
                      {
                        value: 'custom',
                        label: settings.customCoords.label,
                        sublabel: settings.customCoords.fullAddress || 'عنوان دقيق مخصص',
                      },
                      ...cityOptions,
                    ]
                  : cityOptions
              }
              placeholder="اختر المحافظة أو المدينة..."
              searchable
              searchPlaceholder="اكتب اسم محافظتك (القاهرة، المنصورة، الإسكندرية...)"
            />
          </div>

          <div className="flex-1">
            <label className="text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>طريقة الحساب الفقهية (تُضبط تلقائياً حسب الدولة):</span>
            </label>
            <CustomSelect<number>
              value={settings.methodId}
              onChange={(newMethod) => handleSelectMethod(newMethod)}
              options={methodOptions}
              placeholder="اختر طريقة الحساب..."
            />
          </div>

          <div className="flex flex-col justify-end pt-0 lg:pt-5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="min-h-[42px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white/70 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200 font-bold text-xs transition-colors cursor-pointer active:scale-95 disabled:opacity-50"
              title="إعادة جلب المواقيت من AlAdhan API"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-amber-600' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed Active Precise Address Readout */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200/70 dark:border-white/10 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-stone-700 dark:text-stone-300 font-medium">
            <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>العنوان المعتمد:</span>
            <span className="font-bold text-stone-900 dark:text-stone-100">
              {settings.customCoords?.fullAddress || `${activeLocation.name} (${activeLocation.country})`}
            </span>
            <span className="text-stone-400 font-mono text-[11px] tabular-nums">
              ({activeLocation.latitude.toFixed(4)}°, {activeLocation.longitude.toFixed(4)}°)
            </span>
            {settings.customCoords?.accuracyMeters && (
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                · دقة ±{settings.customCoords.accuracyMeters}م
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-stone-600 dark:text-stone-400 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>القبلة:</span>
              <strong className="font-mono tabular-nums text-stone-900 dark:text-stone-100">
                {prayerTimes.qiblaDegrees}°
              </strong>
            </span>
            <span className="text-stone-300 dark:text-stone-700">·</span>
            <button
              type="button"
              onClick={() => onOpenNotifications?.('permissions')}
              className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>
                {isBgReady
                  ? bgStatus.swActive
                    ? 'إشعارات الخلفية نشطة'
                    : 'إشعارات الصلاة مفعّلة'
                  : 'تفعيل إشعارات الخلفية'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {locationStatus && (
        <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/30 text-amber-950 dark:text-amber-200 text-xs text-center animate-in fade-in flex items-center justify-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="font-semibold">{locationStatus}</span>
        </div>
      )}

      {/* Next Prayer Live Countdown Hero Card */}
      <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-[#23190B] via-[#1B150E] to-[#081711] text-white shadow-xl relative overflow-hidden border border-amber-500/30">
        <div className="absolute top-0 right-0 w-72 h-72 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-right">
            <div className="text-xs text-amber-300 font-semibold">
              الأذان القادم بإذن الله
            </div>

            <div className="font-amiri text-4xl sm:text-5xl font-bold text-amber-100">
              {prayerTimes.nextPrayer.arabicName}
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 text-xs text-amber-200/90">
              <span>
                موعد الأذان:{' '}
                <strong className="font-mono tabular-nums text-white text-sm">{prayerTimes.nextPrayer.time}</strong>
              </span>
              {prayerTimes.currentPrayer && (
                <>
                  <span className="text-white/30">·</span>
                  <span className="text-stone-300">
                    بعد صلاة {prayerTimes.currentPrayer.arabicName}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="bg-black/45 px-6 py-4 rounded-2xl border border-white/15 backdrop-blur-md text-center min-w-[205px]">
              <span className="text-xs text-amber-300 font-medium block mb-1">الوقت المتبقي للأذان</span>
              <span className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white tracking-wide block">
                {prayerTimes.nextPrayer.remainingFormatted}
              </span>

              <div className="mt-3 w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-amber-500 to-emerald-400 h-1.5 rounded-full transition-all duration-1000"
                  style={{ width: `${prayerTimes.nextPrayer.progressPercent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleToggleAdhan()}
              className={`min-h-[48px] flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl font-bold text-xs transition-all shadow-lg cursor-pointer active:scale-95 ${
                isAdhanPlaying
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white'
              }`}
              title={isAdhanPlaying ? 'إيقاف تشغيل الأذان' : 'الاستماع لصوت الأذان المبارك'}
            >
              {isAdhanPlaying ? (
                <>
                  <Square className="w-4 h-4 fill-white" />
                  <span>إيقاف الأذان</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>سماع الأذان الآن</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main 6 Prayers Grid with Per-Prayer Notification Toggles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {prayerCards.map((p) => {
          const IconComp = p.icon;
          const alertOn = settings.prayerAlerts[p.id] !== false;
          return (
            <div
              key={p.id}
              className={`p-4 rounded-2xl border transition-all text-center space-y-2 relative overflow-hidden ${
                p.isNext
                  ? 'liquid-glass-panel border-amber-500/70 shadow-xl ring-1 ring-amber-500/40'
                  : p.isCurrent
                  ? 'dmda-glass-card border-emerald-500/45 shadow-md'
                  : 'dmda-glass-card hover:border-amber-500/35'
              }`}
            >
              {p.isNext && (
                <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-500 to-emerald-400" />
              )}

              <button
                type="button"
                onClick={() => handleTogglePrayerBell(p.id, p.name)}
                className={`absolute top-2 left-2 w-8 h-8 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  alertOn && settings.enableNotifications
                    ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/25'
                    : alertOn
                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                    : 'bg-stone-200/70 dark:bg-white/5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-300'
                }`}
                title={alertOn ? `تنبيه ${p.name} مفعّل (اضغط للكتم)` : `تنبيه ${p.name} مكتوم (اضغط للتفعيل)`}
                aria-label={`تبديل تنبيه ${p.name}`}
              >
                {alertOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
              </button>

              <div className="w-9 h-9 mx-auto rounded-xl flex items-center justify-center bg-amber-500/12 dark:bg-white/8 text-amber-700 dark:text-amber-400">
                <IconComp className="w-4 h-4" />
              </div>

              <div
                className={`text-xs font-bold ${
                  p.isNext ? 'text-amber-900 dark:text-amber-300' : 'text-stone-800 dark:text-stone-200'
                }`}
              >
                {p.name}
              </div>

              <span className="font-mono tabular-nums text-xl font-bold text-stone-900 dark:text-stone-100 block tracking-tight">
                {p.time}
              </span>

              {p.isNext ? (
                <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 block">
                  الأذان القادم
                </span>
              ) : p.isCurrent ? (
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 block">
                  الوقت الحالي
                </span>
              ) : (
                <span className="text-[10px] text-stone-500 dark:text-stone-400 block font-sans">
                  {p.desc}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Secondary Islamic Timings Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl dmda-glass-card flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-stone-800 dark:text-stone-100">وقت الإمساك</div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400">قبل الفجر بـ ١٠ دقائق لصيام التطوع والفرض</div>
          </div>
          <span className="font-mono text-base font-bold text-amber-800 dark:text-[#E6BA56] tabular-nums shrink-0">
            {prayerTimes.imsak}
          </span>
        </div>

        <div className="p-4 rounded-2xl dmda-glass-card flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-stone-800 dark:text-stone-100">منتصف الليل الشرعي</div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400">نهاية وقت العشاء الاختياري وبدء جوف الليل</div>
          </div>
          <span className="font-mono text-base font-bold text-amber-800 dark:text-[#E6BA56] tabular-nums shrink-0">
            {prayerTimes.midnight}
          </span>
        </div>

        <div className="p-4 rounded-2xl dmda-glass-card flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-stone-800 dark:text-stone-100">الثلث الأخير من الليل</div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400">وقت التنزل الإلهي وقيام الليل وإجابة الدعاء</div>
          </div>
          <span className="font-mono text-base font-bold text-amber-800 dark:text-[#E6BA56] tabular-nums shrink-0">
            {prayerTimes.lastThird}
          </span>
        </div>
      </div>

      {/* Interactive Architectural Qibla Compass & Distance to Makkah */}
      <QiblaCompassCard
        qiblaDegrees={prayerTimes.qiblaDegrees}
        lat={activeLocation.latitude}
        lng={activeLocation.longitude}
        locationName={settings.customCoords?.fullAddress || `${activeLocation.name} (${activeLocation.country})`}
      />

      {/* Adhan Audio & Background Notifications Console */}
      <div className="p-5 sm:p-6 rounded-3xl liquid-glass-panel space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-stone-200/70 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-emerald-600/15 dark:bg-emerald-500/20 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
              <BellRing className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                إعدادات الأذان وإشعارات الخلفية والتقويم
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                اختر المؤذن، وفعّل إشعارات الخلفية أو صدّر تنبيهات ٧ أيام لتقويم النظام.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdhanPlaying && (
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                جاري تشغيل الأذان: {activeVoice?.name}
              </span>
            )}
            {onOpenNotifications && (
              <button
                type="button"
                onClick={() => onOpenNotifications('permissions')}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900/5 dark:bg-white/10 hover:bg-stone-900/10 dark:hover:bg-white/15 border border-stone-300/70 dark:border-white/15 text-stone-800 dark:text-stone-100 text-xs font-bold transition cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>مركز الأذونات والإشعارات</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Background Schedule Summary */}
        {nextScheduledAlert && isBgReady && (
          <div className="px-4 py-3 rounded-2xl bg-emerald-600/[0.08] dark:bg-emerald-500/10 border border-emerald-600/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-stone-800 dark:text-emerald-100">
              <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>
                الإشعار المجدول التالي: <strong>صلاة {nextScheduledAlert.prayerName}</strong> الساعة{' '}
                <strong className="font-mono tabular-nums">{nextScheduledAlert.timeFormatted}</strong>
              </span>
            </div>
            {nextScheduledAlert.preTimeFormatted && (
              <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                تذكير الاستعداد قبل الأذان بـ {nextScheduledAlert.preMinutes} دقائق ({nextScheduledAlert.preTimeFormatted})
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
              صوت المؤذن المعتمد للأذان:
            </label>
            <CustomSelect<string>
              value={settings.selectedAdhanVoice}
              onChange={(newVoiceId) => prayerTimesService.setAdhanVoice(newVoiceId)}
              options={adhanVoiceOptions}
              placeholder="اختر المؤذن..."
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-stone-800 dark:text-stone-200">
                تشغيل صوت الأذان تلقائياً
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                تشغيل الأذان عند دخول موعد الصلاة
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleAutoSound}
              aria-label="تبديل صوت الأذان التلقائي"
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                settings.enableAdhanSound ? 'bg-emerald-600' : 'bg-stone-300 dark:bg-stone-700'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                  settings.enableAdhanSound ? 'left-1' : 'right-1'
                }`}
              />
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-stone-800 dark:text-stone-200">
                إشعارات الصلاة في الخلفية
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                إشعار فوري عند دخول الوقت عبر Service Worker
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleNotifications}
              aria-label="تبديل إشعارات الصلاة في الخلفية"
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                isBgReady ? 'bg-emerald-600' : 'bg-stone-300 dark:bg-stone-700'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                  isBgReady ? 'left-1' : 'right-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Pre-prayer Reminder Row */}
        <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-stone-800 dark:text-stone-200">
              تذكير الاستعداد قبل الأذان
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400">
              يصلك إشعار مسبق للاستعداد للوضوء والصلاة قبل دخول الوقت
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { mins: 0, label: 'بدون' },
              { mins: 5, label: '٥ د' },
              { mins: 10, label: '١٠ د' },
              { mins: 15, label: '١٥ د' },
            ].map((opt) => {
              const active = settings.prePrayerMinutes === opt.mins;
              return (
                <button
                  key={opt.mins}
                  type="button"
                  onClick={() => prayerTimesService.setPrePrayerMinutes(opt.mins)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-600'
                      : 'bg-white/70 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:border-emerald-500/40'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Play Preview, Test Notification, Calendar Export & Volume Controls */}
        <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleToggleAdhan()}
              className="min-h-[42px] flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition shadow-xs cursor-pointer active:scale-95"
            >
              {isAdhanPlaying ? <Square className="w-3.5 h-3.5 fill-white" /> : <Play className="w-3.5 h-3.5 fill-white" />}
              <span>{isAdhanPlaying ? 'إيقاف التجربة' : 'تجربة صوت المؤذن'}</span>
            </button>

            <button
              type="button"
              onClick={handleTestPrayerNotification}
              disabled={isTestingNotification}
              className="min-h-[42px] flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs transition shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isTestingNotification ? 'جاري الإرسال...' : 'تجربة إشعار الصلاة'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportICS}
              disabled={isExportingIcs}
              className="min-h-[42px] flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900/5 dark:bg-white/10 hover:bg-stone-900/10 dark:hover:bg-white/15 border border-stone-300/70 dark:border-white/15 text-stone-800 dark:text-stone-100 font-bold text-xs transition cursor-pointer active:scale-95 disabled:opacity-50"
              title="إضافة تنبيهات الصلاة لمدة ٧ أيام لتقويم الهاتف لتعمل حتى عند إغلاق المتصفح"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{isExportingIcs ? 'جاري التجهيز...' : 'تنبيهات التقويم (.ics)'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-stone-600 dark:text-stone-400 text-xs">
            <Volume2 className="w-3.5 h-3.5" />
            <span>مستوى الصوت:</span>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={settings.volume}
              onChange={(e) => prayerTimesService.setVolume(parseFloat(e.target.value))}
              className="w-24 accent-amber-600 cursor-pointer"
            />
            <span className="font-mono tabular-nums text-stone-800 dark:text-stone-200 text-xs font-bold">
              {Math.round(settings.volume * 100)}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
