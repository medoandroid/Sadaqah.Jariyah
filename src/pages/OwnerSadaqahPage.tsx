import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Heart,
  Share2,
  Settings,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { projectOwnerService, ProjectOwnerProfile } from '../services/projectOwnerService';
import { OwnerSadaqahModal } from '../components/OwnerSadaqahModal';
import { Star8Rosette, BismillahHeader } from '../components/IslamicDecoration';
import { recordDedication } from '../services/dedicationService';
import { playPeacefulChime } from '../utils/soundEffects';

interface OwnerSadaqahPageProps {
  onOpenDedication?: (type?: 'surah' | 'tasbeeh' | 'dua' | 'khatmah') => void;
  onOpenQuran?: () => void;
  onOpenPersons?: () => void;
}

export const OwnerSadaqahPage: React.FC<OwnerSadaqahPageProps> = ({
  onOpenDedication,
  onOpenPersons,
}) => {
  const [profile, setProfile] = useState<ProjectOwnerProfile>(() => projectOwnerService.getOwnerProfile());
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [amenCount, setAmenCount] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('sadaqah_owner_amen_count');
      return saved ? parseInt(saved, 10) : 12;
    } catch {
      return 12;
    }
  });
  const [hasAmened, setHasAmened] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    return projectOwnerService.subscribe((updated) => {
      setProfile(updated);
    });
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const handleAmen = () => {
    playPeacefulChime();
    const next = amenCount + 1;
    setAmenCount(next);
    setHasAmened(true);
    try {
      localStorage.setItem('sadaqah_owner_amen_count', String(next));
    } catch {}
    recordDedication(
      'dua',
      `تأمين ودعاء بالرحمة والمغفرة لصاحب المنصة (${profile.name})`,
      'project_owner',
      1,
      'زائر كريم',
      profile.name
    );
    showToast('اللهم آمين — تقبّل الله دعاءك وجعله في ميزان حسناتك');
  };

  const handleShare = async () => {
    const shareText = `صدقة جارية - عائلة الشهاوي\nعن صاحب ومُنشئ المنصة: ${profile.name}\n${profile.dedicationDua}\nدعوة صادقة من القلب له ولوالديه بالرحمة والمغفرة.`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `صدقة جارية - ${profile.name}`,
          text: shareText,
          url: window.location.href,
        });
        return;
      } catch {}
    }

    try {
      await navigator.clipboard.writeText(shareText);
      showToast('تم نسخ نص الدعاء لمشاركته مع أحبّتك');
    } catch {
      showToast('تعذّر النسخ التلقائي، يمكنك تحديد الدعاء ونسخه يدوياً');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8 text-right">
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl liquid-glass-hud text-amber-200 text-xs font-semibold shadow-2xl animate-fade-scale">
          {toastMsg}
        </div>
      )}

      {/* Hero Emerald Glass Card */}
      <div className="relative overflow-hidden rounded-[30px] dmda-glass-emerald text-white p-6 sm:p-10 text-center space-y-4">
        <div className="max-w-3xl mx-auto relative z-10 space-y-3.5">
          <BismillahHeader />

          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#E6BA56]">
            <span>صدقة جارية · عائلة الشهاوي</span>
            <span aria-hidden="true">·</span>
            <span>{profile.dateCreated}</span>
          </div>

          <h1 className="font-amiri text-3xl sm:text-5xl font-bold tracking-tight text-white">
            {profile.name}
          </h1>

          <p className="text-amber-200/90 font-amiri text-lg sm:text-xl font-medium">
            {profile.title} · {profile.relation}
          </p>

          <p className="text-stone-300 text-xs sm:text-sm max-w-2xl mx-auto leading-relaxed">
            {profile.bio}
          </p>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-3">
            <button
              type="button"
              onClick={() => onOpenDedication && onOpenDedication('dua')}
              className="min-h-[42px] px-5 py-2.5 rounded-2xl dmda-gold-gradient hover:brightness-110 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer transition-all dmda-tactile-btn"
            >
              <Heart className="w-4 h-4 text-rose-200 fill-current" />
              <span>أهدِ ثواب عمل صالح</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="min-h-[42px] px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-medium text-xs sm:text-sm flex items-center gap-2 backdrop-blur-md cursor-pointer transition-colors"
            >
              <Share2 className="w-4 h-4 text-[#E6BA56]" />
              <span>مشاركة بطاقة الصدقة</span>
            </button>

            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              className="min-h-[42px] px-4 py-2.5 rounded-2xl bg-white/6 hover:bg-white/12 border border-white/15 text-stone-200 hover:text-white font-medium text-xs sm:text-sm flex items-center gap-2 cursor-pointer transition-colors"
              title="تخصيص بيانات وأدعية صاحب المنصة"
            >
              <Settings className="w-4 h-4 text-[#E6BA56]" />
              <span>تخصيص البيانات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Golden Dua Sanctuary Panel */}
      <div className="p-6 sm:p-8 rounded-[28px] liquid-glass-panel space-y-5 text-center">
        <div className="flex justify-center">
          <Star8Rosette className="w-9 h-9 text-amber-700 dark:text-[#E6BA56]" />
        </div>

        <h2 className="font-amiri text-xl sm:text-2xl font-bold text-stone-900 dark:text-[#FCE7A8]">
          دعاء بالرحمة والمغفرة ونور القبر
        </h2>

        <div className="p-5 sm:p-7 rounded-2xl bg-amber-50/60 dark:bg-black/25 border border-amber-500/20 text-stone-800 dark:text-stone-100 font-amiri text-lg sm:text-2xl leading-[2.2] select-text">
          «{profile.dedicationDua}»
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
          <button
            type="button"
            onClick={handleAmen}
            className={`min-h-[44px] px-6 py-2.5 rounded-2xl font-bold text-sm flex items-center gap-2 transition-all cursor-pointer dmda-tactile-btn ${
              hasAmened
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md'
                : 'dmda-gold-gradient hover:brightness-110 text-white shadow-md'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{hasAmened ? 'آمين وتقبل الله منك' : 'اللهم آمين (ربنا يتقبل)'}</span>
            <span className="font-mono text-xs opacity-90 tabular-nums">({amenCount})</span>
          </button>
        </div>
      </div>

      {/* Owner Message Card */}
      {profile.willAndMessage && (
        <div className="p-6 sm:p-7 rounded-[26px] dmda-glass-card space-y-3">
          <div className="flex items-center gap-2 text-amber-800 dark:text-[#E6BA56] font-bold text-sm">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <span>رسالة وكلمة لكل من يزور المنصة</span>
          </div>
          <p className="text-stone-700 dark:text-stone-200 leading-relaxed font-amiri text-base sm:text-lg">
            {profile.willAndMessage}
          </p>
        </div>
      )}

      {/* Clean Unboxed Spiritual Marks */}
      {profile.badges.length > 0 && (
        <div className="p-4 rounded-[22px] liquid-glass-panel flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
          {profile.badges.map((b, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <span aria-hidden="true" className="text-amber-600/60">·</span>}
              <span className="text-amber-900 dark:text-[#E6BA56]">{b}</span>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Spiritual Continuity Zone */}
      <div className="p-6 sm:p-7 rounded-[26px] liquid-glass-panel flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-right">
          <h3 className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100">
            عائلة الشهاوي والأعمام الأربعة رحمهم الله
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            المنصة مهداة أيضاً عن أرواح الأعمام الأربعة: رمضان، الشهاوي، الشافعي، وأحمد — رحمهم الله وجعل قبورهم روضة من رياض الجنة.
          </p>
        </div>
        {onOpenPersons && (
          <button
            type="button"
            onClick={onOpenPersons}
            className="min-h-[42px] px-5 py-2.5 rounded-2xl dmda-gold-gradient hover:brightness-110 text-white text-xs font-bold shrink-0 flex items-center gap-1.5 transition-all cursor-pointer dmda-tactile-btn"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>زيارة صفحة الأعمام</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </button>
        )}
      </div>

      <OwnerSadaqahModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSaved={() => setProfile(projectOwnerService.getOwnerProfile())}
      />
    </div>
  );
};
