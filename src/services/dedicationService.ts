import { DedicationRecord } from '../types';
import { HONORED_PERSONS } from '../data/persons';
import { sanitizeBoundedText } from '../utils/security';
import { metricsService } from './metricsService';

export interface DedicationStats {
  totalPrayers: number;
  totalSurahsRecited: number;
  totalTasbeehs: number;
  totalKhatmahs: number;
}

const ZERO_STATS: DedicationStats = {
  totalPrayers: 0,
  totalSurahsRecited: 0,
  totalTasbeehs: 0,
  totalKhatmahs: 0,
};

type DedicationListener = () => void;
const dedicationListeners = new Set<DedicationListener>();

export function subscribeDedications(listener: DedicationListener): () => void {
  dedicationListeners.add(listener);
  return () => {
    dedicationListeners.delete(listener);
  };
}

function notifyDedicationListeners() {
  dedicationListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function getDedicationStats(): DedicationStats {
  if (typeof window === 'undefined') return { ...ZERO_STATS };
  try {
    const saved = localStorage.getItem('sadaqah_dedication_stats_v2');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.totalPrayers === 'number') {
        return {
          totalPrayers: Number(parsed.totalPrayers) || 0,
          totalSurahsRecited: Number(parsed.totalSurahsRecited) || 0,
          totalTasbeehs: Number(parsed.totalTasbeehs) || 0,
          totalKhatmahs: Number(parsed.totalKhatmahs) || 0,
        };
      }
    }

    localStorage.removeItem('sadaqah_dedication_stats');
  } catch {
    // Ignore storage read error
  }

  return { ...ZERO_STATS };
}

export function recordDedication(
  type: DedicationRecord['type'],
  title: string,
  targetPersonId: string | 'all',
  count: number = 1,
  donorName: string = 'فاعل خير',
  customTargetName?: string
): DedicationRecord {
  let targetPerson = 'عمامي الأربعة رحمهم الله جميعاً';
  if (customTargetName && customTargetName.trim()) {
    targetPerson = sanitizeBoundedText(customTargetName, 100);
  } else if (targetPersonId === 'all') {
    targetPerson = 'عمامي الأربعة رحمهم الله جميعاً';
  } else {
    const found = HONORED_PERSONS.find((p) => p.id === targetPersonId);
    if (found) {
      targetPerson = `عمي ${found.name}`;
    } else {
      targetPerson = 'عمامي الأربعة رحمهم الله';
    }
  }

  const safeCount = Math.max(1, Math.min(Math.floor(count) || 1, 10000));

  const record: DedicationRecord = {
    id: `ded-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    title: sanitizeBoundedText(title, 200),
    targetPersonId,
    targetPersonName: targetPerson,
    count: safeCount,
    timestamp: Date.now(),
    donorName: sanitizeBoundedText(donorName, 80) || 'فاعل خير',
  };

  try {
    const listRaw = localStorage.getItem('sadaqah_recent_dedications_v4');
    const list: DedicationRecord[] = listRaw ? JSON.parse(listRaw) : [];
    list.unshift(record);
    localStorage.setItem('sadaqah_recent_dedications_v4', JSON.stringify(list.slice(0, 50)));

    const stats = getDedicationStats();
    if (type === 'dua') stats.totalPrayers += safeCount;
    if (type === 'surah') stats.totalSurahsRecited += safeCount;
    if (type === 'tasbeeh') stats.totalTasbeehs += safeCount;
    if (type === 'khatmah') stats.totalKhatmahs += safeCount;
    localStorage.setItem('sadaqah_dedication_stats_v2', JSON.stringify(stats));
  } catch (e) {
    console.error('Error saving dedication', e);
  }

  // Persist interaction live to the hidden project metrics file (.sadaqah-metrics.json)
  if (type === 'dua') {
    metricsService.trackEvent('dua', safeCount, record.title);
  } else if (type === 'surah') {
    metricsService.trackEvent('surah', safeCount, record.title);
    metricsService.trackEvent('dedication', 1);
  } else if (type === 'tasbeeh') {
    metricsService.trackTasbeeh(safeCount, record.title);
    metricsService.trackEvent('dedication', 1);
  } else if (type === 'khatmah') {
    metricsService.trackEvent('khatmah', safeCount, record.title);
    metricsService.trackEvent('dedication', 1);
  }

  notifyDedicationListeners();
  return record;
}

export function getRecentDedications(): DedicationRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const listRaw = localStorage.getItem('sadaqah_recent_dedications_v4');
    if (listRaw) {
      const parsed: DedicationRecord[] = JSON.parse(listRaw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore parse error
  }

  return [];
}
