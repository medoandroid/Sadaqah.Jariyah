import React, { useState, useEffect } from 'react';
import { Compass, Navigation, MapPin, CheckCircle2, Smartphone } from 'lucide-react';

interface QiblaCompassCardProps {
  qiblaDegrees: number;
  lat: number;
  lng: number;
  locationName: string;
}

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

function calculateDistanceToKaabaKm(lat: number, lng: number): number {
  const R = 6371;
  const dLat = ((KAABA_LAT - lat) * Math.PI) / 180;
  const dLng = ((KAABA_LNG - lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat * Math.PI) / 180) *
      Math.cos((KAABA_LAT * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function getArabicDirectionLabel(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return 'الشمال';
  if (normalized < 67.5) return 'الشمال الشرقي';
  if (normalized < 112.5) return 'الشرق';
  if (normalized < 157.5) return 'الجنوب الشرقي';
  if (normalized < 202.5) return 'الجنوب';
  if (normalized < 247.5) return 'الجنوب الغربي';
  if (normalized < 292.5) return 'الغرب';
  return 'الشمال الغربي';
}

export const QiblaCompassCard: React.FC<QiblaCompassCardProps> = ({
  qiblaDegrees,
  lat,
  lng,
  locationName,
}) => {
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [sensorActive, setSensorActive] = useState<boolean>(false);
  const [sensorNote, setSensorNote] = useState<string | null>(null);

  const distanceKm = calculateDistanceToKaabaKm(lat, lng);
  const directionLabel = getArabicDirectionLabel(qiblaDegrees);

  useEffect(() => {
    if (!sensorActive) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !isNaN(webkitHeading)) {
        setDeviceHeading(webkitHeading);
      } else if (typeof e.alpha === 'number' && !isNaN(e.alpha)) {
        setDeviceHeading((360 - e.alpha) % 360);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    window.addEventListener('deviceorientation', handleOrientation, true);

    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, [sensorActive]);

  const handleToggleSensor = async () => {
    if (sensorActive) {
      setSensorActive(false);
      setDeviceHeading(null);
      setSensorNote(null);
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSensorNote('مستشعر البوصلة غير مدعوم في هذا المتصفح · يمكنك الاعتماد على الزاوية الدقيقة أدناه بالنسبة للشمال.');
      return;
    }

    const DeviceOrientationAny = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DeviceOrientationAny.requestPermission === 'function') {
      try {
        const permission = await DeviceOrientationAny.requestPermission();
        if (permission !== 'granted') {
          setSensorNote('يرجى السماح بالوصول لمستشعر الاتجاه من إعدادات المتصفح.');
          return;
        }
      } catch {
        setSensorNote('تعذر طلب إذن مستشعر الاتجاه.');
        return;
      }
    }

    setSensorActive(true);
    setSensorNote('امسك الهاتف بشكل أفقي مستوٍ لتحريك البوصلة نحو الكعبة المشرفة.');
  };

  // Relative angle to point toward Qibla when sensor is active; otherwise north-up bearing
  const pointerRotation =
    sensorActive && deviceHeading !== null
      ? (qiblaDegrees - deviceHeading + 360) % 360
      : qiblaDegrees;

  const dialRotation = sensorActive && deviceHeading !== null ? -deviceHeading : 0;

  const angleDiff =
    sensorActive && deviceHeading !== null
      ? Math.min(Math.abs(pointerRotation), 360 - Math.abs(pointerRotation))
      : null;

  const isAligned = angleDiff !== null && angleDiff <= 6;

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#0B1E17] border border-amber-600/20 dark:border-amber-500/25 shadow-md">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        
        {/* Info & Controls Column */}
        <div className="lg:col-span-7 space-y-4 text-right">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-emerald-950/10 dark:bg-amber-500/15 border border-emerald-700/20 dark:border-amber-500/30 flex items-center justify-center text-emerald-900 dark:text-[#E6BA56] shrink-0">
              <Compass className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-amiri text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">
                بوصلة اتجاه القبلة الشريفة
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                حساب فلكي دقيق نحو المسجد الحرام بمكة المكرمة من موقعك الحالي
              </p>
            </div>
          </div>

          {/* Unboxed Clean Metrics Row */}
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="p-3 rounded-2xl bg-[#F9F7F2] dark:bg-[#081711] border border-stone-200/80 dark:border-emerald-900/60">
              <span className="text-[11px] text-stone-500 dark:text-stone-400 block">زاوية القبلة</span>
              <span className="font-mono text-lg sm:text-xl font-bold text-amber-800 dark:text-[#E6BA56] tabular-nums">
                {qiblaDegrees}°
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[#F9F7F2] dark:bg-[#081711] border border-stone-200/80 dark:border-emerald-900/60">
              <span className="text-[11px] text-stone-500 dark:text-stone-400 block">الاتجاه الجغرافي</span>
              <span className="font-amiri text-base sm:text-lg font-bold text-emerald-900 dark:text-emerald-300">
                {directionLabel}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[#F9F7F2] dark:bg-[#081711] border border-stone-200/80 dark:border-emerald-900/60">
              <span className="text-[11px] text-stone-500 dark:text-stone-400 block">المسافة للكعبة</span>
              <span className="font-mono text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                {distanceKm.toLocaleString('ar-EG')} كم
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleToggleSensor}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer dmda-tactile-btn ${
                sensorActive
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm'
                  : 'dmda-gold-gradient hover:brightness-110 text-white shadow-xs'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{sensorActive ? 'إيقاف البوصلة الحية' : 'تفعيل البوصلة الحية بالهاتف'}</span>
            </button>

            <span className="inline-flex items-center gap-1 text-xs text-stone-600 dark:text-stone-300">
              <MapPin className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56]" />
              <span>{locationName}</span>
            </span>
          </div>

          {isAligned && (
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>أنت الآن مواجه لاتجاه الكعبة المشرفة بإذن الله</span>
            </div>
          )}

          {sensorNote && !isAligned && (
            <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
              {sensorNote}
            </p>
          )}
        </div>

        {/* Visual Architectural Compass Dial */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div
            className={`relative w-52 h-52 sm:w-56 sm:h-56 rounded-full flex items-center justify-center transition-all duration-300 ${
              isAligned
                ? 'ring-4 ring-emerald-500/50 shadow-[0_0_32px_rgba(16,185,129,0.28)]'
                : 'ring-1 ring-amber-500/35 shadow-xl'
            } bg-gradient-to-b from-[#082219] to-[#04140E]`}
          >
            {/* Rotating Cardinal Rose */}
            <svg
              viewBox="0 0 200 200"
              className="w-full h-full transition-transform duration-200 ease-out"
              style={{ transform: `rotate(${dialRotation}deg)` }}
              aria-label={`بوصلة القبلة بزاوية ${qiblaDegrees} درجة`}
            >
              {/* Outer double gilded ring */}
              <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(230,186,86,0.35)" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="82" fill="none" stroke="rgba(230,186,86,0.16)" strokeWidth="1" strokeDasharray="3 4" />

              {/* Degree ticks */}
              {Array.from({ length: 36 }).map((_, i) => {
                const angle = i * 10;
                const isMajor = angle % 90 === 0;
                const r1 = isMajor ? 84 : 88;
                const r2 = 92;
                const rad = ((angle - 90) * Math.PI) / 180;
                return (
                  <line
                    key={angle}
                    x1={100 + r1 * Math.cos(rad)}
                    y1={100 + r1 * Math.sin(rad)}
                    x2={100 + r2 * Math.cos(rad)}
                    y2={100 + r2 * Math.sin(rad)}
                    stroke={isMajor ? '#E6BA56' : 'rgba(230,186,86,0.35)'}
                    strokeWidth={isMajor ? '2' : '1'}
                  />
                );
              })}

              {/* Arabic Cardinal Labels */}
              <text x="100" y="29" textAnchor="middle" fill="#E6BA56" fontSize="13" fontWeight="700" fontFamily="Amiri, serif">ش</text>
              <text x="174" y="105" textAnchor="middle" fill="#CBD5E1" fontSize="12" fontWeight="600" fontFamily="Amiri, serif">ق</text>
              <text x="100" y="180" textAnchor="middle" fill="#CBD5E1" fontSize="12" fontWeight="600" fontFamily="Amiri, serif">ج</text>
              <text x="26" y="105" textAnchor="middle" fill="#CBD5E1" fontSize="12" fontWeight="600" fontFamily="Amiri, serif">غ</text>

              {/* Inner medallion */}
              <circle cx="100" cy="100" r="46" fill="rgba(11, 61, 46, 0.45)" stroke="rgba(230,186,86,0.22)" strokeWidth="1" />
            </svg>

            {/* Qibla Pointer Needle + Kaaba Emblem */}
            <div
              className="absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-out pointer-events-none"
              style={{ transform: `rotate(${pointerRotation}deg)` }}
            >
              <div className="relative h-full w-8 flex flex-col items-center justify-start pt-5">
                {/* Golden Kaaba Icon Badge at Pointer Tip */}
                <div className="w-6 h-6 rounded-md bg-stone-950 border-2 border-[#E6BA56] shadow-[0_0_12px_rgba(230,186,86,0.65)] flex flex-col items-center justify-start overflow-hidden">
                  <div className="w-full h-1 bg-[#E6BA56] mt-1" />
                </div>
                {/* Tapered Needle Shaft */}
                <div className="w-0.5 h-16 bg-gradient-to-b from-[#E6BA56] via-amber-400/70 to-transparent" />
              </div>
            </div>

            {/* Center Pivot */}
            <div className="absolute w-9 h-9 rounded-full bg-[#061812] border-2 border-[#E6BA56]/70 flex items-center justify-center shadow-inner">
              <Navigation className="w-3.5 h-3.5 text-[#E6BA56]" style={{ transform: `rotate(${pointerRotation - 45}deg)` }} />
            </div>
          </div>

          <span className="text-[11px] text-stone-500 dark:text-stone-400 mt-2.5 font-medium">
            {sensorActive && deviceHeading !== null
              ? `زاوية الجهاز: ${Math.round(deviceHeading)}°`
              : 'مؤشر الكعبة مضبوط بالنسبة للشمال الحقيقي'}
          </span>
        </div>

      </div>
    </div>
  );
};
