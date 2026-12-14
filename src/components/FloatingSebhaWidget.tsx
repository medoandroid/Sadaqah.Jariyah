import React, { useState, useEffect, useRef } from 'react';
import {
  RotateCcw,
  X,
  Minimize2,
  Maximize2,
  Move,
  Volume2,
  VolumeX,
  Info,
  ChevronRight,
  ChevronLeft,
  Undo2,
} from 'lucide-react';
import { storageService } from '../services/storageService';
import { tasbeehSyncService, TasbeehSharedState } from '../services/tasbeehSyncService';
import { BeadSoundMaterial } from '../utils/soundEffects';

export type WidgetScale = 'compact' | 'medium' | 'large';

interface FloatingSebhaWidgetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInfoModal?: () => void;
}

const MATERIAL_ORBS: Record<BeadSoundMaterial, { bg: string; ring: string }> = {
  amber: {
    bg: 'radial-gradient(circle at 32% 25%, #d97706 0%, #92400e 60%, #451a03 100%)',
    ring: '#fbbf24',
  },
  emerald: {
    bg: 'radial-gradient(circle at 32% 25%, #059669 0%, #065f46 58%, #022c22 100%)',
    ring: '#34d399',
  },
  sandalwood: {
    bg: 'radial-gradient(circle at 32% 25%, #8c5a35 0%, #5c3a21 60%, #2b180c 100%)',
    ring: '#e6ccb2',
  },
  royal_gold: {
    bg: 'radial-gradient(circle at 32% 25%, #ca8a04 0%, #854d0e 60%, #422006 100%)',
    ring: '#fef08a',
  },
  pearl: {
    bg: 'radial-gradient(circle at 32% 25%, #475569 0%, #1e293b 60%, #0f172a 100%)',
    ring: '#f1f5f9',
  },
  night: {
    bg: 'radial-gradient(circle at 32% 25%, #292524 0%, #141210 60%, #050404 100%)',
    ring: '#e6ba56',
  },
};

export const FloatingSebhaWidget: React.FC<FloatingSebhaWidgetProps> = ({
  isOpen,
  onClose,
  onOpenInfoModal,
}) => {
  const [syncState, setSyncState] = useState<TasbeehSharedState>(() => tasbeehSyncService.getState());

  const [isMini, setIsMini] = useState<boolean>(() =>
    storageService.get<boolean>('floating_sebha_mini', false)
  );
  const [widgetScale, setWidgetScale] = useState<WidgetScale>(() =>
    (storageService.getString('floating_sebha_scale', 'medium') as WidgetScale) || 'medium'
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    storageService.get<boolean>('tasbeeh_sound', true)
  );
  const [isPressing, setIsPressing] = useState<boolean>(false);

  useEffect(() => {
    return tasbeehSyncService.subscribe((latestState) => {
      setSyncState(latestState);
    });
  }, []);

  const [position, setPosition] = useState<{ x: number; y: number }>(() => {
    if (typeof window !== 'undefined') {
      const saved = storageService.get<{ x: number; y: number } | null>('floating_sebha_pos', null);
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        const maxX = Math.max(10, window.innerWidth - 240);
        const maxY = Math.max(10, window.innerHeight - 250);
        return {
          x: Math.min(Math.max(10, saved.x), maxX),
          y: Math.min(Math.max(60, saved.y), maxY),
        };
      }
      return { x: 20, y: 140 };
    }
    return { x: 20, y: 140 };
  });

  const isDraggingRef = useRef<boolean>(false);
  const dragStartOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasMovedRef = useRef<boolean>(false);

  useEffect(() => {
    storageService.set('floating_sebha_mini', isMini);
  }, [isMini]);

  useEffect(() => {
    storageService.setString('floating_sebha_scale', widgetScale);
  }, [widgetScale]);

  useEffect(() => {
    storageService.set('tasbeeh_sound', soundEnabled);
  }, [soundEnabled]);

  if (!isOpen) return null;

  const currentDhikrObj = syncState.dhikrList[syncState.currentDhikrIndex] || syncState.dhikrList[0];
  const currentDhikrText = currentDhikrObj?.text || 'سُبْحَانَ اللَّهِ';
  const count = syncState.count;
  const target = syncState.target;
  const orbTheme = MATERIAL_ORBS[syncState.activeMaterial || 'amber'] || MATERIAL_ORBS.amber;

  const handleIncrement = () => {
    if (hasMovedRef.current) return;

    setIsPressing(true);
    setTimeout(() => setIsPressing(false), 90);

    tasbeehSyncService.increment({
      sound: soundEnabled,
      vibrate: true,
      material: syncState.activeMaterial,
    });
  };

  const handleUndo = (e: React.MouseEvent) => {
    e.stopPropagation();
    tasbeehSyncService.decrement();
  };

  const handleReset = (e: React.MouseEvent) => {
    e.stopPropagation();
    tasbeehSyncService.resetCurrentCount();
  };

  const handleNextDhikr = (e: React.MouseEvent) => {
    e.stopPropagation();
    tasbeehSyncService.nextDhikr();
  };

  const handlePrevDhikr = (e: React.MouseEvent) => {
    e.stopPropagation();
    tasbeehSyncService.prevDhikr();
  };

  const cycleScale = (e: React.MouseEvent) => {
    e.stopPropagation();
    setWidgetScale((prev) => {
      if (prev === 'compact') return 'medium';
      if (prev === 'medium') return 'large';
      return 'compact';
    });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    hasMovedRef.current = false;
    dragStartOffsetRef.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const newX = e.clientX - dragStartOffsetRef.current.x;
    const newY = e.clientY - dragStartOffsetRef.current.y;

    const widgetWidth = isMini
      ? 165
      : widgetScale === 'compact'
      ? 188
      : widgetScale === 'large'
      ? 248
      : 216;
    const widgetHeight = isMini ? 56 : 256;

    const boundedX = Math.max(10, Math.min(newX, window.innerWidth - widgetWidth - 10));
    const boundedY = Math.max(50, Math.min(newY, window.innerHeight - widgetHeight - 50));

    if (Math.abs(boundedX - position.x) > 3 || Math.abs(boundedY - position.y) > 3) {
      hasMovedRef.current = true;
    }

    setPosition({ x: boundedX, y: boundedY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    storageService.set('floating_sebha_pos', position);
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  const progressInRound = target > 0 ? (count === 0 ? 0 : count % target === 0 ? target : count % target) : 0;
  const progressPercent = target > 0 ? Math.min(100, Math.round((progressInRound / target) * 100)) : 0;

  const scaleStyles = {
    compact: {
      cardWidth: 'w-48',
      buttonSize: 'w-20 h-20',
      counterFont: 'text-xl',
      titleFont: 'text-xs',
    },
    medium: {
      cardWidth: 'w-54',
      buttonSize: 'w-24 h-24',
      counterFont: 'text-2xl',
      titleFont: 'text-xs',
    },
    large: {
      cardWidth: 'w-62',
      buttonSize: 'w-28 h-28',
      counterFont: 'text-3xl',
      titleFont: 'text-sm',
    },
  }[widgetScale];

  return (
    <div
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        touchAction: 'none',
      }}
      className="fixed top-0 left-0 z-50 select-none animate-fade-scale"
      dir="rtl"
    >
      {isMini ? (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onClick={handleIncrement}
          className={`flex items-center gap-2 px-3 py-2 rounded-full liquid-glass-hud text-amber-100 cursor-grab active:cursor-grabbing transition-transform ${
            isPressing ? 'scale-95' : 'scale-100 hover:scale-[1.02]'
          }`}
          title="اسحب للتحريك · انقر للتسبيح المباشر"
        >
          <div
            style={{ background: orbTheme.bg }}
            className="w-8 h-8 rounded-full border border-white/25 flex items-center justify-center text-white font-mono font-bold text-xs shadow-md shrink-0 tabular-nums"
          >
            {count}
          </div>
          <span className="text-xs font-amiri font-bold truncate max-w-[90px] text-amber-100">
            {currentDhikrText}
          </span>
          <div className="flex items-center gap-0.5 mr-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setIsMini(false)}
              className="p-1.5 text-stone-300 hover:text-amber-300 transition-colors cursor-pointer"
              title="تكبير السبحة"
              aria-label="تكبير السبحة"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-stone-300 hover:text-red-400 transition-colors cursor-pointer"
              title="إغلاق السبحة"
              aria-label="إغلاق السبحة"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`${scaleStyles.cardWidth} rounded-[26px] liquid-glass-hud text-stone-100 overflow-hidden flex flex-col transition-all duration-150`}
        >
          {/* Draggable Header */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="px-3 py-2.5 bg-white/[0.04] border-b border-white/10 flex items-center justify-between cursor-grab active:cursor-grabbing text-stone-300 hover:text-white"
          >
            <div className="flex items-center gap-1.5 text-[11px] text-[#E6BA56] font-bold">
              <Move className="w-3 h-3" />
              <span>السبحة العائمة</span>
            </div>
            <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={cycleScale}
                className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-white/10 hover:bg-white/15 text-amber-200 transition cursor-pointer"
                title="تغيير حجم السبحة"
              >
                {widgetScale === 'compact' ? 'صغير' : widgetScale === 'medium' ? 'وسط' : 'كبير'}
              </button>
              {onOpenInfoModal && (
                <button
                  type="button"
                  onClick={onOpenInfoModal}
                  className="p-1 text-stone-400 hover:text-amber-300 transition cursor-pointer"
                  title="معلومات السبحة العائمة"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsMini(true)}
                className="p-1 text-stone-400 hover:text-amber-300 transition cursor-pointer"
                title="تصغير إلى كبسولة"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1 text-stone-400 hover:text-red-400 transition cursor-pointer"
                title="إغلاق"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Dhikr Switcher */}
          <div className="px-2.5 py-2 bg-black/20 flex items-center justify-between text-xs border-b border-white/10">
            <button
              type="button"
              onClick={handlePrevDhikr}
              className="p-1 text-stone-400 hover:text-amber-300 transition cursor-pointer"
              title="الذكر السابق"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <span
              className={`font-amiri font-bold ${scaleStyles.titleFont} truncate max-w-[130px] text-amber-100 text-center`}
            >
              {currentDhikrText}
            </span>
            <button
              type="button"
              onClick={handleNextDhikr}
              className="p-1 text-stone-400 hover:text-amber-300 transition cursor-pointer"
              title="الذكر التالي"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Central Material-Synced Tactile Jewel Button */}
          <div className="p-4 flex flex-col items-center justify-center space-y-3 text-center">
            <button
              type="button"
              onClick={handleIncrement}
              style={{
                background: orbTheme.bg,
                boxShadow: isPressing
                  ? 'inset 0 5px 12px rgba(0,0,0,0.65)'
                  : '0 10px 24px rgba(0,0,0,0.45), inset 0 2px 5px rgba(255,255,255,0.3)',
              }}
              className={`relative ${scaleStyles.buttonSize} rounded-full border border-white/25 flex flex-col items-center justify-center cursor-pointer transition-transform duration-100 ${
                isPressing ? 'scale-[0.93]' : 'scale-100 hover:scale-[1.03]'
              }`}
            >
              <svg
                className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                viewBox="0 0 100 100"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="5"
                  fill="none"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  stroke={orbTheme.ring}
                  strokeWidth="5.5"
                  strokeDasharray="282.7"
                  strokeDashoffset={282.7 - (282.7 * progressPercent) / 100}
                  strokeLinecap="round"
                  fill="none"
                  className="transition-all duration-150"
                />
              </svg>

              <span className={`font-mono ${scaleStyles.counterFont} font-bold text-white tabular-nums leading-none`}>
                {count}
              </span>
              <span className="text-[10px] text-amber-100/85 font-medium mt-0.5 tabular-nums">
                {target > 0 ? `${progressInRound} / ${target}` : 'تسبيح حر'}
              </span>
            </button>

            {/* Quick Controls Footer */}
            <div className="w-full flex items-center justify-between pt-2 border-t border-white/10 text-[11px] text-stone-300">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={count <= 0}
                  className="p-1 rounded-md hover:text-amber-300 disabled:opacity-35 transition cursor-pointer"
                  title="تراجع (-1)"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={count <= 0}
                  className="p-1 rounded-md hover:text-amber-300 disabled:opacity-35 transition cursor-pointer"
                  title="تصفير الجلسة"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="text-[10px] text-stone-400 tabular-nums">
                اليوم: {syncState.todayCount}
              </span>

              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`p-1 rounded-md transition cursor-pointer ${
                  soundEnabled ? 'text-[#E6BA56]' : 'text-stone-500'
                }`}
                title={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
