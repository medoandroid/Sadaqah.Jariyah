export type ProjectMetricEvent =
  | 'view'
  | 'dedication'
  | 'dua'
  | 'tasbeeh'
  | 'surah'
  | 'khatmah'
  | 'haramain'
  | 'ameen';

export interface ProjectMetricActivity {
  event: string;
  label: string;
  amount: number;
  at: string;
}

export interface ProjectMetrics {
  version: number;
  views: number;
  dedications: number;
  duas: number;
  tasbeehs: number;
  surahsRead: number;
  khatmahParts: number;
  haramainVisits: number;
  ameenClicks: number;
  lastUpdated: string;
  recentActivity: ProjectMetricActivity[];
}

const LOCAL_CACHE_KEY = 'sadaqah_project_metrics_cache_v1';
const SESSION_VIEW_KEY = 'sadaqah_session_view_recorded_v1';

const EMPTY_METRICS: ProjectMetrics = {
  version: 1,
  views: 0,
  dedications: 0,
  duas: 0,
  tasbeehs: 0,
  surahsRead: 0,
  khatmahParts: 0,
  haramainVisits: 0,
  ameenClicks: 0,
  lastUpdated: new Date().toISOString(),
  recentActivity: [],
};

type MetricsListener = (metrics: ProjectMetrics) => void;
const listeners = new Set<MetricsListener>();

function getMetricsEndpoint(): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalized = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalized}api/metrics`;
}

function loadCachedMetrics(): ProjectMetrics {
  if (typeof window === 'undefined') return { ...EMPTY_METRICS };
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.views === 'number') {
        return {
          ...EMPTY_METRICS,
          ...parsed,
          recentActivity: Array.isArray(parsed.recentActivity) ? parsed.recentActivity : [],
        };
      }
    }
  } catch {
    // Ignore storage read failure
  }
  return { ...EMPTY_METRICS };
}

let currentMetrics: ProjectMetrics = loadCachedMetrics();
let initialized = false;
let pendingTasbeehCount = 0;
let tasbeehFlushTimer: ReturnType<typeof setTimeout> | null = null;

function persistCache(metrics: ProjectMetrics) {
  currentMetrics = metrics;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(metrics));
    } catch {
      // Ignore quota errors
    }
  }
  listeners.forEach((fn) => {
    try {
      fn(currentMetrics);
    } catch {
      // Ignore subscriber errors
    }
  });
}

function applyOptimisticIncrement(event: ProjectMetricEvent, amount: number, label?: string): ProjectMetrics {
  const next: ProjectMetrics = {
    ...currentMetrics,
    recentActivity: [...currentMetrics.recentActivity],
    lastUpdated: new Date().toISOString(),
  };

  if (event === 'view') next.views += amount;
  if (event === 'dedication') next.dedications += amount;
  if (event === 'dua') {
    next.duas += amount;
    next.dedications += amount;
  }
  if (event === 'tasbeeh') next.tasbeehs += amount;
  if (event === 'surah') next.surahsRead += amount;
  if (event === 'khatmah') next.khatmahParts += amount;
  if (event === 'haramain') next.haramainVisits += amount;
  if (event === 'ameen') {
    next.ameenClicks += amount;
    next.duas += amount;
    next.dedications += amount;
  }

  if (label && event !== 'view') {
    next.recentActivity.unshift({
      event,
      label: label.slice(0, 96),
      amount,
      at: next.lastUpdated,
    });
    next.recentActivity = next.recentActivity.slice(0, 15);
  }

  return next;
}

async function postMetricToHiddenFile(
  event: ProjectMetricEvent,
  amount: number,
  label?: string
): Promise<ProjectMetrics | null> {
  if (typeof window === 'undefined') return null;

  const endpoints = [getMetricsEndpoint(), '/api/metrics'];
  const uniqueEndpoints = Array.from(new Set(endpoints));

  for (const url of uniqueEndpoints) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, amount, label }),
        keepalive: true,
      });
      if (res.ok) {
        const data = (await res.json()) as ProjectMetrics;
        if (data && typeof data.views === 'number') {
          persistCache(data);
          return data;
        }
      }
    } catch {
      // Try next endpoint or remain in local fallback mode
    }
  }
  return null;
}

export const metricsService = {
  getMetrics(): ProjectMetrics {
    return currentMetrics;
  },

  subscribe(listener: MetricsListener): () => void {
    listeners.add(listener);
    listener(currentMetrics);
    if (!initialized && typeof window !== 'undefined') {
      initialized = true;
      void this.syncFromServer();
    }
    return () => {
      listeners.delete(listener);
    };
  },

  async syncFromServer(): Promise<ProjectMetrics> {
    if (typeof window === 'undefined') return currentMetrics;
    const endpoints = Array.from(new Set([getMetricsEndpoint(), '/api/metrics']));
    for (const url of endpoints) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as ProjectMetrics;
          if (data && typeof data.views === 'number') {
            // Preserve the higher values if offline increments happened locally
            const merged: ProjectMetrics = {
              ...data,
              views: Math.max(data.views, currentMetrics.views),
              dedications: Math.max(data.dedications, currentMetrics.dedications),
              duas: Math.max(data.duas, currentMetrics.duas),
              tasbeehs: Math.max(data.tasbeehs, currentMetrics.tasbeehs),
              surahsRead: Math.max(data.surahsRead, currentMetrics.surahsRead),
              khatmahParts: Math.max(data.khatmahParts, currentMetrics.khatmahParts),
              haramainVisits: Math.max(data.haramainVisits, currentMetrics.haramainVisits),
              ameenClicks: Math.max(data.ameenClicks, currentMetrics.ameenClicks),
              recentActivity:
                data.recentActivity && data.recentActivity.length > 0
                  ? data.recentActivity
                  : currentMetrics.recentActivity,
            };
            persistCache(merged);
            return merged;
          }
        }
      } catch {
        // Static / offline fallback
      }
    }
    return currentMetrics;
  },

  trackSessionView(): void {
    if (typeof window === 'undefined') return;
    try {
      if (sessionStorage.getItem(SESSION_VIEW_KEY) === '1') {
        void this.syncFromServer();
        return;
      }
      sessionStorage.setItem(SESSION_VIEW_KEY, '1');
    } catch {
      // Continue even if sessionStorage is restricted
    }
    const optimistic = applyOptimisticIncrement('view', 1);
    persistCache(optimistic);
    void postMetricToHiddenFile('view', 1);
  },

  trackEvent(event: ProjectMetricEvent, amount: number = 1, label?: string): void {
    const safeAmount = Math.min(500, Math.max(1, Math.floor(amount)));
    const optimistic = applyOptimisticIncrement(event, safeAmount, label);
    persistCache(optimistic);
    void postMetricToHiddenFile(event, safeAmount, label);
  },

  /**
   * Optimistically updates tasbeeh immediately and batches rapid taps into one disk write.
   */
  trackTasbeeh(amount: number = 1, label?: string): void {
    const safeAmount = Math.min(500, Math.max(1, Math.floor(amount)));
    const optimistic = applyOptimisticIncrement('tasbeeh', safeAmount, label);
    persistCache(optimistic);

    pendingTasbeehCount += safeAmount;
    if (tasbeehFlushTimer) {
      clearTimeout(tasbeehFlushTimer);
    }
    tasbeehFlushTimer = setTimeout(() => {
      const toFlush = pendingTasbeehCount;
      pendingTasbeehCount = 0;
      tasbeehFlushTimer = null;
      if (toFlush > 0) {
        void postMetricToHiddenFile('tasbeeh', toFlush, label || 'تسبيح وذكر');
      }
    }, 850);
  },
};
