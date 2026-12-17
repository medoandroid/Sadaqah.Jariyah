import React, { useState, useEffect, useMemo } from 'react';
import { Calendar, Heart, Sparkles, BookOpen, Wifi, WifiOff, Clock, FileJson, Bell, BellRing } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { userProfileService, UserProfile } from '../services/userProfileService';
import { useOfflineSync } from '../hooks/useOfflineSync';
import { prayerTimesService } from '../services/prayerTimesService';
import { PrayerTimesResult } from '../utils/prayerTimes';
import { backgroundNotificationBridge, BackgroundEngineStatus } from '../services/backgroundNotificationBridge';
import type { NotificationsHubTab } from './NotificationSettingsModal';

export const IslamicHeaderBar: React.FC<{
  onOpenKhatmah: () => void;
  onOpenDedication: () => void;
  onOpenProfile: () => void;
  onOpenOfflineManager?: () => void;
  onOpenPrayerTimes?: () => void;
  onOpenNotifications?: (tab?: NotificationsHubTab) => void;
  onOpenBackup?: () => void;
  onOpenEgyptianCompanion?: () => void;
}> = ({
  onOpenKhatmah,
  onOpenProfile,
  onOpenOfflineManager,
  onOpenPrayerTimes,
  onOpenNotifications,
  onOpenBackup,
  onOpenEgyptianCompanion,
}) => {
  const [profile, setProfile] = useState<UserProfile>(userProfileService.getProfile());
  const { isOnline, isFullyOfflineReady } = useOfflineSync();
  const [prayerData, setPrayerData] = useState<PrayerTimesResult>(() => prayerTimesService.getPrayerTimes());
  const [bridgeStatus, setBridgeStatus] = useState<BackgroundEngineStatus>(() =>
    backgroundNotificationBridge.getStatus()
  );

  useEffect(() => {
    return prayerTimesService.subscribe((res) => {
      setPrayerData(res);
    });
  }, []);

  useEffect(() => {
    return backgroundNotificationBridge.subscribeStatus((status) => {
      setBridgeStatus(status);
    });
  }, []);

  useEffect(() => {
    return userProfileService.subscribe((updated) => {
      setProfile(updated);
    });
  }, []);

  const nextPrayerPreview = prayerData.nextPrayer;
  const isNotifReady = bridgeStatus.permission === 'granted';

  const { hijriFormatted, gregorianFormatted } = useMemo(() => {
    const now = new Date();
    let hijri = '';
    try {
      hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);
    } catch {
      hijri = '';
    }

    const gregorian = new Intl.DateTimeFormat('ar-EG', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(now);

    return { hijriFormatted: hijri, gregorianFormatted: gregorian };
  }, []);

  return (
    <div className="w-full bg-[#F2EEE4]/85 dark:bg-[#04110C]/90 backdrop-blur-md text-stone-700 dark:text-stone-300 text-[11px] sm:text-xs border-b border-stone-200/80 dark:border-white/[0.08] select-none relative z-30">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-9 flex items-center justify-between gap-3">
        {/* Right/Start: Hijri & Gregorian Date + Kinship */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 overflow-x-auto scrollbar-none">
          <div className="inline-flex items-center gap-1.5 text-amber-900 dark:text-[#E6BA56] font-semibold font-amiri whitespace-nowrap shrink-0">
            <Calendar className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
            <span>
              {prayerData.hijriDate?.fullFormatted ||
                (hijriFormatted
                  ? hijriFormatted.includes('هـ')
                    ? hijriFormatted
                    : `${hijriFormatted} هـ`
                  : 'التقويم الهجري')}
            </span>
          </div>

          <span className="hidden sm:inline text-stone-300 dark:text-stone-700" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline text-stone-600 dark:text-stone-400 font-medium whitespace-nowrap shrink-0">
            {gregorianFormatted}
          </span>

          <span className="hidden md:inline text-stone-300 dark:text-stone-700" aria-hidden="true">
            |
          </span>

          <button
            onClick={onOpenProfile}
            className="hidden md:inline-flex items-center gap-1.5 text-stone-700 dark:text-amber-200 hover:text-amber-800 dark:hover:text-[#FCE7A8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="تحديد صلتك بالأعمام الكرام (صديق، قريب، فاعل خير)"
          >
            <Heart className="w-3 h-3 text-amber-600 dark:text-[#E6BA56] fill-amber-500/30 shrink-0" />
            <span className="font-semibold">{userProfileService.getConnectionBadge(profile)}</span>
            {profile.userName && (
              <span className="text-stone-500 dark:text-stone-400 truncate max-w-[90px]">
                · {profile.userName}
              </span>
            )}
          </button>
        </div>

        {/* Left/End: Live Next Prayer + Quiet Utilities (No duplicate CTAs) */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
          {onOpenPrayerTimes && (
            <button
              onClick={onOpenPrayerTimes}
              className="inline-flex items-center gap-1.5 text-stone-800 dark:text-stone-200 hover:text-amber-800 dark:hover:text-[#E6BA56] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="مواقيت الصلاة اليومية"
            >
              <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
              {nextPrayerPreview ? (
                <span className="flex items-center gap-1">
                  <span className="font-medium">{nextPrayerPreview.arabicName}</span>
                  <strong className="text-emerald-900 dark:text-[#FCE7A8] tabular-nums">
                    {nextPrayerPreview.time}
                  </strong>
                  <span className="hidden sm:inline text-stone-400 dark:text-stone-500">·</span>
                  <span className="hidden sm:inline text-emerald-700 dark:text-emerald-400 font-medium tabular-nums">
                    {nextPrayerPreview.remainingFormatted}
                  </span>
                </span>
              ) : (
                <span>المواقيت</span>
              )}
            </button>
          )}

          {onOpenNotifications && (
            <button
              onClick={() => onOpenNotifications('permissions')}
              className={`inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isNotifReady
                  ? 'text-emerald-800 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-emerald-200 font-medium'
                  : 'text-amber-800 dark:text-[#E6BA56] hover:text-amber-950 dark:hover:text-[#FCE7A8] font-semibold'
              }`}
              title="مركز الأذونات وإشعارات الصلاة والأذكار في الخلفية"
            >
              {isNotifReady ? (
                <BellRing className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Bell className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56] shrink-0" />
              )}
              <span className="hidden sm:inline">
                {isNotifReady ? 'إشعارات مفعّلة' : 'تفعيل الإشعارات'}
              </span>
            </button>
          )}

          <button
            onClick={onOpenKhatmah}
            className="hidden lg:inline-flex items-center gap-1 text-stone-600 dark:text-stone-300 hover:text-amber-800 dark:hover:text-[#E6BA56] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-700/80 dark:text-[#E6BA56]/80 shrink-0" />
            <span>الختمة</span>
          </button>

          {onOpenEgyptianCompanion && (
            <button
              onClick={onOpenEgyptianCompanion}
              className="hidden lg:inline-flex items-center gap-1 text-stone-600 dark:text-stone-300 hover:text-amber-800 dark:hover:text-[#E6BA56] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="خواطر وتذكير بالخير"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-700/80 dark:text-[#E6BA56]/80 shrink-0" />
              <span>خواطر</span>
            </button>
          )}

          {onOpenBackup && (
            <button
              onClick={onOpenBackup}
              className="hidden xl:inline-flex items-center gap-1 text-stone-600 dark:text-stone-300 hover:text-amber-800 dark:hover:text-[#E6BA56] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="النسخ الاحتياطي واستعادة البيانات"
            >
              <FileJson className="w-3.5 h-3.5 text-amber-700/80 dark:text-[#E6BA56]/80 shrink-0" />
              <span>نسخ احتياطي</span>
            </button>
          )}

          {onOpenOfflineManager && (
            <button
              onClick={onOpenOfflineManager}
              className={`inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isOnline
                  ? 'text-stone-600 dark:text-stone-300 hover:text-emerald-800 dark:hover:text-emerald-300'
                  : 'text-amber-700 dark:text-amber-300 font-bold'
              }`}
              title="إدارة العمل والمصحف بدون إنترنت"
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="hidden md:inline">
                {isOnline ? (isFullyOfflineReady ? 'جاهز بدون نت' : 'بدون نت') : 'وضع منقطع'}
              </span>
            </button>
          )}

          <div className="hidden sm:block">
            <PWAInstallButton variant="badge" />
          </div>
        </div>
      </div>
    </div>
  );
};
