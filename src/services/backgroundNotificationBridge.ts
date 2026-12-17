/**
 * Background Notification, Permissions & Service Worker Bridge
 *
 * Unifies:
 * 1. Live Permissions tracking (Notifications, Geolocation, Periodic Background Sync, Notification Triggers)
 * 2. Service Worker registration & IndexedDB schedule synchronization (prayer times + periodic dhikr + daily reminders)
 * 3. Periodic Background Sync ('sadaqah-prayer-sync', 'sadaqah-dhikr-sync') & one-off Background Sync ('sadaqah-schedule-check')
 * 4. Unthrottled inline Web Worker heartbeat (10s) that survives background-tab timer throttling
 * 5. Visibility / focus / online instant catch-up triggers
 * 6. Cross-platform system notification delivery (prefers ServiceWorkerRegistration.showNotification for Android/PWA)
 */

export type PrayerAlertId = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type GeoPermissionState = 'granted' | 'prompt' | 'denied' | 'unsupported';

export interface PrayerScheduleItem {
  id: PrayerAlertId;
  arabicName: string;
  timestamp: number;
  timeFormatted: string;
}

export interface PrayerSchedulePayload {
  enableNotifications: boolean;
  cityName: string;
  lat: number;
  lng: number;
  methodId: number;
  dateKey: string;
  prePrayerMinutes: number;
  prayerAlerts: Record<PrayerAlertId, boolean>;
  prayers: PrayerScheduleItem[];
  updatedAt: number;
}

export interface DhikrPoolItem {
  id: string;
  title: string;
  body: string;
  virtue?: string;
}

export interface DailyTimedReminder {
  id: string;
  title: string;
  body: string;
  time: string; // HH:MM (24-hour)
  enabled: boolean;
  tab?: 'adhkar' | 'quran' | 'tasbeeh' | 'prayer' | 'duas';
  fridayOnly?: boolean;
  isCustom?: boolean;
}

export interface DhikrSchedulePayload {
  enabled: boolean;
  intervalMinutes: number;
  quietHoursEnabled: boolean;
  quietStartHour: number;
  quietEndHour: number;
  lastNotificationTimestamp: number;
  pool: DhikrPoolItem[];
  dailyReminders: DailyTimedReminder[];
  updatedAt: number;
}

export interface BackgroundEngineStatus {
  supported: boolean;
  permission: NotificationPermission;
  geoPermission: GeoPermissionState;
  swSupported: boolean;
  swActive: boolean;
  workerActive: boolean;
  periodicSyncSupported: boolean;
  periodicSyncRegistered: boolean;
  triggersSupported: boolean;
  isStandalone: boolean;
  lastSyncAt: number | null;
}

export interface SystemNotificationAction {
  action: string;
  title: string;
}

export interface SystemNotificationOptions {
  title: string;
  body: string;
  tag?: string;
  requireInteraction?: boolean;
  silent?: boolean;
  vibrate?: number[];
  data?: Record<string, unknown>;
  actions?: SystemNotificationAction[];
}

export type ServiceWorkerBridgeEvent =
  | { type: 'NOTIFICATION_NAVIGATE'; tab: string; playAdhan?: boolean }
  | { type: 'SW_PRAYER_ARRIVED'; prayerId: PrayerAlertId; prayerName: string; cityName: string }
  | { type: 'SW_DHIKR_FIRED'; timestamp: number };

type StatusSubscriber = (status: BackgroundEngineStatus) => void;
type TickSubscriber = (nowMs: number) => void;
type SwEventSubscriber = (event: ServiceWorkerBridgeEvent) => void;

interface PeriodicSyncManagerLike {
  register(tag: string, options?: { minInterval?: number }): Promise<void>;
  getTags?(): Promise<string[]>;
}

interface SyncManagerLike {
  register(tag: string): Promise<void>;
}

interface ExtendedServiceWorkerRegistration extends ServiceWorkerRegistration {
  periodicSync?: PeriodicSyncManagerLike;
  sync?: SyncManagerLike;
}

function getAppIconUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  try {
    return new URL(`${cleanBase}pwa-192x192.png`, window.location.origin).href;
  } catch {
    return `${cleanBase}pwa-192x192.png`;
  }
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    nav.standalone === true
  );
}

class BackgroundNotificationBridge {
  private registration: ExtendedServiceWorkerRegistration | null = null;
  private worker: Worker | null = null;
  private workerUrl: string | null = null;
  private initialized = false;

  private statusListeners = new Set<StatusSubscriber>();
  private tickListeners = new Set<TickSubscriber>();
  private swEventListeners = new Set<SwEventSubscriber>();

  private pendingPrayerSchedule: PrayerSchedulePayload | null = null;
  private pendingDhikrSchedule: DhikrSchedulePayload | null = null;

  private status: BackgroundEngineStatus = {
    supported: typeof window !== 'undefined' && 'Notification' in window,
    permission:
      typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'denied',
    geoPermission:
      typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'prompt' : 'unsupported',
    swSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
    swActive: false,
    workerActive: false,
    periodicSyncSupported: false,
    periodicSyncRegistered: false,
    triggersSupported: typeof window !== 'undefined' && 'TimestampTrigger' in window,
    isStandalone: detectStandalone(),
    lastSyncAt: null,
  };

  public init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    this.status.supported = 'Notification' in window;
    this.status.permission = this.status.supported ? Notification.permission : 'denied';
    this.status.swSupported = 'serviceWorker' in navigator;
    this.status.triggersSupported = 'TimestampTrigger' in window;
    this.status.isStandalone = detectStandalone();

    this.startHeartbeatWorker();
    this.bindWindowEvents();
    this.bindServiceWorkerMessages();
    this.discoverExistingRegistration();
    void this.watchPermissions();
    this.emitStatus();
  }

  public async watchPermissions(): Promise<void> {
    if (typeof navigator === 'undefined') return;

    if (!('geolocation' in navigator)) {
      this.status.geoPermission = 'unsupported';
    } else if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
      try {
        const geoStatus = await navigator.permissions.query({ name: 'geolocation' });
        this.status.geoPermission = geoStatus.state as GeoPermissionState;
        geoStatus.onchange = () => {
          this.status.geoPermission = geoStatus.state as GeoPermissionState;
          this.emitStatus();
        };
      } catch {
        // Safari/iOS may not support permissions.query('geolocation')
      }

      try {
        const notifStatus = await navigator.permissions.query({ name: 'notifications' });
        notifStatus.onchange = () => {
          this.refreshPermission();
        };
      } catch {
        // Ignore if unsupported
      }
    }
    this.emitStatus();
  }

  public async refreshAllPermissions(): Promise<BackgroundEngineStatus> {
    this.refreshPermission();
    this.status.isStandalone = detectStandalone();
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator && 'permissions' in navigator) {
      try {
        const geoStatus = await navigator.permissions.query({ name: 'geolocation' });
        this.status.geoPermission = geoStatus.state as GeoPermissionState;
      } catch {
        // Keep current
      }
    }
    this.emitStatus();
    return this.getStatus();
  }

  public setGeoPermissionHint(state: GeoPermissionState): void {
    if (this.status.geoPermission !== state) {
      this.status.geoPermission = state;
      this.emitStatus();
    }
  }

  public attachRegistration(reg: ServiceWorkerRegistration | undefined | null): void {
    if (!reg) return;
    this.registration = reg as ExtendedServiceWorkerRegistration;
    this.status.swActive = Boolean(reg.active || reg.waiting || reg.installing);
    this.status.periodicSyncSupported = 'periodicSync' in reg;
    this.emitStatus();

    const sw = reg.active || reg.waiting || reg.installing;
    if (sw && sw.state !== 'activated') {
      sw.addEventListener('statechange', () => {
        if (sw.state === 'activated') {
          this.status.swActive = true;
          this.flushPendingSchedules();
          void this.requestPeriodicSync();
          this.emitStatus();
        }
      });
    } else {
      this.flushPendingSchedules();
      void this.requestPeriodicSync();
    }
  }

  private async discoverExistingRegistration(): Promise<void> {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    try {
      const existing = await navigator.serviceWorker.getRegistration();
      if (existing) {
        this.attachRegistration(existing);
        return;
      }
      const readyReg = await navigator.serviceWorker.ready;
      if (readyReg) {
        this.attachRegistration(readyReg);
      }
    } catch {
      // Service worker may not be registered yet
    }
  }

  private startHeartbeatWorker(): void {
    if (typeof Worker === 'undefined' || this.worker) return;
    try {
      // Inline Blob Web Worker stays unthrottled in minimized/background browser tabs (10s interval)
      const code = `
        let timer = null;
        function start() {
          if (timer) clearInterval(timer);
          timer = setInterval(() => {
            self.postMessage({ type: 'tick', now: Date.now() });
          }, 10000);
        }
        self.onmessage = (e) => {
          if (e.data === 'stop' && timer) {
            clearInterval(timer);
            timer = null;
          } else if (e.data === 'ping') {
            self.postMessage({ type: 'tick', now: Date.now() });
          }
        };
        start();
      `;
      const blob = new Blob([code], { type: 'application/javascript' });
      this.workerUrl = URL.createObjectURL(blob);
      this.worker = new Worker(this.workerUrl);
      this.worker.onmessage = (event: MessageEvent<{ type: string; now: number }>) => {
        if (event.data?.type === 'tick') {
          this.handleHeartbeatTick(event.data.now || Date.now());
        }
      };
      this.worker.onerror = () => {
        this.status.workerActive = false;
        this.emitStatus();
      };
      this.status.workerActive = true;
    } catch {
      this.status.workerActive = false;
    }
  }

  private handleHeartbeatTick(nowMs: number): void {
    this.refreshPermission();

    this.tickListeners.forEach((fn) => {
      try {
        fn(nowMs);
      } catch {
        // Ignore subscriber error
      }
    });

    this.postToServiceWorker({ type: 'CHECK_DUE_NOW' });
  }

  private bindWindowEvents(): void {
    if (typeof window === 'undefined') return;

    const triggerCatchUp = () => {
      void this.refreshAllPermissions();
      this.handleHeartbeatTick(Date.now());
    };

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        triggerCatchUp();
      } else {
        this.flushPendingSchedules();
        void this.requestPeriodicSync();
      }
    });

    window.addEventListener('focus', triggerCatchUp);
    window.addEventListener('online', () => {
      triggerCatchUp();
      void this.requestPeriodicSync();
    });
  }

  private bindServiceWorkerMessages(): void {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object' || !data.type) return;

      if (
        data.type === 'NOTIFICATION_NAVIGATE' ||
        data.type === 'SW_PRAYER_ARRIVED' ||
        data.type === 'SW_DHIKR_FIRED'
      ) {
        this.swEventListeners.forEach((fn) => {
          try {
            fn(data as ServiceWorkerBridgeEvent);
          } catch {
            // Ignore listener errors
          }
        });
      }
    });
  }

  public refreshPermission(): NotificationPermission {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      this.status.supported = false;
      this.status.permission = 'denied';
      return 'denied';
    }
    const perm = Notification.permission;
    if (perm !== this.status.permission) {
      this.status.permission = perm;
      this.emitStatus();
    }
    return perm;
  }

  public async requestPermission(): Promise<NotificationPermission> {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'denied';
    try {
      const perm = await Notification.requestPermission();
      this.status.permission = perm;
      this.emitStatus();
      if (perm === 'granted') {
        await this.ensureServiceWorkerReady();
        await this.requestPeriodicSync();
        this.flushPendingSchedules();
      }
      return perm;
    } catch {
      return this.refreshPermission();
    }
  }

  public async ensureServiceWorkerReady(): Promise<ExtendedServiceWorkerRegistration | null> {
    if (this.registration?.active) return this.registration;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;

    try {
      const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.ready);
      if (reg) {
        this.attachRegistration(reg);
        return this.registration;
      }
    } catch {
      // Ignore
    }
    return this.registration;
  }

  public async requestPeriodicSync(): Promise<boolean> {
    const reg = await this.ensureServiceWorkerReady();
    if (!reg) return false;

    let registered = false;

    if (reg.periodicSync) {
      this.status.periodicSyncSupported = true;
      try {
        let canRegister = true;
        if ('permissions' in navigator) {
          try {
            const permStatus = await navigator.permissions.query({
              name: 'periodic-background-sync' as PermissionName,
            });
            canRegister = permStatus.state === 'granted';
          } catch {
            canRegister = true;
          }
        }

        if (canRegister) {
          await reg.periodicSync.register('sadaqah-prayer-sync', {
            minInterval: 15 * 60 * 1000,
          });
          await reg.periodicSync.register('sadaqah-dhikr-sync', {
            minInterval: 15 * 60 * 1000,
          });
          registered = true;
        }
      } catch {
        registered = false;
      }
    }

    if (reg.sync) {
      try {
        await reg.sync.register('sadaqah-schedule-check');
      } catch {
        // Ignore if browser blocks background sync
      }
    }

    this.status.periodicSyncRegistered = registered;
    this.emitStatus();
    return registered;
  }

  private postToServiceWorker(message: Record<string, unknown>): boolean {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
    const target =
      this.registration?.active ||
      navigator.serviceWorker.controller ||
      this.registration?.waiting ||
      null;
    if (!target) return false;
    try {
      target.postMessage(message);
      return true;
    } catch {
      return false;
    }
  }

  private flushPendingSchedules(): void {
    let synced = false;
    if (this.pendingPrayerSchedule) {
      if (this.postToServiceWorker({ type: 'SYNC_PRAYER_SCHEDULE', payload: this.pendingPrayerSchedule })) {
        synced = true;
      }
    }
    if (this.pendingDhikrSchedule) {
      if (this.postToServiceWorker({ type: 'SYNC_DHIKR_SCHEDULE', payload: this.pendingDhikrSchedule })) {
        synced = true;
      }
    }
    if (synced) {
      this.status.lastSyncAt = Date.now();
      this.emitStatus();
    }
  }

  public syncPrayerSchedule(payload: PrayerSchedulePayload): void {
    this.pendingPrayerSchedule = payload;
    const sent = this.postToServiceWorker({ type: 'SYNC_PRAYER_SCHEDULE', payload });
    if (sent) {
      this.status.lastSyncAt = Date.now();
      this.emitStatus();
    } else {
      void this.ensureServiceWorkerReady().then(() => this.flushPendingSchedules());
    }
  }

  public syncDhikrSchedule(payload: DhikrSchedulePayload): void {
    this.pendingDhikrSchedule = payload;
    const sent = this.postToServiceWorker({ type: 'SYNC_DHIKR_SCHEDULE', payload });
    if (sent) {
      this.status.lastSyncAt = Date.now();
      this.emitStatus();
    } else {
      void this.ensureServiceWorkerReady().then(() => this.flushPendingSchedules());
    }
  }

  public markDelivered(key: string): void {
    if (!key) return;
    this.postToServiceWorker({ type: 'MARK_DELIVERED', key });
  }

  public triggerBackgroundCheckNow(): void {
    this.postToServiceWorker({ type: 'CHECK_DUE_NOW' });
  }

  public async showSystemNotification(options: SystemNotificationOptions): Promise<boolean> {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    if (Notification.permission !== 'granted') return false;

    const iconUrl = getAppIconUrl();

    try {
      const reg = await this.ensureServiceWorkerReady();
      if (reg && typeof reg.showNotification === 'function') {
        const swOptions: NotificationOptions & {
          vibrate?: number[];
          renotify?: boolean;
          actions?: SystemNotificationAction[];
        } = {
          body: options.body,
          icon: iconUrl,
          badge: iconUrl,
          tag: options.tag || `sadaqah-${Date.now()}`,
          dir: 'rtl',
          lang: 'ar',
          silent: options.silent ?? false,
          requireInteraction: options.requireInteraction ?? false,
          renotify: true,
          vibrate: options.vibrate || [160, 80, 160],
          data: options.data || { tab: 'home' },
          actions: options.actions || [],
        };
        await reg.showNotification(options.title, swOptions);
        return true;
      }
    } catch {
      // Fallback below
    }

    if (
      this.postToServiceWorker({
        type: 'SHOW_IMMEDIATE_NOTIFICATION',
        payload: options,
      })
    ) {
      return true;
    }

    try {
      const n = new Notification(options.title, {
        body: options.body,
        icon: iconUrl,
        badge: iconUrl,
        tag: options.tag,
        dir: 'rtl',
        lang: 'ar',
        silent: options.silent ?? false,
      });
      n.onclick = () => {
        window.focus();
        const targetTab = typeof options.data?.tab === 'string' ? options.data.tab : 'home';
        const playAdhan = options.data?.action === 'play_adhan';
        this.swEventListeners.forEach((fn) => {
          try {
            fn({ type: 'NOTIFICATION_NAVIGATE', tab: targetTab, playAdhan });
          } catch {
            // Ignore
          }
        });
        n.close();
      };
      return true;
    } catch {
      return false;
    }
  }

  public getStatus(): BackgroundEngineStatus {
    this.refreshPermission();
    return { ...this.status };
  }

  public subscribeStatus(fn: StatusSubscriber): () => void {
    this.statusListeners.add(fn);
    fn(this.getStatus());
    return () => {
      this.statusListeners.delete(fn);
    };
  }

  public subscribeTick(fn: TickSubscriber): () => void {
    this.tickListeners.add(fn);
    return () => {
      this.tickListeners.delete(fn);
    };
  }

  public onServiceWorkerEvent(fn: SwEventSubscriber): () => void {
    this.swEventListeners.add(fn);
    return () => {
      this.swEventListeners.delete(fn);
    };
  }

  private emitStatus(): void {
    const snap = { ...this.status };
    this.statusListeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {
        // Ignore
      }
    });
  }
}

export const backgroundNotificationBridge = new BackgroundNotificationBridge();
