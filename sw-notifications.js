/* eslint-disable no-restricted-globals */
/**
 * Sadaqah Jariyah - Background Notifications, Daily Reminders & Prayer Times Service Worker Engine
 * Loaded via Workbox importScripts('./sw-notifications.js').
 *
 * Capabilities:
 * - Persists prayer times, periodic dhikr schedules, and fixed daily reminders inside IndexedDB.
 * - Uses experimental Notification Triggers API (TimestampTrigger) when available for exact OS-level closed-browser delivery.
 * - Handles Periodic Background Sync ('sadaqah-prayer-sync', 'sadaqah-dhikr-sync'), Background Sync ('sadaqah-schedule-check'), Web Push, and client heartbeats.
 * - Auto-refreshes today's prayer schedule directly from AlAdhan API using exact coordinates when a new day starts while the app is closed.
 * - Handles interactive notification clicks & action buttons (play Adhan, open Prayer Times, Tasbeeh, Adhkar).
 */

const BG_DB_NAME = 'sadaqah_bg_notifications_db';
const BG_DB_VERSION = 1;
const BG_STORE_NAME = 'schedules';

function openBgDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BG_DB_NAME, BG_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BG_STORE_NAME)) {
        db.createObjectStore(BG_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  try {
    const db = await openBgDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(BG_STORE_NAME, 'readonly');
      const req = tx.objectStore(BG_STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet(key, value) {
  try {
    const db = await openBgDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(BG_STORE_NAME, 'readwrite');
      tx.objectStore(BG_STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage quota errors in background
  }
}

function getIconUrl() {
  try {
    return new URL('pwa-192x192.png', self.registration.scope).href;
  } catch {
    return '/pwa-192x192.png';
  }
}

function getTodayKey(dateObj) {
  const d = dateObj || new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isInsideQuietHours(dhikrCfg, nowDate) {
  if (!dhikrCfg || !dhikrCfg.quietHoursEnabled) return false;
  const h = nowDate.getHours();
  const start = Number(dhikrCfg.quietStartHour ?? 23);
  const end = Number(dhikrCfg.quietEndHour ?? 6);
  if (start > end) {
    return h >= start || h < end;
  }
  return h >= start && h < end;
}

function parseAlAdhanTimeToMs(timeStr, baseDate) {
  if (!timeStr || typeof timeStr !== 'string') return 0;
  const clean = timeStr.split(' ')[0];
  const parts = clean.split(':');
  if (parts.length < 2) return 0;
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  if (isNaN(hours) || isNaN(minutes)) return 0;
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), hours, minutes, 0, 0);
  return d.getTime();
}

function format12HourAr(ms) {
  const d = new Date(ms);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const suffix = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `${h}:${m} ${suffix}`;
}

/**
 * Schedules future notifications using Chrome's experimental Notification Triggers API (TimestampTrigger)
 * whenever the host browser supports it, enabling exact-time closed-browser delivery.
 */
async function scheduleNativeTriggersIfSupported(prayerCfg, dhikrCfg) {
  if (typeof TimestampTrigger === 'undefined') return false;
  const nowMs = Date.now();
  const iconUrl = getIconUrl();

  try {
    // 1. Schedule upcoming prayer triggers
    if (prayerCfg && prayerCfg.enableNotifications && Array.isArray(prayerCfg.prayers)) {
      const alertsMap = prayerCfg.prayerAlerts || {};
      const preMinutes = Number(prayerCfg.prePrayerMinutes || 0);
      const cityName = prayerCfg.cityName || 'موقعك';
      const todayKey = prayerCfg.dateKey || getTodayKey(new Date());

      for (const p of prayerCfg.prayers) {
        if (!p || !p.timestamp || alertsMap[p.id] === false) continue;

        if (preMinutes > 0 && p.id !== 'sunrise') {
          const preTs = p.timestamp - preMinutes * 60 * 1000;
          if (preTs > nowMs + 10000) {
            await self.registration.showNotification(`اقترب موعد صلاة ${p.arabicName}`, {
              body: `متبقي ${preMinutes} دقائق على أذان ${p.arabicName} (${p.timeFormatted}) بتوقيت ${cityName}.`,
              icon: iconUrl,
              badge: iconUrl,
              tag: `trig_pre_${p.id}_${todayKey}_${preMinutes}`,
              dir: 'rtl',
              lang: 'ar',
              showTrigger: new TimestampTrigger(preTs),
              data: { tab: 'prayer', action: 'open_prayer', prayerId: p.id },
            });
          }
        }

        if (p.timestamp > nowMs + 10000) {
          await self.registration.showNotification(
            p.id === 'sunrise' ? `أشرقت الشمس · ${p.timeFormatted}` : `حان الآن موعد أذان ${p.arabicName}`,
            {
              body:
                p.id === 'sunrise'
                  ? `وقت شروق الشمس بتوقيت ${cityName} (${p.timeFormatted}).`
                  : `حسب التوقيت المحلي لـ ${cityName} (${p.timeFormatted}). حي على الصلاة، حي على الفلاح.`,
              icon: iconUrl,
              badge: iconUrl,
              tag: `trig_prayer_${p.id}_${todayKey}`,
              dir: 'rtl',
              lang: 'ar',
              showTrigger: new TimestampTrigger(p.timestamp),
              data: { tab: 'prayer', action: p.id === 'sunrise' ? 'open_adhkar' : 'play_adhan', prayerId: p.id },
            }
          );
        }
      }
    }

    // 2. Schedule next 6 periodic dhikr occurrences + today's daily reminders
    if (dhikrCfg && dhikrCfg.enabled) {
      const intervalMs = Math.max(1, Number(dhikrCfg.intervalMinutes || 60)) * 60 * 1000;
      const pool = Array.isArray(dhikrCfg.pool) && dhikrCfg.pool.length > 0 ? dhikrCfg.pool : [];
      const baseMs = Math.max(nowMs, Number(dhikrCfg.lastNotificationTimestamp || nowMs));
      for (let i = 1; i <= 6; i++) {
        const targetMs = baseMs + intervalMs * i;
        const targetDate = new Date(targetMs);
        if (isInsideQuietHours(dhikrCfg, targetDate)) continue;
        const picked = pool.length > 0 ? pool[i % pool.length] : {
          id: 'salawat',
          title: 'الصَّلَاةُ عَلَى النَّبِيِّ ﷺ',
          body: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ',
        };
        await self.registration.showNotification(`صدقة جارية · ${picked.title}`, {
          body: picked.body,
          icon: iconUrl,
          badge: iconUrl,
          tag: `trig_dhikr_slot_${i}`,
          dir: 'rtl',
          lang: 'ar',
          showTrigger: new TimestampTrigger(targetMs),
          data: { tab: 'tasbeeh', action: 'open_tasbeeh' },
        });
      }
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * If a new calendar day started while the app was closed, refresh today's prayers directly in SW via AlAdhan API
 */
async function ensureFreshPrayerSchedule(prayerCfg) {
  if (!prayerCfg || typeof prayerCfg.lat !== 'number' || typeof prayerCfg.lng !== 'number') return prayerCfg;
  const todayKey = getTodayKey(new Date());
  if (prayerCfg.dateKey === todayKey && Array.isArray(prayerCfg.prayers) && prayerCfg.prayers.length > 0) {
    return prayerCfg;
  }

  try {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const method = prayerCfg.methodId ?? 5;
    const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${prayerCfg.lat}&longitude=${prayerCfg.lng}&method=${method}`;
    const res = await fetch(url);
    if (!res.ok) return prayerCfg;
    const json = await res.json();
    const t = json?.data?.timings;
    if (!t) return prayerCfg;

    const defs = [
      { id: 'fajr', arabicName: 'الفجر', raw: t.Fajr },
      { id: 'sunrise', arabicName: 'الشروق', raw: t.Sunrise },
      { id: 'dhuhr', arabicName: 'الظهر', raw: t.Dhuhr },
      { id: 'asr', arabicName: 'العصر', raw: t.Asr },
      { id: 'maghrib', arabicName: 'المغرب', raw: t.Maghrib },
      { id: 'isha', arabicName: 'العشاء', raw: t.Isha },
    ];

    const updatedPrayers = defs
      .map((item) => {
        const ts = parseAlAdhanTimeToMs(item.raw, now);
        return {
          id: item.id,
          arabicName: item.arabicName,
          timestamp: ts,
          timeFormatted: format12HourAr(ts),
        };
      })
      .filter((p) => p.timestamp > 0);

    const updatedCfg = {
      ...prayerCfg,
      dateKey: todayKey,
      prayers: updatedPrayers,
      updatedAt: Date.now(),
    };
    await idbSet('prayerSchedule', updatedCfg);
    return updatedCfg;
  } catch {
    return prayerCfg;
  }
}

async function checkAndFireDueNotifications() {
  const now = new Date();
  const nowMs = now.getTime();
  const todayKey = getTodayKey(now);
  const iconUrl = getIconUrl();

  let delivered = (await idbGet('deliveredKeys')) || {};
  const cutoff = nowMs - 36 * 60 * 60 * 1000;
  let pruned = false;
  Object.keys(delivered).forEach((k) => {
    if (delivered[k] < cutoff) {
      delete delivered[k];
      pruned = true;
    }
  });
  if (pruned) {
    await idbSet('deliveredKeys', delivered);
  }

  let firedCount = 0;

  // 1. CHECK PRAYER TIMES & PRE-PRAYER REMINDERS
  let prayerCfg = await idbGet('prayerSchedule');
  if (prayerCfg && prayerCfg.enableNotifications) {
    prayerCfg = await ensureFreshPrayerSchedule(prayerCfg);
    const prayers = Array.isArray(prayerCfg.prayers) ? prayerCfg.prayers : [];
    const alertsMap = prayerCfg.prayerAlerts || {
      fajr: true,
      sunrise: false,
      dhuhr: true,
      asr: true,
      maghrib: true,
      isha: true,
    };
    const preMinutes = Number(prayerCfg.prePrayerMinutes || 0);
    const cityName = prayerCfg.cityName || 'موقعك';

    for (const p of prayers) {
      if (!p || !p.timestamp) continue;
      if (alertsMap[p.id] === false) continue;

      // A. Pre-prayer reminder (e.g. 5 / 10 / 15 minutes before)
      if (preMinutes > 0 && p.id !== 'sunrise') {
        const preTs = p.timestamp - preMinutes * 60 * 1000;
        const preDiff = nowMs - preTs;
        const preKey = `pre_${p.id}_${todayKey}_${preMinutes}`;
        if (preDiff >= 0 && preDiff <= 6 * 60 * 1000 && nowMs < p.timestamp && !delivered[preKey]) {
          delivered[preKey] = nowMs;
          await idbSet('deliveredKeys', delivered);
          try {
            await self.registration.showNotification(`اقترب موعد صلاة ${p.arabicName}`, {
              body: `متبقي ${preMinutes} دقائق على أذان ${p.arabicName} (${p.timeFormatted}) بتوقيت ${cityName}. استعد للوضوء والصلاة.`,
              icon: iconUrl,
              badge: iconUrl,
              tag: preKey,
              dir: 'rtl',
              lang: 'ar',
              renotify: true,
              vibrate: [140, 80, 140],
              data: { tab: 'prayer', action: 'open_prayer', prayerId: p.id },
              actions: [{ action: 'open_prayer', title: 'عرض المواقيت' }],
            });
            firedCount++;
          } catch {}
        }
      }

      // B. Exact Prayer Arrival Alert (generous 12-minute background catch-up window for closed-browser wakes)
      const diff = nowMs - p.timestamp;
      const alertKey = `prayer_${p.id}_${todayKey}`;
      if (diff >= 0 && diff <= 12 * 60 * 1000 && !delivered[alertKey]) {
        delivered[alertKey] = nowMs;
        await idbSet('deliveredKeys', delivered);
        const title =
          p.id === 'sunrise'
            ? `أشرقت الشمس · ${p.timeFormatted}`
            : `حان الآن موعد أذان ${p.arabicName}`;
        const body =
          p.id === 'sunrise'
            ? `وقت شروق الشمس بتوقيت ${cityName} (${p.timeFormatted}). لا تنسَ صلاة الضحى وأذكار الصباح.`
            : `حسب التوقيت المحلي لـ ${cityName} (${p.timeFormatted}). حي على الصلاة، حي على الفلاح.`;

        try {
          await self.registration.showNotification(title, {
            body,
            icon: iconUrl,
            badge: iconUrl,
            tag: alertKey,
            dir: 'rtl',
            lang: 'ar',
            renotify: true,
            requireInteraction: p.id !== 'sunrise',
            vibrate: [240, 120, 240, 120, 320],
            data: {
              tab: 'prayer',
              action: p.id === 'sunrise' ? 'open_adhkar' : 'play_adhan',
              prayerId: p.id,
            },
            actions:
              p.id === 'sunrise'
                ? [{ action: 'open_adhkar', title: 'أذكار الصباح' }]
                : [
                    { action: 'play_adhan', title: 'سماع الأذان' },
                    { action: 'open_prayer', title: 'المواقيت' },
                  ],
          });
          firedCount++;

          const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
          clientsList.forEach((client) => {
            client.postMessage({
              type: 'SW_PRAYER_ARRIVED',
              prayerId: p.id,
              prayerName: p.arabicName,
              cityName,
            });
          });
        } catch {}
      }
    }
  }

  // 2. CHECK PERIODIC DHIKR & FIXED DAILY TIMED REMINDERS
  const dhikrCfg = await idbGet('dhikrSchedule');
  if (dhikrCfg && dhikrCfg.enabled) {
    // 2A. Fixed Daily Clock-Time Reminders (e.g. Morning Adhkar 07:00, Evening Adhkar 17:00, Sleep Adhkar 22:30, Custom)
    const dailyReminders = Array.isArray(dhikrCfg.dailyReminders) ? dhikrCfg.dailyReminders : [];
    const weekday = now.getDay(); // 5 = Friday
    for (const rem of dailyReminders) {
      if (!rem || !rem.enabled || !rem.time) continue;
      if (rem.fridayOnly && weekday !== 5) continue;

      const remTs = parseAlAdhanTimeToMs(rem.time, now);
      if (!remTs) continue;
      const diff = nowMs - remTs;
      const remKey = `daily_${rem.id}_${todayKey}`;
      if (diff >= 0 && diff <= 15 * 60 * 1000 && !delivered[remKey]) {
        delivered[remKey] = nowMs;
        await idbSet('deliveredKeys', delivered);
        try {
          await self.registration.showNotification(`صدقة جارية · ${rem.title}`, {
            body: rem.body || 'موعد التذكير اليومي المبارك',
            icon: iconUrl,
            badge: iconUrl,
            tag: remKey,
            dir: 'rtl',
            lang: 'ar',
            renotify: true,
            vibrate: [160, 80, 160],
            data: { tab: rem.tab || 'adhkar', action: rem.tab === 'quran' ? 'open_quran' : 'open_adhkar' },
            actions: [{ action: 'open_adhkar', title: 'فتح الأذكار' }],
          });
          firedCount++;
        } catch {}
      }
    }

    // 2B. Fixed-Interval Periodic Dhikr (every N minutes)
    if (!isInsideQuietHours(dhikrCfg, now)) {
      const intervalMs = Math.max(1, Number(dhikrCfg.intervalMinutes || 60)) * 60 * 1000;
      const lastTs = Number(dhikrCfg.lastNotificationTimestamp || 0);
      if (nowMs - lastTs >= intervalMs) {
        const pool = Array.isArray(dhikrCfg.pool) && dhikrCfg.pool.length > 0 ? dhikrCfg.pool : null;
        const picked = pool
          ? pool[Math.floor(Math.random() * pool.length)]
          : {
              id: 'default-salawat',
              title: 'الصَّلَاةُ عَلَى النَّبِيِّ ﷺ',
              body: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ',
              virtue: 'صدقة جارية · عائلة الشهاوي',
            };

        const updatedDhikrCfg = { ...dhikrCfg, lastNotificationTimestamp: nowMs };
        await idbSet('dhikrSchedule', updatedDhikrCfg);

        try {
          await self.registration.showNotification(`صدقة جارية · ${picked.title}`, {
            body: `${picked.body}${picked.virtue ? `\n«${picked.virtue}»` : ''}`,
            icon: iconUrl,
            badge: iconUrl,
            tag: `dhikr-${picked.id || 'periodic'}`,
            dir: 'rtl',
            lang: 'ar',
            renotify: true,
            vibrate: [120, 60, 120],
            data: { tab: 'tasbeeh', action: 'open_tasbeeh' },
            actions: [
              { action: 'open_tasbeeh', title: 'فتح السبحة' },
              { action: 'open_adhkar', title: 'الأذكار' },
            ],
          });
          firedCount++;

          const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
          clientsList.forEach((client) => {
            client.postMessage({
              type: 'SW_DHIKR_FIRED',
              timestamp: nowMs,
            });
          });
        } catch {}
      }
    }
  }

  return firedCount;
}

// Check on SW activation
self.addEventListener('activate', (event) => {
  event.waitUntil(checkAndFireDueNotifications());
});

// Receive schedule syncs and manual notification triggers from app windows
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SYNC_PRAYER_SCHEDULE') {
    event.waitUntil(
      (async () => {
        await idbSet('prayerSchedule', data.payload);
        const dhikrCfg = await idbGet('dhikrSchedule');
        await scheduleNativeTriggersIfSupported(data.payload, dhikrCfg);
        await checkAndFireDueNotifications();
      })()
    );
    return;
  }

  if (data.type === 'SYNC_DHIKR_SCHEDULE') {
    event.waitUntil(
      (async () => {
        await idbSet('dhikrSchedule', data.payload);
        const prayerCfg = await idbGet('prayerSchedule');
        await scheduleNativeTriggersIfSupported(prayerCfg, data.payload);
      })()
    );
    return;
  }

  if (data.type === 'MARK_DELIVERED') {
    event.waitUntil(
      (async () => {
        const delivered = (await idbGet('deliveredKeys')) || {};
        if (data.key) {
          delivered[data.key] = Date.now();
          await idbSet('deliveredKeys', delivered);
        }
      })()
    );
    return;
  }

  if (data.type === 'CHECK_DUE_NOW') {
    event.waitUntil(checkAndFireDueNotifications());
    return;
  }

  if (data.type === 'SHOW_IMMEDIATE_NOTIFICATION' && data.payload) {
    const p = data.payload;
    const iconUrl = getIconUrl();
    event.waitUntil(
      self.registration.showNotification(p.title || 'صدقة جارية', {
        body: p.body || '',
        icon: iconUrl,
        badge: iconUrl,
        tag: p.tag || `instant-${Date.now()}`,
        dir: 'rtl',
        lang: 'ar',
        renotify: true,
        vibrate: [160, 80, 160],
        data: p.data || { tab: 'prayer' },
        actions: p.actions || [],
      })
    );
  }
});

// Periodic Background Sync (Android Chrome / Desktop Installed PWA even when browser is closed)
self.addEventListener('periodicsync', (event) => {
  if (
    event.tag === 'sadaqah-prayer-sync' ||
    event.tag === 'sadaqah-dhikr-sync'
  ) {
    event.waitUntil(checkAndFireDueNotifications());
  }
});

// One-off Background Sync (triggers automatically on network restore / OS wake)
self.addEventListener('sync', (event) => {
  if (event.tag === 'sadaqah-schedule-check') {
    event.waitUntil(checkAndFireDueNotifications());
  }
});

// Optional Web Push Support
self.addEventListener('push', (event) => {
  const iconUrl = getIconUrl();
  let payload = {
    title: 'صدقة جارية - عائلة الشهاوي',
    body: 'اذكر الله يذكرك · تذكير إيماني مبارك',
    tab: 'adhkar',
  };
  try {
    if (event.data) {
      payload = { ...payload, ...event.data.json() };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: iconUrl,
      badge: iconUrl,
      dir: 'rtl',
      lang: 'ar',
      data: { tab: payload.tab || 'home' },
    })
  );
});

// Interactive Notification Click Handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const clickedAction = event.action || event.notification.data?.action || 'open_home';
  let targetTab = event.notification.data?.tab || 'home';
  let playAdhan = false;

  if (clickedAction === 'play_adhan') {
    targetTab = 'prayer';
    playAdhan = true;
  } else if (clickedAction === 'open_prayer') {
    targetTab = 'prayer';
  } else if (clickedAction === 'open_tasbeeh') {
    targetTab = 'tasbeeh';
  } else if (clickedAction === 'open_adhkar') {
    targetTab = 'adhkar';
  } else if (clickedAction === 'open_quran') {
    targetTab = 'quran';
  }

  const scopeUrl = self.registration.scope || '/';
  const launchUrl = `${scopeUrl}?tab=${encodeURIComponent(targetTab)}${playAdhan ? '&action=play_adhan' : ''}`;

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({
            type: 'NOTIFICATION_NAVIGATE',
            tab: targetTab,
            playAdhan,
          });
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(launchUrl);
      }
    })()
  );
});
