import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  RotateCcw,
  Heart,
  Volume2,
  VolumeX,
  Vibrate,
  Plus,
  X,
  CircleDot,
  Fingerprint,
  Maximize2,
  Minimize2,
  Trash2,
  CheckCircle2,
  Bell,
  Move,
  BookOpen,
  Target,
  Undo2,
  Sparkles,
  Flame,
  Repeat,
  ArrowDown,
  Layers,
  Award,
  Sliders,
} from 'lucide-react';
import { recordDedication } from '../services/dedicationService';
import { Star8Rosette } from '../components/IslamicDecoration';
import { storageService } from '../services/storageService';
import { userProfileService, UserProfile } from '../services/userProfileService';
import { projectOwnerService } from '../services/projectOwnerService';
import { floatingSebhaService } from '../services/floatingSebhaService';
import { NotificationSettingsModal } from '../components/NotificationSettingsModal';
import { FloatingSebhaInfoModal } from '../components/FloatingSebhaInfoModal';
import { sanitizeBoundedText } from '../utils/security';
import { BeadSoundMaterial } from '../utils/soundEffects';
import {
  tasbeehSyncService,
  TasbeehSharedState,
  DEFAULT_DHIKRS,
  DhikrMeta,
  POST_PRAYER_SUNNAH_SEQUENCE,
} from '../services/tasbeehSyncService';

export type SebhaTheme = BeadSoundMaterial;
export type SebhaMode = 'beads' | 'strand' | 'ring';

interface TasbeehPageProps {
  onNavigateToAdhkar?: () => void;
}

interface MaterialPreset {
  id: SebhaTheme;
  label: string;
  origin: string;
  swatch: string;
  beadGradient: string;
  beadShadow: string;
  beadActiveGlow: string;
  dividerGradient: string;
  cordColor: string;
  tasselGradient: string;
  ringAccent: string;
  centerButtonBg: string;
  centerButtonBorder: string;
  textAccentClass: string;
}

const MATERIAL_PRESETS: Record<SebhaTheme, MaterialPreset> = {
  amber: {
    id: 'amber',
    label: 'كهرمان عسلي',
    origin: 'كهرمان طبيعي مصقول',
    swatch: 'radial-gradient(circle at 35% 30%, #fde68a 0%, #d97706 55%, #78350f 100%)',
    beadGradient: 'radial-gradient(circle at 32% 28%, #fef3c7 0%, #f59e0b 32%, #b45309 72%, #451a03 100%)',
    beadShadow: '0 6px 14px rgba(120, 53, 15, 0.42), inset 0 2px 4px rgba(255, 255, 255, 0.72), inset 0 -3px 5px rgba(69, 26, 3, 0.75)',
    beadActiveGlow: '0 0 22px rgba(245, 158, 11, 0.9), inset 0 2px 6px rgba(255, 255, 255, 0.95)',
    dividerGradient: 'linear-gradient(135deg, #fef08a 0%, #ca8a04 55%, #713f12 100%)',
    cordColor: '#b45309',
    tasselGradient: 'linear-gradient(180deg, #d97706 0%, #92400e 60%, #451a03 100%)',
    ringAccent: '#d97706',
    centerButtonBg: 'radial-gradient(circle at 32% 25%, #d97706 0%, #92400e 58%, #451a03 100%)',
    centerButtonBorder: 'rgba(253, 230, 138, 0.48)',
    textAccentClass: 'text-amber-800 dark:text-[#E6BA56]',
  },
  emerald: {
    id: 'emerald',
    label: 'زمرد رحماني',
    origin: 'حجر زمرد أخضر عميق',
    swatch: 'radial-gradient(circle at 35% 30%, #6ee7b7 0%, #059669 55%, #064e3b 100%)',
    beadGradient: 'radial-gradient(circle at 32% 28%, #a7f3d0 0%, #10b981 30%, #047857 68%, #022c22 100%)',
    beadShadow: '0 6px 14px rgba(2, 44, 34, 0.48), inset 0 2px 4px rgba(255, 255, 255, 0.65), inset 0 -3px 5px rgba(2, 44, 34, 0.85)',
    beadActiveGlow: '0 0 22px rgba(52, 211, 153, 0.9), inset 0 2px 6px rgba(255, 255, 255, 0.95)',
    dividerGradient: 'linear-gradient(135deg, #fde68a 0%, #d97706 60%, #78350f 100%)',
    cordColor: '#047857',
    tasselGradient: 'linear-gradient(180deg, #059669 0%, #065f46 60%, #022c22 100%)',
    ringAccent: '#10b981',
    centerButtonBg: 'radial-gradient(circle at 32% 25%, #059669 0%, #065f46 55%, #022c22 100%)',
    centerButtonBorder: 'rgba(110, 231, 183, 0.45)',
    textAccentClass: 'text-emerald-800 dark:text-emerald-300',
  },
  sandalwood: {
    id: 'sandalwood',
    label: 'عود وصندل',
    origin: 'خشب صندل طبيعي دافئ',
    swatch: 'radial-gradient(circle at 35% 30%, #d6b28d 0%, #7c4d2b 55%, #3b2111 100%)',
    beadGradient: 'radial-gradient(circle at 32% 28%, #e6ccb2 0%, #9c6644 35%, #5c3a21 72%, #2b180c 100%)',
    beadShadow: '0 6px 13px rgba(43, 24, 12, 0.5), inset 0 2px 3px rgba(255, 241, 224, 0.45), inset 0 -3px 5px rgba(20, 10, 4, 0.85)',
    beadActiveGlow: '0 0 18px rgba(214, 178, 141, 0.85), inset 0 2px 5px rgba(255, 245, 230, 0.8)',
    dividerGradient: 'linear-gradient(135deg, #f3d5a5 0%, #a97142 60%, #4e2d14 100%)',
    cordColor: '#7f5539',
    tasselGradient: 'linear-gradient(180deg, #7f5539 0%, #4a2c17 65%, #261409 100%)',
    ringAccent: '#9c6644',
    centerButtonBg: 'radial-gradient(circle at 32% 25%, #8c5a35 0%, #5c3a21 58%, #2b180c 100%)',
    centerButtonBorder: 'rgba(230, 204, 178, 0.42)',
    textAccentClass: 'text-amber-900 dark:text-amber-200',
  },
  royal_gold: {
    id: 'royal_gold',
    label: 'ذهب ملكي',
    origin: 'معدن ذهبي مصقول',
    swatch: 'radial-gradient(circle at 35% 30%, #fef9c3 0%, #eab308 55%, #854d0e 100%)',
    beadGradient: 'radial-gradient(circle at 30% 26%, #ffffff 0%, #fef08a 22%, #eab308 56%, #854d0e 100%)',
    beadShadow: '0 6px 15px rgba(161, 98, 7, 0.45), inset 0 2px 5px rgba(255, 255, 255, 0.88), inset 0 -3px 5px rgba(113, 63, 18, 0.8)',
    beadActiveGlow: '0 0 24px rgba(250, 204, 21, 0.95), inset 0 2px 6px #ffffff',
    dividerGradient: 'linear-gradient(135deg, #ffffff 0%, #facc15 50%, #713f12 100%)',
    cordColor: '#ca8a04',
    tasselGradient: 'linear-gradient(180deg, #eab308 0%, #a16207 60%, #422006 100%)',
    ringAccent: '#eab308',
    centerButtonBg: 'radial-gradient(circle at 32% 25%, #ca8a04 0%, #854d0e 58%, #422006 100%)',
    centerButtonBorder: 'rgba(254, 240, 138, 0.58)',
    textAccentClass: 'text-amber-700 dark:text-amber-300',
  },
  pearl: {
    id: 'pearl',
    label: 'لؤلؤ بحريني',
    origin: 'لؤلؤ طبيعي لامع',
    swatch: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #e2e8f0 55%, #94a3b8 100%)',
    beadGradient: 'radial-gradient(circle at 30% 26%, #ffffff 0%, #f8fafc 38%, #cbd5e1 76%, #64748b 100%)',
    beadShadow: '0 6px 14px rgba(71, 85, 105, 0.35), inset 0 2px 6px rgba(255, 255, 255, 0.98), inset 0 -3px 4px rgba(100, 116, 139, 0.45)',
    beadActiveGlow: '0 0 22px rgba(255, 255, 255, 0.95), 0 0 12px rgba(230, 186, 86, 0.65)',
    dividerGradient: 'linear-gradient(135deg, #fef08a 0%, #d4a541 55%, #854d0e 100%)',
    cordColor: '#94a3b8',
    tasselGradient: 'linear-gradient(180deg, #cbd5e1 0%, #64748b 65%, #334155 100%)',
    ringAccent: '#b47b15',
    centerButtonBg: 'radial-gradient(circle at 32% 25%, #475569 0%, #1e293b 58%, #0f172a 100%)',
    centerButtonBorder: 'rgba(226, 232, 240, 0.45)',
    textAccentClass: 'text-slate-700 dark:text-slate-200',
  },
  night: {
    id: 'night',
    label: 'عقيق ليلي',
    origin: 'عقيق أسود مطعّم بالذهب',
    swatch: 'radial-gradient(circle at 35% 30%, #78716c 0%, #1c1917 55%, #000000 100%)',
    beadGradient: 'radial-gradient(circle at 30% 26%, #a8a29e 0%, #292524 38%, #12100f 75%, #000000 100%)',
    beadShadow: '0 6px 14px rgba(0, 0, 0, 0.68), inset 0 2px 4px rgba(230, 186, 86, 0.45), inset 0 -3px 5px rgba(0, 0, 0, 0.95)',
    beadActiveGlow: '0 0 20px rgba(230, 186, 86, 0.85), inset 0 2px 5px rgba(253, 224, 71, 0.85)',
    dividerGradient: 'linear-gradient(135deg, #fde68a 0%, #d97706 60%, #78350f 100%)',
    cordColor: '#d97706',
    tasselGradient: 'linear-gradient(180deg, #b45309 0%, #292524 55%, #0c0a09 100%)',
    ringAccent: '#e6ba56',
    centerButtonBg: 'radial-gradient(circle at 32% 25%, #292524 0%, #141210 60%, #050404 100%)',
    centerButtonBorder: 'rgba(230, 186, 86, 0.48)',
    textAccentClass: 'text-stone-800 dark:text-[#E6BA56]',
  },
};

export const TasbeehPage: React.FC<TasbeehPageProps> = ({ onNavigateToAdhkar }) => {
  const [syncState, setSyncState] = useState<TasbeehSharedState>(() => tasbeehSyncService.getState());

  const {
    count,
    currentDhikrIndex,
    target,
    dhikrCountsMap,
    totalLifetimeCount,
    todayCount,
    dailyGoal,
    streakDays,
    completedRounds,
    dhikrList,
    rotationAngle,
    autoAdvance,
    sunnahMode,
    sunnahStepIndex,
    activeMaterial,
  } = syncState;

  const sebhaTheme: SebhaTheme = activeMaterial || 'amber';

  const [sebhaMode, setSebhaMode] = useState<SebhaMode>(() => {
    const saved = storageService.getString('tasbeeh_mode', 'beads');
    return saved === 'beads' || saved === 'strand' || saved === 'ring' ? saved : 'beads';
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    storageService.get<boolean>('tasbeeh_sound', true)
  );
  const [vibrateEnabled, setVibrateEnabled] = useState<boolean>(() =>
    storageService.get<boolean>('tasbeeh_vibrate', true)
  );
  const [calmFocusMode, setCalmFocusMode] = useState<boolean>(false);
  const [isFloatingActive, setIsFloatingActive] = useState<boolean>(() => floatingSebhaService.isOpen());

  // Interactive visual micro-states
  const [isPressing, setIsPressing] = useState<boolean>(false);
  const [rippleKey, setRippleKey] = useState<number>(0);
  const [tasselKey, setTasselKey] = useState<number>(0);
  const [dropBeadKey, setDropBeadKey] = useState<number>(0);
  const [justCompletedTarget, setJustCompletedTarget] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Swipe / pull gesture tracking for authentic Misbaha drag feel
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeIncrementRef = useRef<boolean>(false);
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);

  // Modals
  const [showNotificationModal, setShowNotificationModal] = useState<boolean>(false);
  const [showFloatingInfoModal, setShowFloatingInfoModal] = useState<boolean>(false);
  const [showCustomTargetModal, setShowCustomTargetModal] = useState<boolean>(false);
  const [customTargetInput, setCustomTargetInput] = useState<string>('33');
  const [showDailyGoalModal, setShowDailyGoalModal] = useState<boolean>(false);
  const [dailyGoalInput, setDailyGoalInput] = useState<string>(String(dailyGoal));
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [customText, setCustomText] = useState<string>('');
  const [customTarget, setCustomTarget] = useState<number>(33);
  const [customVirtue, setCustomVirtue] = useState<string>('');
  const [profile, setProfile] = useState<UserProfile>(userProfileService.getProfile());
  const [showDedicateChoice, setShowDedicateChoice] = useState<boolean>(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2600);
  }, []);

  useEffect(() => {
    const unsubSync = tasbeehSyncService.subscribe(setSyncState);
    const unsubProfile = userProfileService.subscribe(setProfile);
    const unsubFloat = floatingSebhaService.subscribe(setIsFloatingActive);
    return () => {
      unsubSync();
      unsubProfile();
      unsubFloat();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    storageService.setString('tasbeeh_mode', sebhaMode);
    storageService.set('tasbeeh_sound', soundEnabled);
    storageService.set('tasbeeh_vibrate', vibrateEnabled);
  }, [sebhaMode, soundEnabled, vibrateEnabled]);

  const handleIncrement = useCallback(() => {
    setIsPressing(true);
    setTimeout(() => setIsPressing(false), 95);
    setRippleKey((k) => k + 1);
    setTasselKey((k) => k + 1);
    setDropBeadKey((k) => k + 1);

    const result = tasbeehSyncService.increment({
      sound: soundEnabled,
      vibrate: vibrateEnabled,
      material: sebhaTheme,
    });

    if (result.sunnahCompleted) {
      setJustCompletedTarget(true);
      setTimeout(() => setJustCompletedTarget(false), 3200);
      showToast('تقبّل الله منك! أتممت تسبيح دبر الصلاة كاملاً (١٠٠ تسبيحة)');
    } else if (result.justCompletedTarget) {
      setJustCompletedTarget(true);
      setTimeout(() => setJustCompletedTarget(false), 2400);
      if (result.advancedToNext) {
        showToast('اكتمل الهدف بحمد الله، وتم الانتقال تلقائياً للذكر التالي');
      } else {
        showToast(`ما شاء الله! اكتمل الهدف (${target} تسبيحة) بحمد الله`);
      }
    }
  }, [soundEnabled, vibrateEnabled, sebhaTheme, target, showToast]);

  const handleUndo = useCallback(() => {
    const undone = tasbeehSyncService.decrement();
    if (undone) {
      showToast('تم التراجع عن آخر تسبيحة (-1)');
    }
  }, [showToast]);

  // Keyboard support: Space / Enter / ArrowDown to count, Backspace to undo, Escape to exit Focus Mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (showAddModal || showCustomTargetModal || showDailyGoalModal || showResetConfirm || showDedicateChoice) return;

      if (e.key === 'Escape' && calmFocusMode) {
        e.preventDefault();
        setCalmFocusMode(false);
        return;
      }
      if (e.code === 'Space' || e.key === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleIncrement();
      } else if (e.key === 'Backspace' && count > 0) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    handleIncrement,
    handleUndo,
    calmFocusMode,
    count,
    showAddModal,
    showCustomTargetModal,
    showDailyGoalModal,
    showResetConfirm,
    showDedicateChoice,
  ]);

  // Tactile swipe / pull gesture handlers for Misbaha stage
  const handleStagePointerDown = (e: React.PointerEvent) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
    didSwipeIncrementRef.current = false;
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (!swipeStartRef.current) return;
    const dy = e.clientY - swipeStartRef.current.y;
    const dx = e.clientX - swipeStartRef.current.x;

    if (sebhaMode === 'strand') {
      setDragOffsetY(Math.max(-10, Math.min(46, dy)));
    }

    // Trigger natural bead pull when user drags down or sideways >= 28px
    if (!didSwipeIncrementRef.current && (dy >= 28 || Math.abs(dx) >= 34)) {
      didSwipeIncrementRef.current = true;
      handleIncrement();
      setDragOffsetY(0);
    }
  };

  const handleStagePointerUp = () => {
    swipeStartRef.current = null;
    setDragOffsetY(0);
  };

  const handleStageTap = () => {
    if (didSwipeIncrementRef.current) {
      didSwipeIncrementRef.current = false;
      return;
    }
    handleIncrement();
  };

  const handleResetCurrentRound = () => {
    tasbeehSyncService.resetCurrentCount();
    showToast('تمت إعادة ضبط عداد الجلسة الحالية');
  };

  const handleResetTotalLifetime = () => {
    tasbeehSyncService.resetLifetimeTotal();
    setShowResetConfirm(false);
    showToast('تم تصفير المجموع الإجمالي بنجاح');
  };

  const handleSwitchDhikr = (idx: number) => {
    tasbeehSyncService.switchDhikr(idx);
  };

  const handleDedicateCount = (targetChoice?: 'all' | 'closest' | 'owner') => {
    if (count <= 0) {
      showToast('قم بالتسبيح أولاً لإهداء ثوابه');
      return;
    }

    if (!targetChoice && profile.closestRelative) {
      setShowDedicateChoice(true);
      return;
    }

    const currentDhikr = dhikrList[currentDhikrIndex] || DEFAULT_DHIKRS[0];
    const isClosest = targetChoice === 'closest';
    const isOwner = targetChoice === 'owner';
    const targetPersonId = isClosest ? 'custom_closest' : isOwner ? 'project_owner' : 'all';

    const recipientName = isClosest
      ? `${profile.closestRelative} (${userProfileService.getHonorific(profile)})`
      : isOwner
      ? projectOwnerService.getOwnerProfile().name
      : undefined;

    const donor = profile.userName || 'مسبح كريم';

    recordDedication(
      'tasbeeh',
      `${count} تسبيحة (${currentDhikr.text})`,
      targetPersonId,
      count,
      donor,
      recipientName
    );

    setShowDedicateChoice(false);
    if (isOwner) {
      showToast(`تم إهداء ثواب ${count} تسبيحة لصاحب المنصة، تقبل الله منك`);
    } else if (isClosest) {
      showToast(`تم إهداء ثواب ${count} تسبيحة إلى ${profile.closestRelative}، تقبل الله منك`);
    } else {
      showToast(`تم إهداء ثواب ${count} تسبيحة لأرواح عائلة الشهاوي، تقبل الله منك`);
    }
    tasbeehSyncService.resetCurrentCount();
  };

  const handleAddCustomDhikr = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = sanitizeBoundedText(customText, 150);
    if (!cleanText) return;

    const newDhikr: DhikrMeta = {
      text: cleanText,
      target: customTarget > 0 ? customTarget : 33,
      virtue: sanitizeBoundedText(customVirtue, 300) || 'ذكر مبارك صدقة جارية',
      reference: 'ذكر مضاف',
      isCustom: true,
    };

    tasbeehSyncService.addCustomDhikr(newDhikr);
    setShowAddModal(false);
    setCustomText('');
    setCustomVirtue('');
    showToast('تمت إضافة الذكر الجديد بنجاح');
  };

  const handleSetCustomTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customTargetInput, 10);
    if (!isNaN(parsed) && parsed > 0) {
      tasbeehSyncService.setTarget(parsed);
      setShowCustomTargetModal(false);
      showToast(`تم تحديد الهدف المخصص: ${parsed} تسبيحة`);
    }
  };

  const handleSetDailyGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(dailyGoalInput, 10);
    if (!isNaN(parsed) && parsed >= 33) {
      tasbeehSyncService.setDailyGoal(parsed);
      setShowDailyGoalModal(false);
      showToast(`تم تحديث الورد اليومي للتسبيح إلى ${parsed} تسبيحة`);
    }
  };

  const currentDhikr = dhikrList[currentDhikrIndex] || DEFAULT_DHIKRS[0];
  const material = MATERIAL_PRESETS[sebhaTheme] || MATERIAL_PRESETS.amber;

  const progressInRound = target > 0 ? (count === 0 ? 0 : count % target === 0 ? target : count % target) : count;
  const progressPercent = target > 0 ? Math.min(100, (progressInRound / target) * 100) : 100;
  const currentRoundNumber = target > 0 ? Math.floor(count / target) + 1 : 1;
  const currentBeadIn33 = count % 33;
  const dailyGoalPercent = Math.min(100, Math.round((todayCount / Math.max(1, dailyGoal)) * 100));

  // Reusable Misbaha Interactive Stage (rendered inside main layout OR Calm Focus Overlay)
  const renderMisbahaStage = (isFullFocus = false) => {
    const ringRadius = isFullFocus ? 142 : 124;

    return (
      <div
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onClick={handleStageTap}
        style={{ touchAction: 'none' }}
        className={`relative flex flex-col items-center justify-center select-none cursor-pointer ${
          isFullFocus ? 'py-6 sm:py-10 min-h-[380px]' : 'py-6 sm:py-8 min-h-[340px] sm:min-h-[370px]'
        }`}
      >
        {/* Target Completion Celebration Banner */}
        {justCompletedTarget && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-emerald-700 text-white text-xs font-bold shadow-xl flex items-center gap-1.5 animate-fade-scale whitespace-nowrap">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>ما شاء الله! اكتمل الهدف المبارك</span>
          </div>
        )}

        {/* MODE 1: REALISTIC 3D 33-BEAD MISBAHA LOOP WITH BRAIDED CORD, FASIL DIVIDERS & SWAYING TASSEL */}
        {sebhaMode === 'beads' && (
          <div
            className={`relative mx-auto flex items-center justify-center ${
              isFullFocus ? 'w-80 h-80 sm:w-96 sm:h-96' : 'w-72 h-72 sm:w-80 sm:h-80'
            }`}
          >
            {/* Subtle concentric tactile ripple on every bead pull */}
            {rippleKey > 0 && (
              <div
                key={`ripple-${rippleKey}`}
                className="absolute w-48 h-48 sm:w-52 sm:h-52 rounded-full pointer-events-none misbaha-ripple"
                style={{ border: `2px solid ${material.ringAccent}` }}
              />
            )}

            {/* Braided Silk Cord underneath the 33 beads */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 320 320"
              aria-hidden="true"
            >
              <circle
                cx="160"
                cy="160"
                r={isFullFocus ? 132 : 124}
                fill="none"
                stroke={material.cordColor}
                strokeWidth="3"
                strokeDasharray="4 3"
                strokeOpacity="0.45"
              />
              <circle
                cx="160"
                cy="160"
                r={isFullFocus ? 132 : 124}
                fill="none"
                stroke={material.ringAccent}
                strokeWidth="1.2"
                strokeOpacity="0.25"
              />
            </svg>

            {/* The 3D Rotating 33-Bead Loop */}
            <div
              style={{
                transform: `rotateZ(${rotationAngle}deg)`,
                transition: 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
                transformOrigin: 'center center',
              }}
              className="absolute inset-0 pointer-events-none"
            >
              {Array.from({ length: 33 }).map((_, i) => {
                const angle = (i / 33) * 2 * Math.PI - Math.PI / 2;
                const x = Math.cos(angle) * ringRadius;
                const y = Math.sin(angle) * ringRadius;
                const isFocalBead = i === currentBeadIn33;
                // Authentic 33-bead Misbaha brass/gold Fasil divider markers at beads 11 and 22
                const isFasilDivider = i === 11 || i === 22;

                return (
                  <div
                    key={i}
                    style={{
                      transform: `translate(${x}px, ${y}px) translate(-50%, -50%)`,
                      left: '50%',
                      top: '50%',
                      background: isFasilDivider ? material.dividerGradient : material.beadGradient,
                      boxShadow: isFocalBead ? material.beadActiveGlow : material.beadShadow,
                    }}
                    className={`absolute rounded-full transition-transform duration-150 ${
                      isFasilDivider
                        ? 'w-3.5 h-3.5 sm:w-4 sm:h-4 ring-1 ring-amber-200/80 z-10'
                        : isFocalBead
                        ? 'w-5 h-5 sm:w-5.5 sm:h-5.5 scale-125 ring-2 ring-amber-200/90 z-10'
                        : 'w-4.5 h-4.5 sm:w-5 sm:h-5'
                    }`}
                  >
                    {/* Specular pinpoint light catch on each bead */}
                    <span className="absolute top-[18%] left-[24%] w-[26%] h-[22%] rounded-full bg-white/70 blur-[0.4px]" />
                  </div>
                );
              })}

              {/* Sculpted Imam / Shahida Minaret Bead + Braided Silk Tassel at bottom of ring */}
              <div
                style={{
                  transform: `translate(0px, ${ringRadius + 4}px) translate(-50%, -35%)`,
                  left: '50%',
                  top: '50%',
                }}
                className="absolute z-10 flex flex-col items-center"
              >
                <div
                  style={{ background: material.dividerGradient }}
                  className="w-5 h-7 rounded-t-full rounded-b-md border border-amber-200/70 shadow-md flex items-center justify-center"
                >
                  <Star8Rosette className="w-3 h-3 text-white/90" />
                </div>
                <div
                  key={`tassel-${tasselKey}`}
                  style={{ background: material.tasselGradient }}
                  className="w-2.5 h-8 rounded-b-full shadow-md opacity-95 misbaha-tassel-sway relative overflow-hidden"
                >
                  <div className="absolute inset-x-0 top-1 h-0.5 bg-amber-300/70" />
                </div>
              </div>
            </div>

            {/* Central Tactile Jewel Counter Button */}
            <button
              type="button"
              aria-label="تسبيحة جديدة"
              onClick={(e) => {
                e.stopPropagation();
                handleStageTap();
              }}
              style={{
                background: material.centerButtonBg,
                border: `2px solid ${material.centerButtonBorder}`,
                boxShadow: isPressing
                  ? 'inset 0 8px 18px rgba(0,0,0,0.65), 0 4px 12px rgba(0,0,0,0.25)'
                  : '0 16px 36px -8px rgba(0,0,0,0.42), inset 0 2px 8px rgba(255,255,255,0.34), inset 0 -6px 14px rgba(0,0,0,0.45)',
              }}
              className={`relative z-20 ${
                isFullFocus ? 'w-48 h-48 sm:w-56 sm:h-56' : 'w-42 h-42 sm:w-48 sm:h-48'
              } rounded-full flex flex-col items-center justify-center text-white transition-transform duration-100 cursor-pointer ${
                isPressing ? 'scale-[0.94]' : 'scale-100 hover:scale-[1.02]'
              }`}
            >
              {/* Soft inner specular crescent */}
              <div className="absolute inset-2 rounded-full border border-white/15 pointer-events-none" />

              <span className="text-[11px] font-medium text-amber-100/85 mb-0.5">
                {target > 0 ? `الجولة ${currentRoundNumber}` : 'تسبيح حر'}
              </span>
              <span className="font-mono text-5xl sm:text-6xl font-bold tracking-tight text-white tabular-nums drop-shadow-md leading-none">
                {count}
              </span>
              <span className="text-xs font-semibold text-amber-200/95 mt-1.5 tabular-nums">
                {target > 0 ? `${progressInRound} / ${target}` : 'اضغط أو اسحب'}
              </span>
              <Fingerprint className="w-4 h-4 text-white/45 mt-1.5" />
            </button>
          </div>
        )}

        {/* MODE 2: REALISTIC SLIDE-BEAD VERTICAL HAND STRAND (سحب الخرز الانزلاقي) */}
        {sebhaMode === 'strand' && (
          <div className="relative w-full max-w-xs mx-auto flex flex-col items-center justify-between py-2 select-none">
            {/* Braided Vertical Silk Thread */}
            <div
              className="absolute top-3 bottom-3 left-1/2 -translate-x-1/2 w-1 rounded-full pointer-events-none"
              style={{
                background: `repeating-linear-gradient(180deg, ${material.cordColor} 0px, ${material.cordColor} 4px, rgba(255,255,255,0.28) 4px, rgba(255,255,255,0.28) 6px)`,
                opacity: 0.72,
              }}
            />

            {/* Upper waiting beads stack (3 waiting beads) */}
            <div className="relative z-10 flex flex-col items-center gap-1.5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={`top-${idx}`}
                  style={{
                    background: material.beadGradient,
                    boxShadow: material.beadShadow,
                    transform: idx === 2 ? `translateY(${dragOffsetY * 0.4}px)` : undefined,
                  }}
                  className={`rounded-full relative transition-transform duration-150 ${
                    idx === 2 ? 'w-11 h-11' : idx === 1 ? 'w-9.5 h-9.5 opacity-90' : 'w-8 h-8 opacity-75'
                  }`}
                >
                  <span className="absolute top-[20%] left-[24%] w-[28%] h-[22%] rounded-full bg-white/75 blur-[0.5px]" />
                </div>
              ))}
            </div>

            {/* Active Pull Zone + Live Readout */}
            <div className="relative z-20 my-5 flex flex-col items-center gap-2">
              <div
                style={{
                  transform: `translateY(${dragOffsetY}px)`,
                  background: material.beadGradient,
                  boxShadow: material.beadActiveGlow,
                }}
                className={`w-14 h-14 rounded-full relative flex items-center justify-center ring-2 ring-amber-300/80 transition-transform duration-100 ${
                  isPressing ? 'scale-92' : 'scale-100'
                }`}
              >
                <span className="absolute top-[18%] left-[24%] w-[28%] h-[22%] rounded-full bg-white/80 blur-[0.5px]" />
                <ArrowDown className="w-5 h-5 text-white/90 drop-shadow-xs" />
              </div>

              <div className="px-4 py-1.5 rounded-2xl liquid-glass-panel text-center">
                <div className="font-mono text-3xl font-bold text-stone-900 dark:text-stone-100 tabular-nums leading-tight">
                  {count}
                </div>
                <div className="text-[11px] text-stone-600 dark:text-stone-300 font-medium tabular-nums">
                  {target > 0 ? `${progressInRound} من ${target} · اسحب للأسفل أو انقر` : 'اسحب الخرزة للأسفل أو انقر'}
                </div>
              </div>
            </div>

            {/* Lower settled beads stack (with animated drop on each pull) */}
            <div className="relative z-10 flex flex-col items-center gap-1.5">
              <div
                key={`drop-${dropBeadKey}`}
                style={{
                  background: count > 0 && count % 11 === 0 ? material.dividerGradient : material.beadGradient,
                  boxShadow: material.beadShadow,
                }}
                className="w-11 h-11 rounded-full relative misbaha-bead-drop"
              >
                <span className="absolute top-[20%] left-[24%] w-[28%] h-[22%] rounded-full bg-white/75 blur-[0.5px]" />
              </div>
              <div
                style={{
                  background: material.beadGradient,
                  boxShadow: material.beadShadow,
                }}
                className="w-9.5 h-9.5 rounded-full relative opacity-90"
              >
                <span className="absolute top-[20%] left-[24%] w-[28%] h-[22%] rounded-full bg-white/70 blur-[0.5px]" />
              </div>
            </div>
          </div>
        )}

        {/* MODE 3: PRECISION DIGITAL RING COUNTER */}
        {sebhaMode === 'ring' && (
          <div
            className={`relative mx-auto flex items-center justify-center ${
              isFullFocus ? 'w-76 h-76 sm:w-88 sm:h-88' : 'w-68 h-68 sm:w-76 sm:h-76'
            }`}
          >
            {rippleKey > 0 && (
              <div
                key={`ring-ripple-${rippleKey}`}
                className="absolute w-52 h-52 rounded-full pointer-events-none misbaha-ripple"
                style={{ border: `2px solid ${material.ringAccent}` }}
              />
            )}

            <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 120 120">
              {/* Background track */}
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="currentColor"
                strokeWidth="4.5"
                className="text-stone-300/60 dark:text-white/10"
              />
              {/* 33 subtle tick marks around outer dial */}
              <circle
                cx="60"
                cy="60"
                r="56.5"
                fill="none"
                stroke={material.ringAccent}
                strokeWidth="1.2"
                strokeDasharray="1.2 9.56"
                strokeOpacity="0.4"
              />
              {/* Active progress arc */}
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke={material.ringAccent}
                strokeWidth="5.5"
                strokeDasharray={2 * Math.PI * 52}
                strokeDashoffset={2 * Math.PI * 52 * (1 - progressPercent / 100)}
                strokeLinecap="round"
                className="transition-all duration-200"
              />
            </svg>

            <button
              type="button"
              aria-label="تسبيحة جديدة"
              onClick={(e) => {
                e.stopPropagation();
                handleStageTap();
              }}
              style={{
                background: material.centerButtonBg,
                border: `2px solid ${material.centerButtonBorder}`,
              }}
              className={`relative z-10 w-48 h-48 sm:w-54 sm:h-54 rounded-full flex flex-col items-center justify-center text-white shadow-2xl transition-transform duration-100 cursor-pointer ${
                isPressing ? 'scale-[0.94]' : 'scale-100 hover:scale-[1.02]'
              }`}
            >
              <span className="text-[11px] text-amber-100/80 font-medium mb-1">
                {target > 0 ? `الجولة ${currentRoundNumber} · ${Math.round(progressPercent)}%` : 'تسبيح حر'}
              </span>
              <span className="font-mono text-5xl sm:text-6xl font-bold tracking-tight tabular-nums leading-none">
                {count}
              </span>
              <span className="text-xs text-amber-200 font-semibold mt-1.5 tabular-nums">
                {target > 0 ? `${progressInRound} من ${target}` : 'اضغط أو المسافة'}
              </span>
            </button>
          </div>
        )}

        {/* Gesture & Keyboard Hint */}
        <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-3 text-center">
          {sebhaMode === 'strand'
            ? 'اسحب الخرزة للأسفل أو انقر في أي مكان · Space للتسبيح · Backspace للتراجع'
            : 'انقر أو اسحب لتحريك الخرز · Space للتسبيح · Backspace للتراجع'}
        </p>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-right select-none">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl liquid-glass-hud text-amber-200 text-xs font-semibold shadow-2xl animate-fade-scale whitespace-nowrap max-w-[92vw] truncate">
          {toastMsg}
        </div>
      )}

      {/* CALM FOCUS SANCTUARY OVERLAY (وضع الخشوع والتركيز الكامل) */}
      {calmFocusMode && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-between p-4 sm:p-8 bg-[#04120d]/95 backdrop-blur-2xl text-stone-100 animate-fade-scale"
          dir="rtl"
        >
          {/* Compact Top Exit Strip */}
          <div className="flex items-center justify-between gap-3 max-w-3xl w-full mx-auto">
            <div className="flex items-center gap-3 text-xs text-stone-300">
              <span className="font-semibold text-[#E6BA56]">{material.label}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">اليوم: {todayCount}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={count <= 0}
                className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-35 text-xs font-semibold text-stone-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                title="تراجع عن آخر تسبيحة"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>تراجع</span>
              </button>
              <button
                type="button"
                onClick={() => setCalmFocusMode(false)}
                className="min-h-[40px] px-3.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>إنهاء الخشوع</span>
              </button>
            </div>
          </div>

          {/* Center Dhikr & Stage */}
          <div className="flex-1 flex flex-col items-center justify-center max-w-2xl w-full mx-auto text-center space-y-4">
            <div className="space-y-1.5 px-4">
              {sunnahMode && (
                <div className="text-xs font-bold text-emerald-300">
                  تسبيح دبر الصلاة · الخطوة {sunnahStepIndex + 1} من {POST_PRAYER_SUNNAH_SEQUENCE.length}
                </div>
              )}
              <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-white leading-snug">
                «{currentDhikr.text}»
              </h2>
              {currentDhikr.virtue && (
                <p className="font-amiri text-sm text-stone-300/85 max-w-lg mx-auto">
                  {currentDhikr.virtue}
                </p>
              )}
            </div>

            <div className="w-full">{renderMisbahaStage(true)}</div>
          </div>

          {/* Subtle Bottom Switcher */}
          <div className="flex items-center justify-center gap-2 max-w-md w-full mx-auto">
            <button
              type="button"
              onClick={() => tasbeehSyncService.prevDhikr()}
              className="min-h-[40px] px-4 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-stone-200 cursor-pointer"
            >
              الذكر السابق
            </button>
            <button
              type="button"
              onClick={() => handleDedicateCount()}
              disabled={count <= 0}
              className="min-h-[40px] px-5 rounded-xl dmda-gold-gradient disabled:opacity-40 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
            >
              <Heart className="w-3.5 h-3.5 fill-current" />
              <span>إهداء الثواب</span>
            </button>
            <button
              type="button"
              onClick={() => tasbeehSyncService.nextDhikr()}
              className="min-h-[40px] px-4 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-stone-200 cursor-pointer"
            >
              الذكر التالي
            </button>
          </div>
        </div>
      )}

      {/* TOP HEADER & QUICK TOOLS */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-[#E6BA56]">
            <span>السبحة التفاعلية الواقعية</span>
            <span aria-hidden="true">·</span>
            <span>{material.origin}</span>
          </div>
          <h1 className="font-amiri text-3xl sm:text-4xl font-bold text-stone-900 dark:text-stone-100">
            السبحة والأذكار المباركة
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 max-w-xl leading-relaxed">
            سبّح بقلبٍ حاضر عبر خرزات واقعية أو وضع السحب الانزلاقي، واهدِ ثواب تسبيحك صدقةً جارية لأرواح عائلة الشهاوي.
          </p>
        </div>

        {/* Utility Action Buttons (All Wired) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const isOpen = floatingSebhaService.toggle();
              setIsFloatingActive(isOpen);
              showToast(isOpen ? 'تم تفعيل السبحة العائمة فوق جميع الصفحات' : 'تم إغلاق السبحة العائمة');
            }}
            className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0 dmda-tactile-btn ${
              isFloatingActive
                ? 'dmda-gold-gradient text-white shadow-md'
                : 'liquid-glass-panel text-stone-800 dark:text-stone-200 hover:brightness-105'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            <span>{isFloatingActive ? 'السبحة العائمة نشطة' : 'السبحة العائمة'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCalmFocusMode(true)}
            className="min-h-[42px] px-3.5 py-2 rounded-2xl liquid-glass-panel text-stone-800 dark:text-stone-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:brightness-105 whitespace-nowrap shrink-0 dmda-tactile-btn"
          >
            <Maximize2 className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56]" />
            <span>وضع الخشوع</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNotificationModal(true)}
            className="min-h-[42px] px-3.5 py-2 rounded-2xl liquid-glass-panel text-stone-800 dark:text-stone-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all hover:brightness-105 whitespace-nowrap shrink-0"
          >
            <Bell className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56]" />
            <span>التنبيهات</span>
          </button>

          {onNavigateToAdhkar && (
            <button
              type="button"
              onClick={onNavigateToAdhkar}
              className="min-h-[42px] px-3.5 py-2 rounded-2xl liquid-glass-panel text-stone-800 dark:text-stone-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all hover:brightness-105 whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>حصن المسلم</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-COLUMN FULL-WIDTH KPI METRICS STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-[22px] dmda-glass-card flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400">الجلسة الحالية</div>
            <div className="font-mono text-2xl font-bold text-amber-800 dark:text-[#E6BA56] tabular-nums mt-0.5">
              {count}
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
              {target > 0 ? `الهدف ${target} · جولة ${currentRoundNumber}` : 'عداد مفتوح'}
            </div>
          </div>
          <CircleDot className="w-5 h-5 text-amber-700/70 dark:text-[#E6BA56]/70 shrink-0" />
        </div>

        <button
          type="button"
          onClick={() => {
            setDailyGoalInput(String(dailyGoal));
            setShowDailyGoalModal(true);
          }}
          className="p-4 rounded-[22px] dmda-glass-card text-right flex flex-col justify-between cursor-pointer group"
          title="اضغط لتعديل هدفك اليومي"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              تسبيحات اليوم
            </span>
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {dailyGoalPercent}%
            </span>
          </div>
          <div className="font-mono text-2xl font-bold text-stone-900 dark:text-stone-100 tabular-nums mt-0.5">
            {todayCount} <span className="text-xs font-normal text-stone-500">/ {dailyGoal}</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-stone-200/80 dark:bg-white/10 overflow-hidden mt-2">
            <div
              className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-amber-500 transition-all duration-300"
              style={{ width: `${dailyGoalPercent}%` }}
            />
          </div>
        </button>

        <div className="p-4 rounded-[22px] dmda-glass-card flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              الجولات والاستمرار
            </div>
            <div className="font-mono text-2xl font-bold text-emerald-800 dark:text-emerald-400 tabular-nums mt-0.5">
              {completedRounds}
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
              {streakDays > 0 ? `استمرار ${streakDays} يوم` : 'ابدأ سلسلة يومية'}
            </div>
          </div>
          <Flame className="w-5 h-5 text-amber-600/80 dark:text-amber-400/80 shrink-0" />
        </div>

        <div className="p-4 rounded-[22px] dmda-glass-card flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
              <span>المجموع الإجمالي</span>
            </div>
            <div className="font-mono text-2xl font-bold text-stone-900 dark:text-stone-100 tabular-nums mt-0.5">
              {totalLifetimeCount}
            </div>
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="text-[11px] text-stone-500 hover:text-red-600 dark:text-stone-400 dark:hover:text-red-400 transition-colors cursor-pointer"
            >
              تصفير الإجمالي
            </button>
          </div>
          <Award className="w-5 h-5 text-amber-700/70 dark:text-[#E6BA56]/70 shrink-0" />
        </div>
      </div>

      {/* MAIN 2-COLUMN DESKTOP MISBAHA ATELIER (Stacked Ergonomically on Mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* PRIMARY COLUMN (7 cols): THE INTERACTIVE MISBAHA SANCTUARY STAGE */}
        <div className="lg:col-span-7 space-y-4">
          {/* Mode Switcher + Material Picker + Sound/Haptic Bar */}
          <div className="p-3 sm:p-4 rounded-[24px] liquid-glass-panel flex flex-wrap items-center justify-between gap-3">
            {/* 3 Interactive Modes */}
            <div className="flex items-center gap-1 p-1 rounded-2xl liquid-glass-track">
              {[
                { id: 'beads' as SebhaMode, label: 'سبحة الخرز', icon: CircleDot },
                { id: 'strand' as SebhaMode, label: 'سحب انزلاقي', icon: Layers },
                { id: 'ring' as SebhaMode, label: 'العداد الذكي', icon: Sliders },
              ].map((m) => {
                const Icon = m.icon;
                const active = sebhaMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSebhaMode(m.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 6 Natural Material Swatches */}
            <div className="flex items-center gap-1.5">
              {(Object.values(MATERIAL_PRESETS) as MaterialPreset[]).map((mat) => {
                const active = sebhaTheme === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => tasbeehSyncService.setMaterial(mat.id)}
                    style={{ background: mat.swatch }}
                    className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                      active
                        ? 'border-amber-700 dark:border-[#E6BA56] scale-115 shadow-md ring-2 ring-amber-400/40'
                        : 'border-white/80 dark:border-stone-700 hover:scale-105'
                    }`}
                    title={`${mat.label} — ${mat.origin}`}
                    aria-label={mat.label}
                  />
                );
              })}
            </div>

            {/* Acoustic & Haptic Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-[#E6BA56]'
                    : 'border-stone-200 dark:border-white/10 text-stone-400'
                }`}
                title={soundEnabled ? 'صوت الخرز الواقعي مفعّل' : 'تفعيل صوت الخرز'}
                aria-label="صوت الخرز"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setVibrateEnabled((v) => !v)}
                className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
                  vibrateEnabled
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-[#E6BA56]'
                    : 'border-stone-200 dark:border-white/10 text-stone-400'
                }`}
                title="الاهتزاز اللمسي"
                aria-label="الاهتزاز اللمسي"
              >
                <Vibrate className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* VELVET SANCTUARY STAGE CARD */}
          <div className="p-5 sm:p-7 rounded-[30px] misbaha-stage-surface border border-stone-200/80 dark:border-white/12 space-y-4">
            {/* Active Dhikr Header inside Stage */}
            <div className="text-center space-y-1.5 border-b border-stone-200/70 dark:border-white/10 pb-4">
              {sunnahMode ? (
                <div className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  <span>تسبيح دبر الصلاة المكتوبة</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    الخطوة {sunnahStepIndex + 1} من {POST_PRAYER_SUNNAH_SEQUENCE.length}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 text-xs text-stone-500 dark:text-stone-400 font-medium">
                  <span>{material.label}</span>
                  <span aria-hidden="true">·</span>
                  <span>{currentDhikr.reference || 'ذكر مأثور'}</span>
                </div>
              )}

              <h2 className="font-amiri text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                «{currentDhikr.text}»
              </h2>

              {currentDhikr.virtue && (
                <p className="font-amiri text-xs sm:text-sm text-stone-600 dark:text-stone-300/90 max-w-lg mx-auto leading-relaxed">
                  {currentDhikr.virtue}
                </p>
              )}
            </div>

            {/* Interactive 3D / Slide / Ring Stage */}
            {renderMisbahaStage(false)}

            {/* Target Selector Row */}
            <div className="pt-3 border-t border-stone-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-stone-600 dark:text-stone-300 ml-1">الهدف:</span>
                {[33, 100, 1000, 0].map((tVal) => (
                  <button
                    key={tVal}
                    type="button"
                    onClick={() => tasbeehSyncService.setTarget(tVal)}
                    className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer tabular-nums ${
                      !sunnahMode && target === tVal
                        ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8]'
                        : 'bg-white/60 dark:bg-white/[0.05] text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-white/10 border border-stone-200/70 dark:border-white/10'
                    }`}
                  >
                    {tVal === 0 ? 'مفتوح' : tVal}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setCustomTargetInput(target > 0 ? String(target) : '33');
                    setShowCustomTargetModal(true);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    !sunnahMode && ![33, 100, 1000, 0].includes(target)
                      ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8]'
                      : 'bg-white/60 dark:bg-white/[0.05] text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-white/10 border border-stone-200/70 dark:border-white/10'
                  }`}
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>{![33, 100, 1000, 0].includes(target) ? `مخصص (${target})` : 'مخصص'}</span>
                </button>
              </div>

              {/* Auto-Advance Toggle */}
              <button
                type="button"
                onClick={() => {
                  const next = !autoAdvance;
                  tasbeehSyncService.setAutoAdvance(next);
                  showToast(next ? 'تم تفعيل الانتقال التلقائي للذكر التالي عند اكتمال الهدف' : 'تم إيقاف الانتقال التلقائي');
                }}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all border ${
                  autoAdvance
                    ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                    : 'bg-white/50 dark:bg-white/[0.04] border-stone-200/70 dark:border-white/10 text-stone-600 dark:text-stone-400'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>انتقال تلقائي</span>
              </button>
            </div>

            {/* Ergonomic Thumb-Zone Primary Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={count <= 0}
                  className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/75 dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/12 text-stone-700 dark:text-stone-200 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-white dark:hover:bg-white/10 transition-all"
                  title="تراجع عن آخر تسبيحة"
                >
                  <Undo2 className="w-4 h-4" />
                  <span>تراجع</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetCurrentRound}
                  disabled={count <= 0}
                  className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/75 dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/12 text-stone-700 dark:text-stone-200 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-white dark:hover:bg-white/10 transition-all"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>تصفير الجلسة</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleDedicateCount()}
                className="flex-1 sm:flex-initial min-h-[44px] px-6 py-2.5 rounded-2xl dmda-gold-gradient hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 dmda-tactile-btn"
              >
                <Heart className="w-4 h-4 fill-current text-rose-200" />
                <span>إهداء ثواب هذا التسبيح</span>
              </button>
            </div>
          </div>
        </div>

        {/* COMPANION COLUMN (5 cols): GUIDED POST-PRAYER SUNNAH + DHIKR LIBRARY */}
        <div className="lg:col-span-5 space-y-5">
          {/* Guided Post-Prayer Sunnah Sequence Card */}
          <div className="p-5 rounded-[26px] dmda-glass-emerald text-white space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold text-[#E6BA56]">
                  تسبيح دبر كل صلاة مكتوبة
                </div>
                <h3 className="font-amiri text-xl font-bold text-white mt-0.5">
                  الورد المتسلسل النبوي (١٠٠ تسبيحة)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (sunnahMode) {
                    tasbeehSyncService.stopSunnahSequence();
                    showToast('تم إيقاف الورد المتسلسل');
                  } else {
                    tasbeehSyncService.startSunnahSequence();
                    showToast('بدأ الورد المتسلسل بعد الصلاة — ينتقل تلقائياً بين الأذكار');
                  }
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                  sunnahMode
                    ? 'bg-white/15 hover:bg-white/25 text-amber-200 border border-white/25'
                    : 'dmda-gold-gradient text-white shadow-md hover:brightness-110'
                }`}
              >
                {sunnahMode ? 'إيقاف التسلسل' : 'ابدأ الآن'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {POST_PRAYER_SUNNAH_SEQUENCE.map((step, idx) => {
                const isActive = sunnahMode && sunnahStepIndex === idx;
                const isDone = sunnahMode && sunnahStepIndex > idx;
                return (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-2xl border text-xs transition-all ${
                      isActive
                        ? 'bg-amber-400/20 border-[#E6BA56]/60 text-white'
                        : isDone
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                        : 'bg-white/[0.06] border-white/10 text-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-bold">
                      <span className="truncate font-amiri text-sm">{step.label.replace('تمام المائة: ', '')}</span>
                      <span className="font-mono text-[11px] text-[#E6BA56] tabular-nums shrink-0">
                        {isDone ? '✓' : `${step.target}×`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Complete Dhikr Library with Per-Dhikr Counts & Custom Add/Delete */}
          <div className="p-5 rounded-[26px] liquid-glass-panel space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-200/70 dark:border-white/10">
              <div>
                <h3 className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100">
                  قائمة الأذكار والتسابيح
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {dhikrList.length} ذكر محفوظ · اختر أي ذكر للمتابعة من حيث توقفت
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-900 dark:text-[#E6BA56] text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة ذكر</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[430px] overflow-y-auto pl-1">
              {dhikrList.map((item, idx) => {
                const isSelected = currentDhikrIndex === idx;
                const savedCount = dhikrCountsMap[idx] || 0;
                const isCustomItem = idx >= DEFAULT_DHIKRS.length || item.isCustom;

                return (
                  <div
                    key={`${item.text}-${idx}`}
                    onClick={() => handleSwitchDhikr(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSwitchDhikr(idx);
                      }
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'apple-glass-pill-active border-amber-500/45 shadow-sm'
                        : 'bg-white/55 dark:bg-white/[0.03] border-stone-200/70 dark:border-white/10 hover:bg-white/90 dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-amiri text-base font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {item.text}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 tabular-nums">
                        <span>الهدف: {item.target}</span>
                        {item.reference && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.reference}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          isSelected
                            ? 'text-amber-800 dark:text-[#E6BA56]'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        {savedCount}
                      </span>

                      {isCustomItem && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            tasbeehSyncService.removeCustomDhikr(idx);
                            showToast('تم حذف الذكر المخصص');
                          }}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-500/10 transition-colors cursor-pointer"
                          title="حذف هذا الذكر المخصص"
                          aria-label="حذف الذكر"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* DEDICATION TARGET CHOICE MODAL */}
      {showDedicateChoice && (
        <div
          onClick={() => setShowDedicateChoice(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/65 backdrop-blur-sm animate-fade-scale"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[28px] liquid-glass-panel p-6 text-right space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200/70 dark:border-white/10 pb-3">
              <span className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100">
                إهداء ثواب {count} تسبيحة
              </span>
              <button
                type="button"
                onClick={() => setShowDedicateChoice(false)}
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed font-amiri">
              اختر لمن تحب أن تهدي ثواب هذا العمل المبارك:
            </p>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleDedicateCount('all')}
                className="w-full p-3.5 rounded-2xl border border-amber-500/35 bg-amber-500/12 hover:bg-amber-500/20 text-amber-950 dark:text-amber-200 text-xs font-bold transition-all text-right flex items-center justify-between cursor-pointer"
              >
                <span>جميع الأرواح الكريمة لعائلة الشهاوي</span>
                <Heart className="w-4 h-4 text-amber-700 dark:text-[#E6BA56]" />
              </button>

              <button
                type="button"
                onClick={() => handleDedicateCount('owner')}
                className="w-full p-3.5 rounded-2xl border border-stone-200/80 dark:border-white/12 bg-white/60 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/10 text-stone-800 dark:text-stone-200 text-xs font-bold transition-all text-right flex items-center justify-between cursor-pointer"
              >
                <span>صاحب ومُنشئ المنصة</span>
                <Sparkles className="w-4 h-4 text-amber-600 dark:text-[#E6BA56]" />
              </button>

              {profile.closestRelative && (
                <button
                  type="button"
                  onClick={() => handleDedicateCount('closest')}
                  className="w-full p-3.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-900 dark:text-rose-200 text-xs font-bold transition-all text-right flex items-center justify-between cursor-pointer"
                >
                  <span>طرفك الأقرب: {profile.closestRelative}</span>
                  <Heart className="w-4 h-4 text-rose-600" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM SESSION TARGET MODAL */}
      {showCustomTargetModal && (
        <div
          onClick={() => setShowCustomTargetModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/65 backdrop-blur-sm animate-fade-scale"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[28px] liquid-glass-panel p-6 text-right space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200/70 dark:border-white/10 pb-3">
              <span className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-amber-700 dark:text-[#E6BA56]" />
                <span>تحديد هدف تسبيح مخصص</span>
              </span>
              <button
                type="button"
                onClick={() => setShowCustomTargetModal(false)}
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSetCustomTarget} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                  أدخل عدد التسبيحات المستهدف للجلسة:
                </label>
                <input
                  type="number"
                  min="1"
                  max="100000"
                  required
                  value={customTargetInput}
                  onChange={(e) => setCustomTargetInput(e.target.value)}
                  placeholder="مثال: 70 أو 313 أو 500"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 dark:border-white/15 bg-white/80 dark:bg-black/30 text-stone-900 dark:text-stone-100 font-mono text-center text-lg font-bold focus:border-amber-500 focus:outline-hidden tabular-nums"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCustomTargetModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl dmda-gold-gradient text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  حفظ الهدف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DAILY GOAL MODAL */}
      {showDailyGoalModal && (
        <div
          onClick={() => setShowDailyGoalModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/65 backdrop-blur-sm animate-fade-scale"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[28px] liquid-glass-panel p-6 text-right space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200/70 dark:border-white/10 pb-3">
              <span className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100">
                تحديد الورد اليومي للتسبيح
              </span>
              <button
                type="button"
                onClick={() => setShowDailyGoalModal(false)}
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {[100, 300, 500, 1000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDailyGoalInput(String(preset))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums cursor-pointer border ${
                    Number(dailyGoalInput) === preset
                      ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8]'
                      : 'bg-white/60 dark:bg-white/[0.05] border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300'
                  }`}
                >
                  {preset} تسبيحة
                </button>
              ))}
            </div>

            <form onSubmit={handleSetDailyGoal} className="space-y-4">
              <input
                type="number"
                min="33"
                max="100000"
                required
                value={dailyGoalInput}
                onChange={(e) => setDailyGoalInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 dark:border-white/15 bg-white/80 dark:bg-black/30 text-stone-900 dark:text-stone-100 font-mono text-center text-lg font-bold focus:border-amber-500 focus:outline-hidden tabular-nums"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDailyGoalModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl dmda-gold-gradient text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  حفظ الورد اليومي
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD CUSTOM DHIKR MODAL */}
      {showAddModal && (
        <div
          onClick={() => setShowAddModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/65 backdrop-blur-sm animate-fade-scale"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] liquid-glass-panel p-6 text-right space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200/70 dark:border-white/10 pb-3">
              <span className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100">
                إضافة ذكر جديد للسبحة
              </span>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCustomDhikr} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  نص الذكر المبارك:
                </label>
                <input
                  type="text"
                  required
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="مثال: يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ"
                  className="w-full p-3 rounded-2xl border border-stone-200 dark:border-white/15 bg-white/80 dark:bg-black/30 text-stone-900 dark:text-stone-100 text-sm font-amiri focus:border-amber-500 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  العدد المستهدف بالجلسة:
                </label>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={customTarget}
                  onChange={(e) => setCustomTarget(Number(e.target.value))}
                  className="w-full p-2.5 rounded-2xl border border-stone-200 dark:border-white/15 bg-white/80 dark:bg-black/30 text-stone-900 dark:text-stone-100 font-mono text-sm focus:border-amber-500 focus:outline-hidden tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  الفضل أو المناسبة (اختياري):
                </label>
                <input
                  type="text"
                  value={customVirtue}
                  onChange={(e) => setCustomVirtue(e.target.value)}
                  placeholder="مثال: دعاء الكرب وتفريج الهموم"
                  className="w-full p-2.5 rounded-2xl border border-stone-200 dark:border-white/15 bg-white/80 dark:bg-black/30 text-stone-900 dark:text-stone-100 text-xs focus:border-amber-500 focus:outline-hidden"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl dmda-gold-gradient text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  إضافة الذكر
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET TOTAL LIFETIME CONFIRMATION MODAL */}
      {showResetConfirm && (
        <div
          onClick={() => setShowResetConfirm(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/65 backdrop-blur-sm animate-fade-scale"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[28px] liquid-glass-panel border-red-500/30 p-6 text-center space-y-4 shadow-2xl"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100">
              تصفير المجموع الإجمالي؟
            </h3>

            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              هل أنت متأكد من تصفير عداد المجموع الإجمالي ({totalLifetimeCount} تسبيحة) والبدء من الصفر؟
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleResetTotalLifetime}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md cursor-pointer"
              >
                تصفير العداد
              </button>
            </div>
          </div>
        </div>
      )}

      <NotificationSettingsModal
        isOpen={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
      />

      <FloatingSebhaInfoModal
        isOpen={showFloatingInfoModal}
        onClose={() => setShowFloatingInfoModal(false)}
        onOpenNotifications={() => setShowNotificationModal(true)}
      />
    </div>
  );
};
