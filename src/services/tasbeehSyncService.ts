import { storageService } from './storageService';
import { playTasbeehBeadSound, playPeacefulChime, BeadSoundMaterial } from '../utils/soundEffects';
import { metricsService } from './metricsService';

export interface DhikrMeta {
  text: string;
  target: number;
  virtue?: string;
  reference?: string;
  isCustom?: boolean;
}

export const DEFAULT_DHIKRS: DhikrMeta[] = [
  {
    text: 'سُبْحَانَ اللَّهِ',
    target: 33,
    virtue: 'تغرس للمسبح نخلة في الجنة وتكفر الخطايا وإن كانت مثل زبد البحر',
    reference: 'صحيح مسلم والترمذي',
  },
  {
    text: 'الْحَمْدُ لِلَّهِ',
    target: 33,
    virtue: 'تملأ الميزان بالخير والبركة، وهي أحب الكلام إلى الله عز وجل',
    reference: 'صحيح مسلم',
  },
  {
    text: 'اللَّهُ أَكْبَرُ',
    target: 34,
    virtue: 'تملأ ما بين السماء والأرض عظمة وإيماناً وخيراً وبركة',
    reference: 'صحيح مسلم',
  },
  {
    text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    target: 100,
    virtue: 'أفضل ما قال النبي صلى الله عليه وسلم والنبيون من قبله، وتعدل عتق عشر رقاب',
    reference: 'متفق عليه',
  },
  {
    text: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
    target: 100,
    virtue: 'تفتح أبواب الرزق والفرج وتطهر القلوب، من لزم الاستغفار جعل الله له من كل هم فرجاً',
    reference: 'أبو داود وأحمد',
  },
  {
    text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    target: 100,
    virtue: 'من صلى عليّ صلاة صلى الله عليه بها عشراً وحطت عنه عشر خطيئات ورفعت له عشر درجات',
    reference: 'صحيح النسائي وأحمد',
  },
  {
    text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ',
    target: 100,
    virtue: 'كنز من كنوز الجنة ودواء لتسعة وتسعين داء أيسرها الهم',
    reference: 'متفق عليه',
  },
  {
    text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ سُبْحَانَ اللَّهِ الْعَظِيمِ',
    target: 100,
    virtue: 'كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن',
    reference: 'صحيح البخاري ومسلم',
  },
];

/**
 * Guided post-prayer Sunnah sequence (تسبيح دبر كل صلاة مكتوبة)
 * Indices map directly into DEFAULT_DHIKRS: 0 (33) -> 1 (33) -> 2 (34) -> 3 (1 completion)
 */
export interface SunnahSequenceStep {
  dhikrIndex: number;
  label: string;
  target: number;
}

export const POST_PRAYER_SUNNAH_SEQUENCE: SunnahSequenceStep[] = [
  { dhikrIndex: 0, label: 'سُبْحَانَ اللَّهِ', target: 33 },
  { dhikrIndex: 1, label: 'الْحَمْدُ لِلَّهِ', target: 33 },
  { dhikrIndex: 2, label: 'اللَّهُ أَكْبَرُ', target: 33 },
  { dhikrIndex: 3, label: 'تمام المائة: لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ', target: 1 },
];

export interface TasbeehSharedState {
  count: number;
  currentDhikrIndex: number;
  target: number;
  dhikrCountsMap: Record<number, number>;
  totalLifetimeCount: number;
  todayCount: number;
  dailyGoal: number;
  streakDays: number;
  completedRounds: number;
  dhikrList: DhikrMeta[];
  rotationAngle: number;
  autoAdvance: boolean;
  sunnahMode: boolean;
  sunnahStepIndex: number;
  activeMaterial: BeadSoundMaterial;
}

type TasbeehStateListener = (state: TasbeehSharedState) => void;
const listeners = new Set<TasbeehStateListener>();

function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function loadInitialState(): TasbeehSharedState {
  const dhikrList = storageService.get<DhikrMeta[]>('custom_dhikr_list', DEFAULT_DHIKRS);
  const dhikrIndex = storageService.getNumber('tasbeeh_dhikr_idx', 0);
  const validDhikrIndex = dhikrIndex >= 0 && dhikrIndex < dhikrList.length ? dhikrIndex : 0;

  const dhikrCountsMap = storageService.get<Record<number, number>>('tasbeeh_dhikr_counts_map', {});
  const savedCount =
    dhikrCountsMap[validDhikrIndex] !== undefined
      ? dhikrCountsMap[validDhikrIndex]
      : storageService.getNumber('tasbeeh_count', 0);

  const savedTarget = storageService.getNumber(
    'tasbeeh_target',
    dhikrList[validDhikrIndex]?.target ?? 33
  );

  // Lifetime Total
  let totalLifetime = 0;
  try {
    const raw = localStorage.getItem('sadaqah_tasbeeh_total');
    if (raw !== null && raw !== undefined) {
      const parsed = parseInt(raw, 10);
      if (!isNaN(parsed) && parsed !== 1580 && parsed !== 1420) {
        totalLifetime = parsed;
      } else {
        localStorage.setItem('sadaqah_tasbeeh_total', '0');
      }
    }
  } catch {
    totalLifetime = 0;
  }

  // Today count & Streak check
  const todayDate = getTodayDateString();
  const yesterdayDate = getYesterdayDateString();
  const savedDate = storageService.getString('tasbeeh_today_date', '');
  let today = 0;
  let streakDays = storageService.getNumber('tasbeeh_streak_days', 0);
  const lastActiveDate = storageService.getString('tasbeeh_last_active_date', '');

  if (savedDate !== todayDate) {
    storageService.setString('tasbeeh_today_date', todayDate);
    storageService.setNumber('tasbeeh_today', 0);
    today = 0;
    if (lastActiveDate && lastActiveDate !== todayDate && lastActiveDate !== yesterdayDate) {
      streakDays = 0;
      storageService.setNumber('tasbeeh_streak_days', 0);
    }
  } else {
    today = storageService.getNumber('tasbeeh_today', 0);
  }

  const dailyGoal = Math.max(33, storageService.getNumber('tasbeeh_daily_goal', 300));
  const completedRounds = storageService.getNumber('tasbeeh_completed_rounds', 0);
  const autoAdvance = storageService.get<boolean>('tasbeeh_auto_advance', false);
  const activeMaterial = (storageService.getString('tasbeeh_theme', 'amber') as BeadSoundMaterial) || 'amber';

  return {
    count: savedCount,
    currentDhikrIndex: validDhikrIndex,
    target: savedTarget,
    dhikrCountsMap,
    totalLifetimeCount: totalLifetime,
    todayCount: today,
    dailyGoal,
    streakDays,
    completedRounds,
    dhikrList,
    rotationAngle: (savedCount * (360 / 33)) % 360,
    autoAdvance,
    sunnahMode: false,
    sunnahStepIndex: 0,
    activeMaterial,
  };
}

let currentState: TasbeehSharedState = loadInitialState();

function persistAndBroadcast(newState: TasbeehSharedState) {
  currentState = newState;

  storageService.setNumber('tasbeeh_count', newState.count);
  storageService.setNumber('floating_sebha_count', newState.count);
  storageService.setNumber('tasbeeh_dhikr_idx', newState.currentDhikrIndex);
  storageService.setNumber('tasbeeh_target', newState.target);
  storageService.set('tasbeeh_dhikr_counts_map', newState.dhikrCountsMap);
  storageService.setNumber('tasbeeh_total', newState.totalLifetimeCount);
  try {
    localStorage.setItem('sadaqah_tasbeeh_total', String(newState.totalLifetimeCount));
  } catch {}
  storageService.setNumber('tasbeeh_today', newState.todayCount);
  storageService.setString('tasbeeh_today_date', getTodayDateString());
  storageService.setNumber('tasbeeh_daily_goal', newState.dailyGoal);
  storageService.setNumber('tasbeeh_streak_days', newState.streakDays);
  storageService.setNumber('tasbeeh_completed_rounds', newState.completedRounds);
  storageService.set('tasbeeh_auto_advance', newState.autoAdvance);
  storageService.setString('tasbeeh_theme', newState.activeMaterial);
  storageService.set('custom_dhikr_list', newState.dhikrList);

  listeners.forEach((listener) => {
    try {
      listener(currentState);
    } catch (e) {
      console.warn('[tasbeehSyncService] listener error:', e);
    }
  });
}

export const tasbeehSyncService = {
  getState(): TasbeehSharedState {
    return currentState;
  },

  subscribe(listener: TasbeehStateListener): () => void {
    listeners.add(listener);
    listener(currentState);
    return () => {
      listeners.delete(listener);
    };
  },

  /**
   * Direct Increment from any UI component (TasbeehPage, FloatingSebhaWidget, HomePage)
   */
  increment(options?: {
    sound?: boolean;
    vibrate?: boolean;
    material?: BeadSoundMaterial;
  }): {
    count: number;
    justCompletedTarget: boolean;
    sunnahCompleted: boolean;
    advancedToNext: boolean;
  } {
    const sound = options?.sound ?? true;
    const vibrate = options?.vibrate ?? true;
    const material = options?.material || currentState.activeMaterial || 'amber';

    const nextCount = currentState.count + 1;
    const nextTotal = currentState.totalLifetimeCount + 1;
    const nextToday = currentState.todayCount + 1;
    const nextAngle = currentState.rotationAngle + 360 / 33;

    // Update streak if first tasbeeh today
    const todayDate = getTodayDateString();
    const yesterdayDate = getYesterdayDateString();
    const lastActive = storageService.getString('tasbeeh_last_active_date', '');
    let nextStreak = currentState.streakDays;
    if (lastActive !== todayDate) {
      nextStreak = lastActive === yesterdayDate ? Math.max(1, currentState.streakDays + 1) : 1;
      storageService.setString('tasbeeh_last_active_date', todayDate);
    }

    const isDividerBead = nextCount % 11 === 0;
    const targetCompleted = currentState.target > 0 && nextCount % currentState.target === 0;
    const nextCompletedRounds = targetCompleted
      ? currentState.completedRounds + 1
      : currentState.completedRounds;

    if (sound) {
      if (targetCompleted) {
        playPeacefulChime();
      } else {
        playTasbeehBeadSound(material, isDividerBead);
      }
    }

    if (vibrate && typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        if (targetCompleted) {
          navigator.vibrate([35, 50, 55]);
        } else if (isDividerBead) {
          navigator.vibrate(32);
        } else {
          navigator.vibrate(18);
        }
      } catch {}
    }

    const nextMap = {
      ...currentState.dhikrCountsMap,
      [currentState.currentDhikrIndex]: nextCount,
    };

    let nextDhikrIndex = currentState.currentDhikrIndex;
    let finalCount = nextCount;
    let finalTarget = currentState.target;
    let nextSunnahMode = currentState.sunnahMode;
    let nextSunnahStep = currentState.sunnahStepIndex;
    let sunnahCompleted = false;
    let advancedToNext = false;

    // Handle Guided Post-Prayer Sunnah Mode progression
    if (currentState.sunnahMode && targetCompleted) {
      if (currentState.sunnahStepIndex < POST_PRAYER_SUNNAH_SEQUENCE.length - 1) {
        nextSunnahStep = currentState.sunnahStepIndex + 1;
        const step = POST_PRAYER_SUNNAH_SEQUENCE[nextSunnahStep];
        nextDhikrIndex = Math.min(step.dhikrIndex, currentState.dhikrList.length - 1);
        finalCount = 0;
        finalTarget = step.target;
        nextMap[nextDhikrIndex] = 0;
        advancedToNext = true;
      } else {
        nextSunnahMode = false;
        nextSunnahStep = 0;
        sunnahCompleted = true;
      }
    } else if (currentState.autoAdvance && targetCompleted && currentState.dhikrList.length > 1) {
      nextDhikrIndex = (currentState.currentDhikrIndex + 1) % currentState.dhikrList.length;
      finalCount = nextMap[nextDhikrIndex] || 0;
      finalTarget = currentState.dhikrList[nextDhikrIndex]?.target ?? 33;
      advancedToNext = true;
    }

    const activeDhikrText = currentState.dhikrList[currentState.currentDhikrIndex]?.text || 'تسبيح';

    persistAndBroadcast({
      ...currentState,
      count: finalCount,
      currentDhikrIndex: nextDhikrIndex,
      target: finalTarget,
      totalLifetimeCount: nextTotal,
      todayCount: nextToday,
      streakDays: nextStreak,
      completedRounds: nextCompletedRounds,
      dhikrCountsMap: nextMap,
      rotationAngle: nextAngle,
      sunnahMode: nextSunnahMode,
      sunnahStepIndex: nextSunnahStep,
    });

    metricsService.trackTasbeeh(1, activeDhikrText);

    return {
      count: nextCount,
      justCompletedTarget: targetCompleted,
      sunnahCompleted,
      advancedToNext,
    };
  },

  /**
   * Undo last accidental tap (-1) safely without going negative
   */
  decrement(): boolean {
    if (currentState.count <= 0) return false;
    const nextCount = Math.max(0, currentState.count - 1);
    const nextTotal = Math.max(0, currentState.totalLifetimeCount - 1);
    const nextToday = Math.max(0, currentState.todayCount - 1);
    const nextAngle = currentState.rotationAngle - 360 / 33;

    const nextMap = {
      ...currentState.dhikrCountsMap,
      [currentState.currentDhikrIndex]: nextCount,
    };

    persistAndBroadcast({
      ...currentState,
      count: nextCount,
      totalLifetimeCount: nextTotal,
      todayCount: nextToday,
      dhikrCountsMap: nextMap,
      rotationAngle: nextAngle,
    });
    return true;
  },

  /**
   * Sync bead material across main page & floating Sebha
   */
  setMaterial(material: BeadSoundMaterial): void {
    persistAndBroadcast({
      ...currentState,
      activeMaterial: material,
    });
  },

  setDailyGoal(goal: number): void {
    const clean = Math.max(33, Math.min(100000, Math.round(goal)));
    persistAndBroadcast({
      ...currentState,
      dailyGoal: clean,
    });
  },

  setAutoAdvance(enabled: boolean): void {
    persistAndBroadcast({
      ...currentState,
      autoAdvance: enabled,
    });
  },

  /**
   * Start or stop Guided Post-Prayer Sunnah Sequence (33 + 33 + 33 + 1 = 100)
   */
  startSunnahSequence(): void {
    const first = POST_PRAYER_SUNNAH_SEQUENCE[0];
    const nextMap = { ...currentState.dhikrCountsMap, [first.dhikrIndex]: 0 };
    persistAndBroadcast({
      ...currentState,
      sunnahMode: true,
      sunnahStepIndex: 0,
      currentDhikrIndex: first.dhikrIndex,
      count: 0,
      target: first.target,
      dhikrCountsMap: nextMap,
      rotationAngle: 0,
    });
  },

  stopSunnahSequence(): void {
    const itemTarget = currentState.dhikrList[currentState.currentDhikrIndex]?.target ?? 33;
    persistAndBroadcast({
      ...currentState,
      sunnahMode: false,
      sunnahStepIndex: 0,
      target: itemTarget,
    });
  },

  /**
   * Quick external increment (e.g., HomePage Quick Dhikr) so lifetime & today stats stay unified
   */
  recordQuickExternalTasbeeh(phrase: string): void {
    const todayDate = getTodayDateString();
    const yesterdayDate = getYesterdayDateString();
    const lastActive = storageService.getString('tasbeeh_last_active_date', '');
    let nextStreak = currentState.streakDays;
    if (lastActive !== todayDate) {
      nextStreak = lastActive === yesterdayDate ? Math.max(1, currentState.streakDays + 1) : 1;
      storageService.setString('tasbeeh_last_active_date', todayDate);
    }

    persistAndBroadcast({
      ...currentState,
      totalLifetimeCount: currentState.totalLifetimeCount + 1,
      todayCount: currentState.todayCount + 1,
      streakDays: nextStreak,
    });

    metricsService.trackTasbeeh(1, phrase);
  },

  setTarget(target: number): void {
    persistAndBroadcast({
      ...currentState,
      target,
      sunnahMode: false,
    });
  },

  switchDhikr(idx: number): void {
    const list = currentState.dhikrList;
    if (idx < 0 || idx >= list.length) return;

    const restoredCount = currentState.dhikrCountsMap[idx] || 0;
    const itemTarget = list[idx]?.target ?? currentState.target;

    persistAndBroadcast({
      ...currentState,
      currentDhikrIndex: idx,
      count: restoredCount,
      target: itemTarget,
      rotationAngle: (restoredCount * (360 / 33)) % 360,
      sunnahMode: false,
    });
  },

  nextDhikr(): void {
    const nextIdx = (currentState.currentDhikrIndex + 1) % currentState.dhikrList.length;
    this.switchDhikr(nextIdx);
  },

  prevDhikr(): void {
    const total = currentState.dhikrList.length;
    const prevIdx = (currentState.currentDhikrIndex - 1 + total) % total;
    this.switchDhikr(prevIdx);
  },

  resetCurrentCount(): void {
    const nextMap = {
      ...currentState.dhikrCountsMap,
      [currentState.currentDhikrIndex]: 0,
    };

    persistAndBroadcast({
      ...currentState,
      count: 0,
      dhikrCountsMap: nextMap,
      rotationAngle: 0,
    });
  },

  resetLifetimeTotal(): void {
    persistAndBroadcast({
      ...currentState,
      totalLifetimeCount: 0,
      completedRounds: 0,
    });
  },

  addCustomDhikr(newDhikr: DhikrMeta): number {
    const item: DhikrMeta = { ...newDhikr, isCustom: true };
    const updatedList = [...currentState.dhikrList, item];
    const newIdx = updatedList.length - 1;
    const nextMap = {
      ...currentState.dhikrCountsMap,
      [newIdx]: 0,
    };

    persistAndBroadcast({
      ...currentState,
      dhikrList: updatedList,
      currentDhikrIndex: newIdx,
      count: 0,
      target: item.target,
      dhikrCountsMap: nextMap,
      rotationAngle: 0,
      sunnahMode: false,
    });

    return newIdx;
  },

  removeCustomDhikr(idx: number): void {
    if (idx < DEFAULT_DHIKRS.length || idx >= currentState.dhikrList.length) return;
    const updatedList = currentState.dhikrList.filter((_, i) => i !== idx);
    const nextMap: Record<number, number> = {};
    Object.entries(currentState.dhikrCountsMap).forEach(([k, v]) => {
      const n = Number(k);
      if (n < idx) nextMap[n] = v;
      else if (n > idx) nextMap[n - 1] = v;
    });

    const nextIndex =
      currentState.currentDhikrIndex === idx
        ? 0
        : currentState.currentDhikrIndex > idx
        ? currentState.currentDhikrIndex - 1
        : currentState.currentDhikrIndex;

    const restoredCount = nextMap[nextIndex] || 0;
    persistAndBroadcast({
      ...currentState,
      dhikrList: updatedList,
      currentDhikrIndex: nextIndex,
      count: restoredCount,
      target: updatedList[nextIndex]?.target ?? 33,
      dhikrCountsMap: nextMap,
      rotationAngle: (restoredCount * (360 / 33)) % 360,
    });
  },

  resetDhikrListToDefault(): void {
    persistAndBroadcast({
      ...currentState,
      dhikrList: DEFAULT_DHIKRS,
      currentDhikrIndex: 0,
      count: 0,
      target: DEFAULT_DHIKRS[0].target,
      rotationAngle: 0,
      sunnahMode: false,
    });
  },
};
