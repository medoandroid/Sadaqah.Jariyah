import { storageService } from './storageService';
import {
  backgroundNotificationBridge,
  DailyTimedReminder,
  DhikrSchedulePayload,
} from './backgroundNotificationBridge';

export type { DailyTimedReminder };

export interface DhikrNotificationSettings {
  enabled: boolean;
  intervalMinutes: number; // Flexible 1 to 720 minutes (e.g. 5, 10, 15, 30, 60, 120, custom)
  soundEnabled: boolean;
  quietHoursEnabled: boolean;
  quietStartHour: number; // e.g. 23 (11 PM)
  quietEndHour: number; // e.g. 6 (6 AM)
  categories: {
    salawat: boolean; // الصلاة على النبي ﷺ
    istighfar: boolean; // الاستغفار
    tasbeeh: boolean; // التسبيح والتحميد والتكبير
    hawqala: boolean; // الحوقلة
    baqiyat: boolean; // الباقيات الصالحات
    deceasedDuas: boolean; // أدعية المغفور لهم وعائلة الشهاوي
  };
  dailyReminders: DailyTimedReminder[];
  lastNotificationTimestamp: number;
}

export interface DhikrNotificationItem {
  id: string;
  category: 'salawat' | 'istighfar' | 'tasbeeh' | 'hawqala' | 'baqiyat' | 'deceasedDuas';
  title: string;
  body: string;
  virtue?: string;
}

export const DEFAULT_DAILY_REMINDERS: DailyTimedReminder[] = [
  {
    id: 'morning-adhkar',
    title: 'أذكار الصباح والتحصين',
    body: 'أصبحنا وأصبح الملك لله، والحمد لله. حصّن يومك بأذكار الصباح المباركة.',
    time: '07:00',
    enabled: true,
    tab: 'adhkar',
  },
  {
    id: 'evening-adhkar',
    title: 'أذكار المساء والسكينة',
    body: 'أمسينا وأمسى الملك لله. حان موعد أذكار المساء والدعاء للأحبة.',
    time: '17:00',
    enabled: true,
    tab: 'adhkar',
  },
  {
    id: 'sleep-adhkar',
    title: 'أذكار النوم والوتر',
    body: 'باسمك اللهم أموت وأحيا. لا تنسَ سورة الملك وأذكار النوم والوتر.',
    time: '22:30',
    enabled: true,
    tab: 'adhkar',
  },
  {
    id: 'friday-kahf',
    title: 'سورة الكهف والصلاة على النبي ﷺ',
    body: 'جمعة مباركة · «من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين».',
    time: '11:00',
    enabled: true,
    tab: 'quran',
    fridayOnly: true,
  },
];

export const NOTIFICATION_DHIKRS: DhikrNotificationItem[] = [
  {
    id: 'salawat-1',
    category: 'salawat',
    title: 'الصَّلَاةُ عَلَى النَّبِيِّ ﷺ',
    body: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ',
    virtue: '«مَنْ صَلَّى عَلَيَّ صَلَاةً صَلَّى اللَّهُ عَلَيْهِ بِهَا عَشْرًا»',
  },
  {
    id: 'salawat-2',
    category: 'salawat',
    title: 'الصَّلَاةُ الإِبْرَاهِيمِيَّةُ ﷺ',
    body: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ',
    virtue: 'أكمل صيغ الصلاة على النبي المصطفى ﷺ',
  },
  {
    id: 'salawat-3',
    category: 'salawat',
    title: 'تَفْرِيجُ الكُرُوبِ ﷺ',
    body: 'الصَّلَاةُ عَلَى الحَبِيبِ مِسْكٌ وَطِيبٌ وَشِفَاءٌ لِلْقُلُوبِ وَمَغْفِرَةٌ لِلذُّنُوبِ',
    virtue: '«إِذًا تُكْفَى هَمَّكَ، وَيُغْفَرُ لَكَ ذَنْبُكَ»',
  },
  {
    id: 'istighfar-1',
    category: 'istighfar',
    title: 'سَيِّدُ الاِسْتِغْفَارِ',
    body: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ',
    virtue: '«مَنْ قَالَهَا مُوقِنًا بِهَا فَمَاتَ مِنْ يَوْمِهِ أَوْ لَيْلَتِهِ دَخَلَ الجَنَّةَ»',
  },
  {
    id: 'istighfar-2',
    category: 'istighfar',
    title: 'مَغْفِرَةٌ وَفَرَجٌ',
    body: 'أَسْتَغْفِرُ اللَّهَ العَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الحَيَّ القَيُّومَ وَأَتُوبُ إِلَيْهِ',
    virtue: 'تُغفر بها الذنوب ولو كانت مثل زبد البحر',
  },
  {
    id: 'istighfar-3',
    category: 'istighfar',
    title: 'دُعَاءُ يُونُسَ عَلَيْهِ السَّلَامُ',
    body: 'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
    virtue: '«لَمْ يَدْعُ بِهَا رَجُلٌ مُسْلِمٌ فِي شَيْءٍ قَطُّ إِلَّا اسْتَجَابَ اللَّهُ لَهُ»',
  },
  {
    id: 'tasbeeh-1',
    category: 'tasbeeh',
    title: 'كَلِمَتَانِ خَفِيفَتَانِ',
    body: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ العَظِيمِ',
    virtue: 'حبيبتان إلى الرحمن، خفيفتان على اللسان، ثقيلتان في الميزان',
  },
  {
    id: 'tasbeeh-2',
    category: 'tasbeeh',
    title: 'غِرَاسُ الجَنَّةِ',
    body: 'سُبْحَانَ اللَّهِ العَظِيمِ وَبِحَمْدِهِ',
    virtue: '«مَنْ قَالَ: سُبْحَانَ اللَّهِ العَظِيمِ وَبِحَمْدِهِ، غُرِسَتْ لَهُ نَخْلَةٌ فِي الجَنَّةِ»',
  },
  {
    id: 'hawqala-1',
    category: 'hawqala',
    title: 'كَنْزٌ مِنْ كُنُوزِ الجَنَّةِ',
    body: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ العَلِيِّ العَظِيمِ',
    virtue: 'باب من أبواب الجنة وكنز عظيم من كنوزها',
  },
  {
    id: 'baqiyat-1',
    category: 'baqiyat',
    title: 'البَاقِيَاتُ الصَّالِحَاتُ',
    body: 'سُبْحَانَ اللَّهِ، وَالحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ',
    virtue: '«أَحَبُّ الكَلَامِ إِلَى اللَّهِ أَرْبَعٌ: سُبْحَانَ اللَّهِ، وَالحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ»',
  },
  {
    id: 'deceased-1',
    category: 'deceasedDuas',
    title: 'صَدَقَةٌ جَارِيَةٌ وَدُعَاءٌ لِلْمَوْتَى',
    body: 'اللَّهُمَّ اغْفِرْ لِأَمْوَاتِنَا وَأَمْوَاتِ المُسْلِمِينَ، وَاجْعَلْ قُبُورَهُمْ رَوْضَةً مِنْ رِيَاضِ الجَنَّةِ وَنُورًا لَا يَنْقَطِعُ',
    virtue: 'صدقة جارية عن عائلة الشهاوي وأرواح المغفور لهم بإذن الله',
  },
];

const SETTINGS_KEY = 'dhikr_notifications_settings_v1';
const DAILY_DELIVERED_KEY = 'daily_reminders_delivered_v1';

const DEFAULT_SETTINGS: DhikrNotificationSettings = {
  enabled: false,
  intervalMinutes: 60,
  soundEnabled: true,
  quietHoursEnabled: true,
  quietStartHour: 23,
  quietEndHour: 6,
  categories: {
    salawat: true,
    istighfar: true,
    tasbeeh: true,
    hawqala: true,
    baqiyat: true,
    deceasedDuas: true,
  },
  dailyReminders: DEFAULT_DAILY_REMINDERS,
  lastNotificationTimestamp: 0,
};

type SettingsSubscriber = (settings: DhikrNotificationSettings) => void;

const listeners = new Set<SettingsSubscriber>();
let schedulerTimer: ReturnType<typeof setInterval> | null = null;
let bridgeWired = false;
let isFiringLock = false;

function getTodayKey(dateObj: Date = new Date()): string {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
}

function parseClockToMs(timeStr: string, baseDate: Date): number {
  const [hStr, mStr] = (timeStr || '').split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return 0;
  return new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), h, m, 0, 0).getTime();
}

function notifySubscribers(settings: DhikrNotificationSettings): void {
  listeners.forEach((fn) => {
    try {
      fn(settings);
    } catch {}
  });
}

function getEligiblePool(settings: DhikrNotificationSettings): DhikrNotificationItem[] {
  const eligible = NOTIFICATION_DHIKRS.filter((item) => settings.categories[item.category] !== false);
  return eligible.length > 0 ? eligible : [NOTIFICATION_DHIKRS[0]];
}

export const notificationService = {
  isNotificationSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window;
  },

  getPermissionStatus(): NotificationPermission {
    if (!this.isNotificationSupported()) return 'denied';
    return Notification.permission;
  },

  subscribe(fn: SettingsSubscriber): () => void {
    listeners.add(fn);
    fn(this.getSettings());
    return () => {
      listeners.delete(fn);
    };
  },

  syncScheduleToBackground(overrideSettings?: DhikrNotificationSettings): void {
    const settings = overrideSettings || this.getSettings();
    const pool = getEligiblePool(settings).map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      virtue: item.virtue,
    }));

    const payload: DhikrSchedulePayload = {
      enabled: settings.enabled && this.getPermissionStatus() === 'granted',
      intervalMinutes: Math.max(1, Math.min(720, settings.intervalMinutes || 60)),
      quietHoursEnabled: settings.quietHoursEnabled,
      quietStartHour: settings.quietStartHour,
      quietEndHour: settings.quietEndHour,
      lastNotificationTimestamp: settings.lastNotificationTimestamp || 0,
      pool,
      dailyReminders: settings.dailyReminders || DEFAULT_DAILY_REMINDERS,
      updatedAt: Date.now(),
    };

    backgroundNotificationBridge.syncDhikrSchedule(payload);
  },

  async requestPermission(): Promise<NotificationPermission> {
    if (!this.isNotificationSupported()) return 'denied';
    try {
      const permission = await backgroundNotificationBridge.requestPermission();
      if (permission === 'granted') {
        const settings = this.getSettings();
        if (!settings.enabled) {
          this.saveSettings({ enabled: true, lastNotificationTimestamp: Date.now() });
        } else {
          this.syncScheduleToBackground(settings);
          this.startBackgroundScheduler();
        }
      }
      return permission;
    } catch {
      return 'denied';
    }
  },

  getSettings(): DhikrNotificationSettings {
    try {
      const saved = storageService.get<DhikrNotificationSettings | null>(SETTINGS_KEY, null);
      if (saved && typeof saved === 'object') {
        return {
          ...DEFAULT_SETTINGS,
          ...saved,
          intervalMinutes: Math.max(1, Math.min(720, Number(saved.intervalMinutes) || 60)),
          categories: {
            ...DEFAULT_SETTINGS.categories,
            ...(saved.categories || {}),
          },
          dailyReminders:
            Array.isArray(saved.dailyReminders) && saved.dailyReminders.length > 0
              ? saved.dailyReminders
              : DEFAULT_DAILY_REMINDERS.map((r) => ({ ...r })),
        };
      }
    } catch {}
    return {
      ...DEFAULT_SETTINGS,
      categories: { ...DEFAULT_SETTINGS.categories },
      dailyReminders: DEFAULT_DAILY_REMINDERS.map((r) => ({ ...r })),
    };
  },

  saveSettings(updates: Partial<DhikrNotificationSettings>): DhikrNotificationSettings {
    const current = this.getSettings();
    const nextInterval =
      updates.intervalMinutes !== undefined
        ? Math.max(1, Math.min(720, Math.round(updates.intervalMinutes)))
        : current.intervalMinutes;

    const updated: DhikrNotificationSettings = {
      ...current,
      ...updates,
      intervalMinutes: nextInterval,
      categories: updates.categories
        ? { ...current.categories, ...updates.categories }
        : current.categories,
      dailyReminders: updates.dailyReminders
        ? updates.dailyReminders
        : current.dailyReminders,
    };

    // If just enabled and never had a timestamp, anchor now so countdown starts cleanly from selected interval
    if (updates.enabled === true && !updated.lastNotificationTimestamp) {
      updated.lastNotificationTimestamp = Date.now();
    }

    storageService.set(SETTINGS_KEY, updated);
    this.syncScheduleToBackground(updated);
    notifySubscribers(updated);

    if (updated.enabled && this.getPermissionStatus() === 'granted') {
      this.startBackgroundScheduler();
      void backgroundNotificationBridge.requestPeriodicSync();
    } else {
      this.stopBackgroundScheduler();
    }

    return updated;
  },

  updateDailyReminder(id: string, updates: Partial<DailyTimedReminder>): DhikrNotificationSettings {
    const current = this.getSettings();
    const next = current.dailyReminders.map((r) => (r.id === id ? { ...r, ...updates } : r));
    return this.saveSettings({ dailyReminders: next });
  },

  addCustomDailyReminder(title: string, body: string, time: string): DhikrNotificationSettings {
    const current = this.getSettings();
    const cleanTitle = title.trim();
    if (!cleanTitle || !/^\d{2}:\d{2}$/.test(time)) return current;

    const newItem: DailyTimedReminder = {
      id: `custom-${Date.now()}`,
      title: cleanTitle,
      body: body.trim() || 'تذكير إيماني مجدول من منصة صدقة جارية - عائلة الشهاوي',
      time,
      enabled: true,
      tab: 'adhkar',
      isCustom: true,
    };
    return this.saveSettings({
      dailyReminders: [...current.dailyReminders, newItem],
    });
  },

  removeDailyReminder(id: string): DhikrNotificationSettings {
    const current = this.getSettings();
    return this.saveSettings({
      dailyReminders: current.dailyReminders.filter((r) => r.id !== id),
    });
  },

  getRandomDhikr(): DhikrNotificationItem {
    const settings = this.getSettings();
    const eligible = getEligiblePool(settings);
    const idx = Math.floor(Math.random() * eligible.length);
    return eligible[idx];
  },

  isInsideQuietHours(targetDate: Date = new Date()): boolean {
    const settings = this.getSettings();
    if (!settings.quietHoursEnabled) return false;

    const currentHour = targetDate.getHours();
    const { quietStartHour, quietEndHour } = settings;

    if (quietStartHour > quietEndHour) {
      return currentHour >= quietStartHour || currentHour < quietEndHour;
    }
    return currentHour >= quietStartHour && currentHour < quietEndHour;
  },

  getNextNotificationTime(): Date | null {
    const settings = this.getSettings();
    if (!settings.enabled || this.getPermissionStatus() !== 'granted') return null;

    const intervalMs = Math.max(1, settings.intervalMinutes) * 60 * 1000;
    const baseMs = settings.lastNotificationTimestamp || Date.now();
    let candidate = new Date(Math.max(Date.now() + 5000, baseMs + intervalMs));

    if (this.isInsideQuietHours(candidate)) {
      const nextWake = new Date(candidate);
      if (settings.quietStartHour > settings.quietEndHour && candidate.getHours() >= settings.quietStartHour) {
        nextWake.setDate(nextWake.getDate() + 1);
      }
      nextWake.setHours(settings.quietEndHour, 0, 0, 0);
      candidate = nextWake;
    }

    return candidate;
  },

  getNextCountdownInfo(): { targetDate: Date; remainingMs: number; remainingLabel: string } | null {
    const targetDate = this.getNextNotificationTime();
    if (!targetDate) return null;
    const remainingMs = Math.max(0, targetDate.getTime() - Date.now());
    const totalSec = Math.floor(remainingMs / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    let remainingLabel = '';
    if (hrs > 0) {
      remainingLabel = `${hrs} س ${String(mins).padStart(2, '0')} د ${String(secs).padStart(2, '0')} ث`;
    } else if (mins > 0) {
      remainingLabel = `${mins} د ${String(secs).padStart(2, '0')} ث`;
    } else {
      remainingLabel = `${secs} ثانية`;
    }

    return { targetDate, remainingMs, remainingLabel };
  },

  async triggerNotification(item?: DhikrNotificationItem, updateTimestamp = true): Promise<boolean> {
    if (!this.isNotificationSupported()) return false;
    if (this.getPermissionStatus() !== 'granted') return false;

    const dhikr = item || this.getRandomDhikr();
    const title = `صدقة جارية · ${dhikr.title}`;
    const body = `${dhikr.body}${dhikr.virtue ? `\n«${dhikr.virtue}»` : ''}`;

    const sent = await backgroundNotificationBridge.showSystemNotification({
      title,
      body,
      tag: `dhikr-${dhikr.id}-${Date.now()}`,
      silent: !this.getSettings().soundEnabled,
      vibrate: [120, 60, 120],
      data: { tab: 'tasbeeh', action: 'open_tasbeeh' },
      actions: [
        { action: 'open_tasbeeh', title: 'فتح السبحة' },
        { action: 'open_adhkar', title: 'الأذكار' },
      ],
    });

    if (sent && updateTimestamp) {
      const current = this.getSettings();
      const updated = { ...current, lastNotificationTimestamp: Date.now() };
      storageService.set(SETTINGS_KEY, updated);
      this.syncScheduleToBackground(updated);
      notifySubscribers(updated);
    }

    return sent;
  },

  async sendTestNotification(): Promise<boolean> {
    const perm = await this.requestPermission();
    if (perm !== 'granted') return false;

    const testItem: DhikrNotificationItem = {
      id: 'test-salawat',
      category: 'salawat',
      title: 'الصَّلَاةُ عَلَى النَّبِيِّ ﷺ',
      body: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ',
      virtue: 'إشعار تجريبي ناجح من منصة صدقة جارية - عائلة الشهاوي',
    };

    return this.triggerNotification(testItem, false);
  },

  checkAndFireIfDue(): void {
    if (isFiringLock) return;
    const currentSettings = this.getSettings();
    if (!currentSettings.enabled) return;
    if (this.getPermissionStatus() !== 'granted') return;

    const now = new Date();
    const nowMs = now.getTime();
    const todayKey = getTodayKey(now);

    // 1. Check Fixed Daily Clock-Time Reminders
    const deliveredMap = storageService.get<Record<string, number>>(DAILY_DELIVERED_KEY, {});
    const weekday = now.getDay();
    let mapChanged = false;

    for (const rem of currentSettings.dailyReminders || []) {
      if (!rem.enabled || !rem.time) continue;
      if (rem.fridayOnly && weekday !== 5) continue;

      const remTs = parseClockToMs(rem.time, now);
      if (!remTs) continue;
      const diff = nowMs - remTs;
      const remKey = `daily_${rem.id}_${todayKey}`;

      if (diff >= 0 && diff <= 15 * 60 * 1000 && !deliveredMap[remKey]) {
        deliveredMap[remKey] = nowMs;
        mapChanged = true;
        backgroundNotificationBridge.markDelivered(remKey);
        void backgroundNotificationBridge.showSystemNotification({
          title: `صدقة جارية · ${rem.title}`,
          body: rem.body,
          tag: remKey,
          silent: !currentSettings.soundEnabled,
          vibrate: [160, 80, 160],
          data: { tab: rem.tab || 'adhkar', action: rem.tab === 'quran' ? 'open_quran' : 'open_adhkar' },
          actions: [{ action: 'open_adhkar', title: 'فتح الأذكار' }],
        });
      }
    }

    if (mapChanged) {
      // Prune old keys
      const cutoff = nowMs - 36 * 60 * 60 * 1000;
      Object.keys(deliveredMap).forEach((k) => {
        if (deliveredMap[k] < cutoff) delete deliveredMap[k];
      });
      storageService.set(DAILY_DELIVERED_KEY, deliveredMap);
    }

    // 2. Check Periodic Fixed-Interval Dhikr (every N minutes)
    if (this.isInsideQuietHours(now)) return;

    const intervalMs = Math.max(1, currentSettings.intervalMinutes) * 60 * 1000;
    const lastTime = currentSettings.lastNotificationTimestamp || 0;

    if (nowMs - lastTime >= intervalMs) {
      isFiringLock = true;
      void this.triggerNotification(undefined, true).finally(() => {
        isFiringLock = false;
      });
    }
  },

  wireBridge(): void {
    if (bridgeWired) return;
    bridgeWired = true;

    backgroundNotificationBridge.subscribeTick(() => {
      this.checkAndFireIfDue();
    });

    backgroundNotificationBridge.onServiceWorkerEvent((event) => {
      if (event.type === 'SW_DHIKR_FIRED') {
        const current = this.getSettings();
        const updated = {
          ...current,
          lastNotificationTimestamp: event.timestamp || Date.now(),
        };
        storageService.set(SETTINGS_KEY, updated);
        notifySubscribers(updated);
      }
    });

    this.syncScheduleToBackground();
  },

  startBackgroundScheduler(): void {
    this.wireBridge();
    this.stopBackgroundScheduler();

    const settings = this.getSettings();
    this.syncScheduleToBackground(settings);

    if (!settings.enabled) return;
    if (this.getPermissionStatus() !== 'granted') return;

    // 10s precision check alongside inline Web Worker & Service Worker Periodic Sync
    schedulerTimer = setInterval(() => {
      this.checkAndFireIfDue();
    }, 10 * 1000);
  },

  stopBackgroundScheduler(): void {
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
  },
};

notificationService.wireBridge();
