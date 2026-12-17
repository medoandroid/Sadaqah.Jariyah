import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Clock,
  MapPin,
  Sparkles,
  Volume2,
  LocateFixed,
  RefreshCw,
  Play,
  Square,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Bell,
  Search,
  CalendarPlus,
  Loader2,
  CheckCircle2
} from 'lucide-react';
import {
  POPULAR_CITIES,
  CALCULATION_METHODS,
  PrayerTimesResult,
  AdhanVoice,
} from '../utils/prayerTimes';
import {
  prayerTimesService,
  PrayerSettings,
  AddressSearchResult,
} from '../services/prayerTimesService';
import { CustomSelect } from './CustomSelect';
import type { NotificationsHubTab } from './NotificationSettingsModal';

interface PrayerTimesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenNotifications?: (tab?: NotificationsHubTab) => void;
}

export const PrayerTimesModal: React.FC<PrayerTimesModalProps> = ({
  isOpen,
  onClose,
  onOpenNotifications,
}) => {
  const [prayerData, setPrayerData] = useState<PrayerTimesResult>(() => prayerTimesService.getPrayerTimes());
  const [settings, setSettings] = useState<PrayerSettings>(() => prayerTimesService.getSettings());
  const [isAdhanPlaying, setIsAdhanPlaying] = useState<boolean>(prayerTimesService.isAdhanPlaying());
  const [, setActiveVoice] = useState<AdhanVoice | null>(prayerTimesService.getPlayingVoice());
  const [locationStatus, setLocationStatus] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isExportingIcs, setIsExportingIcs] = useState<boolean>(false);

  // Precise address search state
  const [addressQuery, setAddressQuery] = useState<string>('');
  const [addressResults, setAddressResults] = useState<AddressSearchResult[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState<boolean>(false);
  const [showAddressDropdown, setShowAddressDropdown] = useState<boolean>(false);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsubTimes = prayerTimesService.subscribe((res, setts) => {
      setPrayerData(res);
      setSettings(setts);
    });

    const unsubAdhan = prayerTimesService.subscribeAdhan((playing, voice) => {
      setIsAdhanPlaying(playing);
      setActiveVoice(voice);
    });

    return () => {
      unsubTimes();
      unsubAdhan();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowAddressDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    const trimmed = addressQuery.trim();
    if (trimmed.length < 2) {
      setAddressResults([]);
      setIsSearchingAddress(false);
      return;
    }

    setIsSearchingAddress(true);
    searchTimeoutRef.current = setTimeout(async () => {
      const results = await prayerTimesService.searchAddressLocation(trimmed);
      setAddressResults(results);
      setIsSearchingAddress(false);
      setShowAddressDropdown(true);
    }, 450);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [addressQuery]);

  const activeLocation = useMemo(() => {
    return prayerTimesService.getActiveLocation();
  }, [settings]);

  const showToast = (msg: string, ms = 3800) => {
    setLocationStatus(msg);
    setTimeout(() => setLocationStatus((curr) => (curr === msg ? null : curr)), ms);
  };

  const handleSelectCity = async (cityId: string) => {
    await prayerTimesService.setCity(cityId);
  };

  const handleSelectMethod = async (methodId: number) => {
    await prayerTimesService.setMethod(methodId);
  };

  const handleSelectAddress = async (item: AddressSearchResult) => {
    setShowAddressDropdown(false);
    setAddressQuery('');
    setAddressResults([]);
    showToast(`جاري ضبط المواقيت حسب: ${item.label}...`, 2600);
    await prayerTimesService.selectAddressResult(item);
    showToast(`تم ضبط الموقع بدقة على: ${item.label} 🤲`);
  };

  const handleDetectGPS = async () => {
    setIsLocating(true);
    setLocationStatus('جاري تحديد عنوانك الدقيق عبر GPS...');
    const res = await prayerTimesService.detectGPSLocation();
    setIsLocating(false);

    if (res.success) {
      showToast(`تم تحديد موقعك بدقة: ${res.fullAddress || res.label} 🤲`, 4500);
    } else {
      showToast(res.error || 'تعذر تحديد الموقع الجغرافي — تحقق من إذن الموقع', 5000);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await prayerTimesService.refresh();
    setIsRefreshing(false);
    showToast('تم تحديث المواقيت بنجاح من AlAdhan API 🤲', 2500);
  };

  const handleExportICS = async () => {
    setIsExportingIcs(true);
    const ok = await prayerTimesService.export7DaysPrayerICS();
    setIsExportingIcs(false);
    if (ok) {
      showToast('تم حفظ تقويم منبهات ٧ أيام — افتحه لإضافته لتقويم جهازك لضمان التنبيه حتى عند إغلاق المتصفح 🤲', 5000);
    } else {
      showToast('تعذر إنشاء ملف التقويم حالياً', 4000);
    }
  };

  const handleToggleAdhan = () => {
    prayerTimesService.playAdhan();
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

  const nextPrayerId = prayerData.nextPrayer.id;
  const currentPrayerId = prayerData.currentPrayer?.id;

  const prayerCards = [
    { id: 'fajr', name: 'الفجر', icon: Sunrise, time: prayerData.fajr, isNext: nextPrayerId === 'fajr', isCurrent: currentPrayerId === 'fajr' },
    { id: 'sunrise', name: 'الشروق', icon: Sun, time: prayerData.sunrise, isNext: nextPrayerId === 'sunrise', isCurrent: currentPrayerId === 'sunrise' },
    { id: 'dhuhr', name: 'الظهر', icon: Sun, time: prayerData.dhuhr, isNext: nextPrayerId === 'dhuhr', isCurrent: currentPrayerId === 'dhuhr' },
    { id: 'asr', name: 'العصر', icon: Sun, time: prayerData.asr, isNext: nextPrayerId === 'asr', isCurrent: currentPrayerId === 'asr' },
    { id: 'maghrib', name: 'المغرب', icon: Sunset, time: prayerData.maghrib, isNext: nextPrayerId === 'maghrib', isCurrent: currentPrayerId === 'maghrib' },
    { id: 'isha', name: 'العشاء', icon: Moon, time: prayerData.isha, isNext: nextPrayerId === 'isha', isCurrent: currentPrayerId === 'isha' },
  ];

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#030D09]/70 backdrop-blur-md animate-in fade-in duration-200 select-none"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-2xl rounded-[28px] liquid-glass-panel shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200 text-right relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Specular Edge */}
        <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/95 dark:via-white/30 to-transparent pointer-events-none" />

        {/* Modal Header */}
        <div className="relative p-4 sm:p-5 bg-gradient-to-l from-[#0B2D20] via-[#0F3D2C] to-[#134B36] text-white flex items-center justify-between gap-3 border-b border-amber-400/20">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-[#FCE7A8] shrink-0">
              <Clock className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-amiri text-xl sm:text-2xl font-bold text-white leading-tight truncate">
                مواقيت الصلاة والموقع الدقيق
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-emerald-100/85 font-sans">
                <span>{prayerData.hijriDate.fullFormatted}</span>
                <span aria-hidden="true">·</span>
                <span>{prayerData.gregorianDate.formatted}</span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white/90 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="إغلاق"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Status Toast */}
          {locationStatus && (
            <div className="p-3 rounded-2xl bg-amber-500/12 dark:bg-amber-400/10 border border-amber-500/30 text-amber-950 dark:text-amber-200 text-xs font-medium flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="leading-relaxed">{locationStatus}</span>
            </div>
          )}

          {/* Precise Address Search + GPS Row */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white/75 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 space-y-3">
            <div ref={searchBoxRef} className="relative">
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1.5">
                ابحث بعنوانك الدقيق (الحي، الشارع، القرية، المدينة):
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={addressQuery}
                    onChange={(e) => setAddressQuery(e.target.value)}
                    onFocus={() => addressResults.length > 0 && setShowAddressDropdown(true)}
                    placeholder="مثال: مدينة نصر، القاهرة أو حي العزيزية، مكة..."
                    className="w-full h-11 pr-9 pl-9 rounded-xl bg-white dark:bg-[#081912] border border-stone-300/90 dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/40"
                  />
                  {isSearchingAddress && (
                    <Loader2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleDetectGPS}
                  disabled={isLocating}
                  className="h-11 px-3.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                  title="تحديد موقعك الدقيق عبر GPS"
                >
                  <LocateFixed className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
                  <span>{isLocating ? 'جاري...' : 'موقعي GPS'}</span>
                </button>
              </div>

              {showAddressDropdown && addressResults.length > 0 && (
                <div className="absolute inset-x-0 top-full mt-1.5 z-30 rounded-2xl bg-white dark:bg-[#0B2017] border border-stone-200 dark:border-white/15 shadow-xl max-h-52 overflow-y-auto divide-y divide-stone-100 dark:divide-white/10">
                  {addressResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectAddress(item)}
                      className="w-full text-right px-3.5 py-2.5 hover:bg-emerald-50 dark:hover:bg-white/[0.06] transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <MapPin className="w-4 h-4 text-amber-600 dark:text-[#E6BA56] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 line-clamp-1">
                          {item.fullAddress}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Active Resolved Address Readout */}
            {settings.customCoords && (
              <div className="flex items-start gap-2 p-2.5 rounded-xl bg-emerald-500/10 dark:bg-emerald-400/10 border border-emerald-600/20 text-[11px] text-emerald-950 dark:text-emerald-100">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0 leading-relaxed">
                  <span className="font-bold block truncate">
                    {settings.customCoords.fullAddress || settings.customCoords.label}
                  </span>
                  <span className="text-emerald-800/80 dark:text-emerald-300/80 tabular-nums">
                    إحداثيات: {settings.customCoords.lat.toFixed(4)}°, {settings.customCoords.lng.toFixed(4)}°
                    {settings.customCoords.accuracyMeters
                      ? ` · دقة ±${Math.round(settings.customCoords.accuracyMeters)}م`
                      : ''}
                  </span>
                </div>
              </div>
            )}

            {/* Quick City & Method Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                  أو اختر مدينة جاهزة:
                </label>
                <CustomSelect<string>
                  value={settings.customCoords ? 'custom' : settings.cityId}
                  onChange={(cId) => handleSelectCity(cId)}
                  options={
                    settings.customCoords
                      ? [{ value: 'custom', label: settings.customCoords.label, sublabel: 'عنوان مخصص دقيق' }, ...cityOptions]
                      : cityOptions
                  }
                  searchable
                  searchPlaceholder="ابحث عن المحافظة أو المدينة..."
                />
              </div>

              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                  طريقة الحساب الفقهية:
                </label>
                <CustomSelect<number>
                  value={settings.methodId}
                  onChange={(mId) => handleSelectMethod(mId)}
                  options={methodOptions}
                />
              </div>
            </div>
          </div>

          {/* Source Metadata & Quick Refresh Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-stone-600 dark:text-stone-300">
              <span>{prayerData.sourceLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                القبلة:{' '}
                <strong className="text-stone-900 dark:text-stone-100 tabular-nums">
                  {prayerData.qiblaDegrees}°
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportICS}
                disabled={isExportingIcs}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/30 text-amber-900 dark:text-[#FCE7A8] font-bold text-[11px] transition-colors cursor-pointer"
                title="تصدير منبهات ٧ أيام لتقويم الجهاز لضمان التنبيه حتى عند إغلاق المتصفح"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>{isExportingIcs ? 'جاري التصدير...' : 'منبه تقويم ٧ أيام'}</span>
              </button>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-stone-100 dark:bg-white/[0.07] hover:bg-stone-200 dark:hover:bg-white/[0.12] border border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-200 font-bold text-[11px] transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-600' : ''}`} />
                <span>تحديث</span>
              </button>
            </div>
          </div>

          {/* Next Prayer Countdown Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0F3C2B] via-[#0B2D20] to-[#1A1A16] text-white flex items-center justify-between gap-4 border border-amber-400/25 shadow-md">
            <div>
              <div className="text-xs text-[#FCE7A8] font-semibold mb-0.5">
                الأذان القادم بإذن الله
              </div>
              <div className="font-amiri text-2xl sm:text-3xl font-bold text-white leading-tight">
                {prayerData.nextPrayer.arabicName}
              </div>
              <div className="text-xs text-emerald-100/85 tabular-nums mt-0.5">
                موعد الأذان: <strong className="text-[#FCE7A8]">{prayerData.nextPrayer.time}</strong>
              </div>
            </div>

            <div className="text-left bg-black/35 px-4 py-2.5 rounded-xl border border-white/12 backdrop-blur-md">
              <span className="text-[11px] text-[#FCE7A8] block mb-0.5 font-medium">الوقت المتبقي</span>
              <span className="font-mono text-lg sm:text-xl font-bold text-white block tabular-nums">
                {prayerData.nextPrayer.remainingFormatted}
              </span>
            </div>
          </div>

          {/* Main 6 Prayers Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {prayerCards.map((p) => {
              const IconComp = p.icon;
              return (
                <div
                  key={p.id}
                  className={`p-3 rounded-2xl border text-center transition-all ${
                    p.isNext
                      ? 'bg-amber-500/12 dark:bg-amber-500/15 border-amber-500/70 shadow-sm ring-1 ring-amber-500/30'
                      : p.isCurrent
                      ? 'bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/45'
                      : 'bg-white/80 dark:bg-white/[0.04] border-stone-200/80 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">
                    <IconComp className="w-3.5 h-3.5 text-amber-600 dark:text-[#E6BA56]" />
                    <span>{p.name}</span>
                  </div>
                  <div className="font-mono text-base font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                    {p.time}
                  </div>
                  {p.isNext && (
                    <span className="text-[10px] font-bold text-amber-800 dark:text-[#FCE7A8] block mt-0.5">
                      الصلاة القادمة
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Audio Test Bar */}
          <div className="p-3.5 rounded-2xl bg-amber-50/75 dark:bg-white/[0.04] border border-amber-200/80 dark:border-white/10 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-stone-800 dark:text-stone-200">
              <Volume2 className="w-4 h-4 text-amber-700 dark:text-[#E6BA56] shrink-0" />
              <span>تجربة صوت الأذان المبارك (عبدالباسط / العفاسي):</span>
            </div>
            <button
              onClick={handleToggleAdhan}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl font-bold text-white transition shadow-xs cursor-pointer active:scale-95 shrink-0 ${
                isAdhanPlaying ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-700 hover:bg-amber-600'
              }`}
            >
              {isAdhanPlaying ? <Square className="w-3.5 h-3.5 fill-white" /> : <Play className="w-3.5 h-3.5 fill-white" />}
              <span>{isAdhanPlaying ? 'إيقاف' : 'تشغيل'}</span>
            </button>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3.5 sm:p-4 bg-stone-50/85 dark:bg-black/25 border-t border-stone-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-stone-600 dark:text-stone-300 truncate max-w-[210px] sm:max-w-[260px]">
            الموقع: <strong className="text-stone-900 dark:text-stone-100">{activeLocation.name}</strong>
          </div>

          <div className="flex items-center gap-2">
            {onOpenNotifications && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenNotifications('permissions');
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>إشعارات الخلفية والأذونات</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/15 text-stone-800 dark:text-stone-100 font-bold transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
