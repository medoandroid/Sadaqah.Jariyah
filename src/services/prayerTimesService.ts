/**
 * Centralized Unified Smart Prayer Times & Adhan Service
 * - Single source of truth for all prayer times, countdowns, next prayer detection, and adhan across the application
 * - High-precision GPS detection + Arabic street/district reverse geocoding (Nominatim + BigDataCloud fallback)
 * - Worldwide Arabic/English address & neighborhood search for pinpoint prayer timing
 * - Auto-selects official Fiqh calculation method per country while allowing manual override
 * - Real AlAdhan API sync with coordinate-keyed caching, 10s Web Worker heartbeat, and Service Worker IndexedDB sync
 * - 7-day native OS calendar (.ics) prayer alarm exporter for guaranteed closed-browser alerts
 */

import {
  calculatePrayerTimes,
  fetchRealPrayerTimes,
  POPULAR_CITIES,
  ADHAN_VOICES,
  CityLocation,
  PrayerTimesResult,
  AdhanVoice,
  formatRemainingTime,
  getRecommendedMethodForCountry,
  generatePrayerCalendarICS,
} from '../utils/prayerTimes';
import { storageService } from './storageService';
import { playPeacefulChime } from '../utils/soundEffects';
import {
  backgroundNotificationBridge,
  PrayerAlertId,
  PrayerSchedulePayload,
} from './backgroundNotificationBridge';

export type { PrayerAlertId };

export interface CustomLocationCoords {
  lat: number;
  lng: number;
  label: string;
  fullAddress?: string;
  district?: string;
  city?: string;
  governorate?: string;
  country?: string;
  countryCode?: string;
  accuracyMeters?: number;
  source?: 'gps' | 'search';
}

export interface AddressSearchResult {
  id: string;
  label: string;
  fullAddress: string;
  lat: number;
  lng: number;
  district?: string;
  city?: string;
  governorate?: string;
  country?: string;
  countryCode?: string;
}

export interface PrayerSettings {
  cityId: string;
  methodId: number;
  customCoords: CustomLocationCoords | null;
  selectedAdhanVoice: string;
  enableAdhanSound: boolean;
  enableNotifications: boolean;
  volume: number;
  prePrayerMinutes: number; // 0 | 5 | 10 | 15
  prayerAlerts: Record<PrayerAlertId, boolean>;
}

export interface NextScheduledPrayerAlert {
  prayerId: PrayerAlertId;
  prayerName: string;
  timeFormatted: string;
  preMinutes: number;
  preTimeFormatted?: string;
}

const DEFAULT_PRAYER_ALERTS: Record<PrayerAlertId, boolean> = {
  fajr: true,
  sunrise: false,
  dhuhr: true,
  asr: true,
  maghrib: true,
  isha: true,
};

const DELIVERED_ALERTS_STORAGE_KEY = 'prayer_delivered_alerts_v1';

type Subscriber = (result: PrayerTimesResult, settings: PrayerSettings) => void;
type AdhanSubscriber = (isPlaying: boolean, activeVoice: AdhanVoice | null) => void;

function getDateKey(dateObj: Date = new Date()): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function uniqueNonEmpty(parts: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const clean = (p || '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

class PrayerTimesService {
  private currentResult: PrayerTimesResult;
  private settings: PrayerSettings;
  private listeners: Set<Subscriber> = new Set();
  private adhanListeners: Set<AdhanSubscriber> = new Set();
  private tickerInterval: ReturnType<typeof setInterval> | null = null;
  private refreshInterval: ReturnType<typeof setInterval> | null = null;
  private isFetching: boolean = false;

  // Audio Adhan Controller
  private adhanAudio: HTMLAudioElement | null = null;
  private isAdhanPlayingState: boolean = false;
  private activeVoiceObj: AdhanVoice | null = null;

  // Persistent deduplication map { key: timestamp }
  private deliveredAlerts: Record<string, number> = {};
  private lastAlertDateKey: string = getDateKey(new Date());

  constructor() {
    this.settings = this.loadSettings();
    this.deliveredAlerts = this.loadDeliveredAlerts();
    const loc = this.getActiveLocation();

    this.currentResult = calculatePrayerTimes(
      new Date(),
      loc.latitude,
      loc.longitude,
      loc.timezone,
      this.settings.methodId,
      loc.name,
      loc.country
    );

    this.syncScheduleToBackground();
    void this.fetchTimes(false);

    this.tickerInterval = setInterval(() => {
      this.tick();
    }, 1000);

    // Unthrottled Web Worker heartbeat (10s) survives background tab throttling
    backgroundNotificationBridge.subscribeTick(() => {
      this.tick();
    });

    backgroundNotificationBridge.onServiceWorkerEvent((event) => {
      if (event.type === 'SW_PRAYER_ARRIVED') {
        const todayKey = getDateKey(new Date());
        const key = `prayer_${event.prayerId}_${todayKey}`;
        this.markKeyDeliveredLocal(key);
        if (
          this.settings.enableAdhanSound &&
          event.prayerId !== 'sunrise' &&
          !this.isAdhanPlayingState
        ) {
          this.playAdhan();
        }
      }
    });

    this.refreshInterval = setInterval(() => {
      void this.fetchTimes(false);
    }, 30 * 60 * 1000);
  }

  private loadDeliveredAlerts(): Record<string, number> {
    const raw = storageService.get<Record<string, number>>(DELIVERED_ALERTS_STORAGE_KEY, {});
    const cutoff = Date.now() - 36 * 60 * 60 * 1000;
    const pruned: Record<string, number> = {};
    if (raw && typeof raw === 'object') {
      Object.entries(raw).forEach(([k, ts]) => {
        if (typeof ts === 'number' && ts >= cutoff) {
          pruned[k] = ts;
        }
      });
    }
    return pruned;
  }

  private markKeyDeliveredLocal(key: string): void {
    this.deliveredAlerts[key] = Date.now();
    const cutoff = Date.now() - 36 * 60 * 60 * 1000;
    Object.keys(this.deliveredAlerts).forEach((k) => {
      if (this.deliveredAlerts[k] < cutoff) {
        delete this.deliveredAlerts[k];
      }
    });
    storageService.set(DELIVERED_ALERTS_STORAGE_KEY, this.deliveredAlerts);
  }

  private markKeyDeliveredEverywhere(key: string): void {
    this.markKeyDeliveredLocal(key);
    backgroundNotificationBridge.markDelivered(key);
  }

  private loadSettings(): PrayerSettings {
    const cityId = storageService.getString('prayer_selected_city', 'cairo');
    const methodId = storageService.getNumber('prayer_selected_method', 5);
    const customCoords = storageService.get<CustomLocationCoords | null>(
      'prayer_custom_coords',
      null
    );
    const selectedAdhanVoice = storageService.getString('prayer_selected_adhan_voice', 'abdulbasit');
    const enableAdhanSound = storageService.get<boolean>('prayer_enable_adhan_sound', false);
    const enableNotifications = storageService.get<boolean>('prayer_enable_notifications', false);
    const volume = storageService.getNumber('prayer_volume', 0.9);
    const prePrayerMinutes = storageService.getNumber('prayer_pre_alert_minutes', 10);
    const savedAlerts = storageService.get<Partial<Record<PrayerAlertId, boolean>> | null>(
      'prayer_per_prayer_alerts',
      null
    );

    return {
      cityId,
      methodId,
      customCoords,
      selectedAdhanVoice,
      enableAdhanSound,
      enableNotifications,
      volume,
      prePrayerMinutes,
      prayerAlerts: {
        ...DEFAULT_PRAYER_ALERTS,
        ...(savedAlerts || {}),
      },
    };
  }

  public getSettings(): PrayerSettings {
    return {
      ...this.settings,
      customCoords: this.settings.customCoords ? { ...this.settings.customCoords } : null,
      prayerAlerts: { ...this.settings.prayerAlerts },
    };
  }

  public getActiveLocation(): CityLocation {
    if (this.settings.customCoords) {
      return {
        id: 'custom',
        name: this.settings.customCoords.label,
        country: this.settings.customCoords.country || 'موقعي الدقيق',
        latitude: this.settings.customCoords.lat,
        longitude: this.settings.customCoords.lng,
        timezone: -new Date().getTimezoneOffset() / 60,
        region: this.settings.customCoords.governorate || this.settings.customCoords.district,
      };
    }
    const found = POPULAR_CITIES.find((c) => c.id === this.settings.cityId);
    return found || POPULAR_CITIES[0];
  }

  public getPrayerTimes(): PrayerTimesResult {
    return this.currentResult;
  }

  public subscribe(fn: Subscriber): () => void {
    this.listeners.add(fn);
    fn(this.currentResult, this.getSettings());
    return () => {
      this.listeners.delete(fn);
    };
  }

  public subscribeAdhan(fn: AdhanSubscriber): () => void {
    this.adhanListeners.add(fn);
    fn(this.isAdhanPlayingState, this.activeVoiceObj);
    return () => {
      this.adhanListeners.delete(fn);
    };
  }

  private notify() {
    const snapSettings = this.getSettings();
    this.listeners.forEach((fn) => {
      try {
        fn(this.currentResult, snapSettings);
      } catch {
        // Ignore subscriber error
      }
    });
  }

  private notifyAdhan() {
    this.adhanListeners.forEach((fn) => {
      try {
        fn(this.isAdhanPlayingState, this.activeVoiceObj);
      } catch {
        // Ignore subscriber error
      }
    });
  }

  public syncScheduleToBackground(): void {
    const loc = this.getActiveLocation();
    const res = this.currentResult;
    const todayKey = getDateKey(new Date());

    const payload: PrayerSchedulePayload = {
      enableNotifications: this.settings.enableNotifications,
      cityName: loc.name,
      lat: loc.latitude,
      lng: loc.longitude,
      methodId: this.settings.methodId,
      dateKey: todayKey,
      prePrayerMinutes: this.settings.prePrayerMinutes,
      prayerAlerts: { ...this.settings.prayerAlerts },
      prayers: [
        { id: 'fajr', arabicName: 'الفجر', timestamp: res.fajrDate.getTime(), timeFormatted: res.fajr },
        { id: 'sunrise', arabicName: 'الشروق', timestamp: res.sunriseDate.getTime(), timeFormatted: res.sunrise },
        { id: 'dhuhr', arabicName: 'الظهر', timestamp: res.dhuhrDate.getTime(), timeFormatted: res.dhuhr },
        { id: 'asr', arabicName: 'العصر', timestamp: res.asrDate.getTime(), timeFormatted: res.asr },
        { id: 'maghrib', arabicName: 'المغرب', timestamp: res.maghribDate.getTime(), timeFormatted: res.maghrib },
        { id: 'isha', arabicName: 'العشاء', timestamp: res.ishaDate.getTime(), timeFormatted: res.isha },
      ],
      updatedAt: Date.now(),
    };

    backgroundNotificationBridge.syncPrayerSchedule(payload);
  }

  public async setCity(cityId: string) {
    this.settings.cityId = cityId;
    this.settings.customCoords = null;
    storageService.setString('prayer_selected_city', cityId);
    storageService.remove('prayer_custom_coords');
    this.notify();
    await this.fetchTimes(true);
  }

  public async setMethod(methodId: number) {
    this.settings.methodId = methodId;
    storageService.setNumber('prayer_selected_method', methodId);
    this.notify();
    await this.fetchTimes(true);
  }

  public async setCustomCoords(coords: CustomLocationCoords, autoMatchMethod = true) {
    this.settings.customCoords = coords;
    storageService.set('prayer_custom_coords', coords);

    if (autoMatchMethod && coords.countryCode) {
      const recommended = getRecommendedMethodForCountry(coords.countryCode);
      this.settings.methodId = recommended;
      storageService.setNumber('prayer_selected_method', recommended);
    }

    this.notify();
    await this.fetchTimes(true);
  }

  public setAdhanVoice(voiceId: string) {
    this.settings.selectedAdhanVoice = voiceId;
    storageService.setString('prayer_selected_adhan_voice', voiceId);
    this.notify();
  }

  public setEnableAdhanSound(enabled: boolean) {
    this.settings.enableAdhanSound = enabled;
    storageService.set('prayer_enable_adhan_sound', enabled);
    this.notify();
  }

  public setPrePrayerMinutes(minutes: number) {
    const clean = [0, 5, 10, 15].includes(minutes) ? minutes : 10;
    this.settings.prePrayerMinutes = clean;
    storageService.setNumber('prayer_pre_alert_minutes', clean);
    this.syncScheduleToBackground();
    this.notify();
  }

  public setPrayerAlert(prayerId: PrayerAlertId, enabled: boolean) {
    this.settings.prayerAlerts = {
      ...this.settings.prayerAlerts,
      [prayerId]: enabled,
    };
    storageService.set('prayer_per_prayer_alerts', this.settings.prayerAlerts);
    this.syncScheduleToBackground();
    this.notify();
  }

  public async setEnableNotifications(enabled: boolean): Promise<boolean> {
    if (enabled) {
      const permission = await backgroundNotificationBridge.requestPermission();
      if (permission !== 'granted') {
        this.settings.enableNotifications = false;
        storageService.set('prayer_enable_notifications', false);
        this.syncScheduleToBackground();
        this.notify();
        return false;
      }
      await backgroundNotificationBridge.requestPeriodicSync();
    }
    this.settings.enableNotifications = enabled;
    storageService.set('prayer_enable_notifications', enabled);
    this.syncScheduleToBackground();
    this.notify();
    return enabled;
  }

  public setVolume(vol: number) {
    const clamped = Math.min(1, Math.max(0, vol));
    this.settings.volume = clamped;
    storageService.setNumber('prayer_volume', clamped);
    if (this.adhanAudio) {
      this.adhanAudio.volume = clamped;
    }
    this.notify();
  }

  public async refresh(): Promise<PrayerTimesResult> {
    return this.fetchTimes(true);
  }

  public getNextScheduledAlert(): NextScheduledPrayerAlert | null {
    if (!this.settings.enableNotifications) return null;
    const nowMs = Date.now();
    const res = this.currentResult;
    const list: { id: PrayerAlertId; arabicName: string; date: Date; timeFormatted: string }[] = [
      { id: 'fajr', arabicName: 'الفجر', date: res.fajrDate, timeFormatted: res.fajr },
      { id: 'sunrise', arabicName: 'الشروق', date: res.sunriseDate, timeFormatted: res.sunrise },
      { id: 'dhuhr', arabicName: 'الظهر', date: res.dhuhrDate, timeFormatted: res.dhuhr },
      { id: 'asr', arabicName: 'العصر', date: res.asrDate, timeFormatted: res.asr },
      { id: 'maghrib', arabicName: 'المغرب', date: res.maghribDate, timeFormatted: res.maghrib },
      { id: 'isha', arabicName: 'العشاء', date: res.ishaDate, timeFormatted: res.isha },
    ];

    const enabledList = list.filter((p) => this.settings.prayerAlerts[p.id] !== false);
    if (enabledList.length === 0) return null;

    const upcoming = enabledList.find((p) => p.date.getTime() > nowMs);
    const chosen = upcoming || enabledList[0];
    const isTomorrow = !upcoming;
    const targetMs = isTomorrow
      ? chosen.date.getTime() + 24 * 60 * 60 * 1000
      : chosen.date.getTime();

    const preMins = chosen.id === 'sunrise' ? 0 : this.settings.prePrayerMinutes;
    let preTimeFormatted: string | undefined;
    if (preMins > 0) {
      const preDate = new Date(targetMs - preMins * 60 * 1000);
      const rawH = preDate.getHours();
      const m = String(preDate.getMinutes()).padStart(2, '0');
      const suffix = rawH >= 12 ? 'م' : 'ص';
      const h12 = rawH % 12 || 12;
      preTimeFormatted = `${h12}:${m} ${suffix}`;
    }

    return {
      prayerId: chosen.id,
      prayerName: isTomorrow ? `${chosen.arabicName} (غداً)` : chosen.arabicName,
      timeFormatted: chosen.timeFormatted,
      preMinutes: preMins,
      preTimeFormatted,
    };
  }

  public async sendTestPrayerNotification(): Promise<boolean> {
    const perm = await backgroundNotificationBridge.requestPermission();
    if (perm !== 'granted') return false;

    if (!this.settings.enableNotifications) {
      this.settings.enableNotifications = true;
      storageService.set('prayer_enable_notifications', true);
      this.syncScheduleToBackground();
      this.notify();
    }

    const loc = this.getActiveLocation();
    const next = this.currentResult.nextPrayer;

    return backgroundNotificationBridge.showSystemNotification({
      title: `إشعار تجريبي · صلاة ${next.arabicName}`,
      body: `إشعارات مواقيت الصلاة مفعّلة بنجاح حسب عنوانك (${loc.name}). الموعد القادم: ${next.time} (متبقي ${next.remainingFormatted}).`,
      tag: `prayer-test-${Date.now()}`,
      requireInteraction: false,
      vibrate: [200, 100, 200],
      data: { tab: 'prayer', action: 'open_prayer' },
      actions: [
        { action: 'play_adhan', title: 'سماع الأذان' },
        { action: 'open_prayer', title: 'فتح المواقيت' },
      ],
    });
  }

  /**
   * Searches any street, neighborhood, district, town, or city worldwide via OpenStreetMap Nominatim (Arabic)
   */
  public async searchAddressLocation(query: string): Promise<AddressSearchResult[]> {
    const q = query.trim();
    if (q.length < 2) return [];

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&accept-language=ar&addressdetails=1&limit=6`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timer);
      if (!res.ok) return [];

      const list = (await res.json()) as Array<{
        place_id: number;
        lat: string;
        lon: string;
        display_name: string;
        name?: string;
        address?: Record<string, string>;
      }>;

      return list.map((item) => {
        const addr = item.address || {};
        const district =
          addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || addr.road || '';
        const city =
          addr.city || addr.town || addr.village || addr.municipality || addr.county || item.name || '';
        const governorate = addr.state || addr.region || '';
        const country = addr.country || '';
        const countryCode = (addr.country_code || '').toUpperCase();

        const shortParts = uniqueNonEmpty([district, city, governorate]);
        const label = shortParts.slice(0, 2).join('، ') || item.name || item.display_name.split(',')[0];
        const fullParts = uniqueNonEmpty([district, city, governorate, country]);
        const fullAddress = fullParts.join('، ') || item.display_name;

        return {
          id: String(item.place_id),
          label,
          fullAddress,
          lat: Math.round(parseFloat(item.lat) * 100000) / 100000,
          lng: Math.round(parseFloat(item.lon) * 100000) / 100000,
          district: district || undefined,
          city: city || undefined,
          governorate: governorate || undefined,
          country: country || undefined,
          countryCode: countryCode || undefined,
        };
      });
    } catch {
      return [];
    }
  }

  public async selectAddressResult(item: AddressSearchResult): Promise<void> {
    await this.setCustomCoords(
      {
        lat: item.lat,
        lng: item.lng,
        label: item.label,
        fullAddress: item.fullAddress,
        district: item.district,
        city: item.city,
        governorate: item.governorate,
        country: item.country,
        countryCode: item.countryCode,
        source: 'search',
      },
      true
    );
  }

  /**
   * High-accuracy GPS detection with rich street/district Arabic reverse geocoding
   * Uses OpenStreetMap Nominatim + BigDataCloud fallback and auto-selects official Fiqh calculation method.
   */
  public async detectGPSLocation(): Promise<{
    success: boolean;
    label?: string;
    fullAddress?: string;
    accuracyMeters?: number;
    error?: string;
  }> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      backgroundNotificationBridge.setGeoPermissionHint('unsupported');
      return { success: false, error: 'المتصفح لا يدعم تحديد الموقع الجغرافي (GPS)' };
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          backgroundNotificationBridge.setGeoPermissionHint('granted');
          const lat = Math.round(pos.coords.latitude * 100000) / 100000;
          const lng = Math.round(pos.coords.longitude * 100000) / 100000;
          const accuracyMeters = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : undefined;

          let district = '';
          let city = '';
          let governorate = '';
          let country = '';
          let countryCode = '';
          let fullAddress = '';

          // 1. Primary: OpenStreetMap Nominatim Arabic reverse geocoding (street & district precision)
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 6000);
            const nomRes = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=ar&addressdetails=1`,
              { signal: controller.signal }
            );
            clearTimeout(timer);
            if (nomRes.ok) {
              const nomData = await nomRes.json();
              const a = nomData.address || {};
              district = a.neighbourhood || a.suburb || a.quarter || a.city_district || a.road || '';
              city = a.city || a.town || a.village || a.municipality || a.county || '';
              governorate = a.state || a.region || '';
              country = a.country || '';
              countryCode = (a.country_code || '').toUpperCase();
              fullAddress = uniqueNonEmpty([a.road, district, city, governorate, country]).join('، ');
            }
          } catch {
            // Fallback below
          }

          // 2. Fallback / Enrichment: BigDataCloud Arabic reverse geocoding
          if (!city && !district) {
            try {
              const geoRes = await fetch(
                `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=ar`
              );
              if (geoRes.ok) {
                const geoData = await geoRes.json();
                district = geoData.locality || '';
                city = geoData.city || geoData.principalSubdivision || '';
                governorate = geoData.principalSubdivision || '';
                country = geoData.countryName || '';
                countryCode = (geoData.countryCode || '').toUpperCase();
                fullAddress = uniqueNonEmpty([district, city, governorate, country]).join('، ');
              }
            } catch {
              // Coordinates-only fallback
            }
          }

          const shortParts = uniqueNonEmpty([district, city, governorate]);
          const label = shortParts.slice(0, 2).join('، ') || `موقعي (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
          const finalFullAddress = fullAddress || label;

          const custom: CustomLocationCoords = {
            lat,
            lng,
            label,
            fullAddress: finalFullAddress,
            district: district || undefined,
            city: city || undefined,
            governorate: governorate || undefined,
            country: country || undefined,
            countryCode: countryCode || undefined,
            accuracyMeters,
            source: 'gps',
          };

          await this.setCustomCoords(custom, true);
          resolve({
            success: true,
            label,
            fullAddress: finalFullAddress,
            accuracyMeters,
          });
        },
        (err) => {
          let msg = 'تعذر الوصول إلى الموقع الجغرافي الدقيق';
          if (err.code === 1) {
            backgroundNotificationBridge.setGeoPermissionHint('denied');
            msg = 'تم رفض إذن الموقع الجغرافي. يمكنك السماح به من إعدادات المتصفح أو البحث باسم الحي/المدينة يدوياً.';
          } else if (err.code === 2) {
            msg = 'خدمة تحديد الموقع غير متاحة حالياً. تأكد من تفعيل GPS أو ابحث بعنوانك يدوياً.';
          } else if (err.code === 3) {
            msg = 'انتهت مهلة تحديد الموقع. حاول مرة أخرى أو اكتب اسم منطقتك في البحث.';
          }
          resolve({ success: false, error: msg });
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
      );
    });
  }

  /**
   * Generates & downloads a 7-day native OS calendar (.ics) file containing exact prayer alarms
   * (guaranteed to alert on iOS/Android/Desktop even when browser is completely closed & offline).
   */
  public async export7DaysPrayerICS(): Promise<boolean> {
    try {
      const loc = this.getActiveLocation();
      const days: PrayerTimesResult[] = [];
      const base = new Date();

      for (let offset = 0; offset < 7; offset++) {
        const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset, 12, 0, 0);
        if (offset === 0) {
          days.push(this.currentResult);
        } else {
          const dayResult = await fetchRealPrayerTimes(loc, this.settings.methodId, d);
          days.push(dayResult);
        }
      }

      const locationLabel = this.settings.customCoords?.fullAddress || `${loc.name} - ${loc.country}`;
      const icsContent = generatePrayerCalendarICS(
        days,
        locationLabel,
        this.settings.prePrayerMinutes,
        this.settings.prayerAlerts
      );

      const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sadaqah-prayer-alarms-7days.ics`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Adhan Audio Controller
   */
  public playAdhan(voiceId?: string): void {
    const targetVoiceId = voiceId || this.settings.selectedAdhanVoice;
    const voice = ADHAN_VOICES.find((v) => v.id === targetVoiceId) || ADHAN_VOICES[0];

    if (this.isAdhanPlayingState && this.activeVoiceObj?.id === voice.id) {
      this.stopAdhan();
      return;
    }

    this.stopAdhan();

    if (voice.isFallbackChime || !voice.url) {
      playPeacefulChime();
      this.isAdhanPlayingState = true;
      this.activeVoiceObj = voice;
      this.notifyAdhan();
      setTimeout(() => {
        this.isAdhanPlayingState = false;
        this.activeVoiceObj = null;
        this.notifyAdhan();
      }, 3500);
      return;
    }

    try {
      this.adhanAudio = new Audio(voice.url);
      this.adhanAudio.volume = this.settings.volume;

      this.adhanAudio.onplay = () => {
        this.isAdhanPlayingState = true;
        this.activeVoiceObj = voice;
        this.notifyAdhan();
      };

      this.adhanAudio.onended = () => {
        this.isAdhanPlayingState = false;
        this.activeVoiceObj = null;
        this.adhanAudio = null;
        this.notifyAdhan();
      };

      this.adhanAudio.onerror = () => {
        playPeacefulChime();
        this.isAdhanPlayingState = false;
        this.activeVoiceObj = null;
        this.adhanAudio = null;
        this.notifyAdhan();
      };

      this.adhanAudio.play().catch(() => {
        playPeacefulChime();
        this.isAdhanPlayingState = false;
        this.activeVoiceObj = null;
        this.notifyAdhan();
      });
    } catch {
      playPeacefulChime();
      this.isAdhanPlayingState = false;
      this.activeVoiceObj = null;
      this.notifyAdhan();
    }
  }

  public stopAdhan(): void {
    if (this.adhanAudio) {
      try {
        this.adhanAudio.pause();
        this.adhanAudio.currentTime = 0;
      } catch {}
      this.adhanAudio = null;
    }
    this.isAdhanPlayingState = false;
    this.activeVoiceObj = null;
    this.notifyAdhan();
  }

  public isAdhanPlaying(): boolean {
    return this.isAdhanPlayingState;
  }

  public getPlayingVoice(): AdhanVoice | null {
    return this.activeVoiceObj;
  }

  private tick() {
    const now = new Date();
    const nowMs = now.getTime();
    const todayKey = getDateKey(now);

    if (todayKey !== this.lastAlertDateKey) {
      this.lastAlertDateKey = todayKey;
      void this.fetchTimes(false);
      return;
    }

    const { fajrDate, sunriseDate, dhuhrDate, asrDate, maghribDate, ishaDate } = this.currentResult;

    const prayerList: {
      id: PrayerAlertId;
      arabicName: string;
      date: Date;
      time12: string;
      time24: string;
      isObligatory: boolean;
    }[] = [
      { id: 'fajr', arabicName: 'الفجر', date: fajrDate, time12: this.currentResult.fajr, time24: this.currentResult.fajr24, isObligatory: true },
      { id: 'sunrise', arabicName: 'الشروق', date: sunriseDate, time12: this.currentResult.sunrise, time24: this.currentResult.sunrise24, isObligatory: false },
      { id: 'dhuhr', arabicName: 'الظهر', date: dhuhrDate, time12: this.currentResult.dhuhr, time24: this.currentResult.dhuhr24, isObligatory: true },
      { id: 'asr', arabicName: 'العصر', date: asrDate, time12: this.currentResult.asr, time24: this.currentResult.asr24, isObligatory: true },
      { id: 'maghrib', arabicName: 'المغرب', date: maghribDate, time12: this.currentResult.maghrib, time24: this.currentResult.maghrib24, isObligatory: true },
      { id: 'isha', arabicName: 'العشاء', date: ishaDate, time12: this.currentResult.isha, time24: this.currentResult.isha24, isObligatory: true },
    ];

    const nextP = prayerList.find((p) => p.date.getTime() > nowMs);
    const nextDate = nextP ? nextP.date : new Date(fajrDate.getTime() + 24 * 60 * 60 * 1000);
    const nextId = nextP ? nextP.id : 'fajr';
    const nextArabic = nextP ? nextP.arabicName : 'الفجر (الغد)';
    const nextTime12 = nextP ? nextP.time12 : this.currentResult.fajr;
    const nextTime24 = nextP ? nextP.time24 : this.currentResult.fajr24;

    const prevP = [...prayerList].reverse().find((p) => p.date.getTime() <= nowMs);
    const prevDate = prevP ? prevP.date : new Date(ishaDate.getTime() - 24 * 60 * 60 * 1000);

    const remainingMs = Math.max(0, nextDate.getTime() - nowMs);
    const totalPeriodMs = Math.max(1000, nextDate.getTime() - prevDate.getTime());
    const elapsedPeriodMs = Math.max(0, nowMs - prevDate.getTime());
    const progressPercent = Math.min(100, Math.max(0, Math.round((elapsedPeriodMs / totalPeriodMs) * 100)));

    this.currentResult.nextPrayer = {
      id: nextId,
      arabicName: nextArabic,
      time: nextTime12,
      time24: nextTime24,
      remainingMs,
      remainingFormatted: formatRemainingTime(remainingMs),
      remainingSecondsTotal: Math.floor(remainingMs / 1000),
      progressPercent,
    };

    if (prevP) {
      this.currentResult.currentPrayer = {
        id: prevP.id,
        arabicName: prevP.arabicName,
        time: prevP.time12,
        time24: prevP.time24,
      };
    }

    const cityName = this.getActiveLocation().name;
    const preMinutes = this.settings.prePrayerMinutes;

    prayerList.forEach((prayer) => {
      const prayerEnabled = this.settings.prayerAlerts[prayer.id] !== false;
      if (!prayerEnabled) return;

      const prayerTs = prayer.date.getTime();

      if (this.settings.enableNotifications && preMinutes > 0 && prayer.isObligatory) {
        const preTs = prayerTs - preMinutes * 60 * 1000;
        const preDiff = nowMs - preTs;
        const preKey = `pre_${prayer.id}_${todayKey}_${preMinutes}`;
        if (
          preDiff >= 0 &&
          preDiff <= 5 * 60 * 1000 &&
          nowMs < prayerTs &&
          !this.deliveredAlerts[preKey]
        ) {
          this.markKeyDeliveredEverywhere(preKey);
          void this.triggerPrePrayerNotification(prayer.id, prayer.arabicName, prayer.time12, cityName, preMinutes);
        }
      }

      const diff = nowMs - prayerTs;
      const alertKey = `prayer_${prayer.id}_${todayKey}`;
      if (diff >= 0 && diff <= 8 * 60 * 1000 && !this.deliveredAlerts[alertKey]) {
        this.markKeyDeliveredEverywhere(alertKey);
        this.triggerPrayerAlarm(prayer.id, prayer.arabicName, prayer.time12, cityName, prayer.isObligatory);
      }
    });

    this.notify();
  }

  private async triggerPrePrayerNotification(
    prayerId: PrayerAlertId,
    prayerName: string,
    timeFormatted: string,
    cityName: string,
    preMinutes: number
  ): Promise<void> {
    if (!this.settings.enableNotifications) return;
    await backgroundNotificationBridge.showSystemNotification({
      title: `اقترب موعد صلاة ${prayerName}`,
      body: `متبقي ${preMinutes} دقائق على أذان ${prayerName} (${timeFormatted}) بتوقيت ${cityName}. استعد للوضوء والصلاة.`,
      tag: `pre_${prayerId}_${getDateKey(new Date())}_${preMinutes}`,
      vibrate: [140, 80, 140],
      data: { tab: 'prayer', action: 'open_prayer', prayerId },
      actions: [{ action: 'open_prayer', title: 'عرض المواقيت' }],
    });
  }

  private triggerPrayerAlarm(
    prayerId: PrayerAlertId,
    prayerName: string,
    timeFormatted: string,
    cityName: string,
    isObligatory: boolean
  ) {
    if (isObligatory && this.settings.enableAdhanSound) {
      this.playAdhan();
    }

    if (this.settings.enableNotifications) {
      const title =
        prayerId === 'sunrise'
          ? `أشرقت الشمس · ${timeFormatted}`
          : `حان الآن موعد أذان ${prayerName}`;
      const body =
        prayerId === 'sunrise'
          ? `وقت شروق الشمس بتوقيت ${cityName} (${timeFormatted}). لا تنسَ صلاة الضحى وأذكار الصباح.`
          : `حسب التوقيت المحلي لـ ${cityName} (${timeFormatted}). حي على الصلاة، حي على الفلاح.`;

      void backgroundNotificationBridge.showSystemNotification({
        title,
        body,
        tag: `prayer_${prayerId}_${getDateKey(new Date())}`,
        requireInteraction: isObligatory,
        vibrate: [240, 120, 240, 120, 320],
        data: {
          tab: 'prayer',
          action: prayerId === 'sunrise' ? 'open_adhkar' : 'play_adhan',
          prayerId,
        },
        actions:
          prayerId === 'sunrise'
            ? [{ action: 'open_adhkar', title: 'أذكار الصباح' }]
            : [
                { action: 'play_adhan', title: 'سماع الأذان' },
                { action: 'open_prayer', title: 'المواقيت' },
              ],
      });
    }
  }

  private async fetchTimes(_forceNotify = false): Promise<PrayerTimesResult> {
    if (this.isFetching) return this.currentResult;
    this.isFetching = true;

    try {
      const loc = this.getActiveLocation();
      const res = await fetchRealPrayerTimes(loc, this.settings.methodId, new Date());
      this.currentResult = res;
      this.syncScheduleToBackground();
      this.notify();
      return res;
    } catch {
      this.syncScheduleToBackground();
      return this.currentResult;
    } finally {
      this.isFetching = false;
    }
  }
}

export const prayerTimesService = new PrayerTimesService();
