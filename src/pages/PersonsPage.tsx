import React, { useState, useEffect } from 'react';
import {
  Heart,
  Sparkles,
  Copy,
  Calendar,
  MessageSquare,
  Clock,
} from 'lucide-react';
import { HONORED_PERSONS } from '../data/persons';
import { Person, CondolenceMessage } from '../types';
import { recordDedication } from '../services/dedicationService';
import { getCondolenceMessages } from '../services/condolenceService';
import { userProfileService, UserProfile, TargetUncleId } from '../services/userProfileService';
import { storageService } from '../services/storageService';
import { playPeacefulChime, playTasbeehBeadSound } from '../utils/soundEffects';
import { Star8Rosette } from '../components/IslamicDecoration';

interface PersonsPageProps {
  selectedPersonId?: string;
  onOpenDedicationForPerson: (personId: string, personName: string) => void;
  onOpenOwnerSadaqah?: () => void;
}

export const PersonsPage: React.FC<PersonsPageProps> = ({
  selectedPersonId,
  onOpenDedicationForPerson,
  onOpenOwnerSadaqah,
}) => {
  const [activePersonId, setActivePersonId] = useState<string>(selectedPersonId || 'all');
  const [prayedMap, setPrayedMap] = useState<Record<string, number>>(() =>
    storageService.get<Record<string, number>>('persons_prayed_map', {})
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile>(userProfileService.getProfile());
  const [messages, setMessages] = useState<CondolenceMessage[]>([]);

  useEffect(() => {
    setMessages(getCondolenceMessages());
    return userProfileService.subscribe((updated) => setProfile(updated));
  }, []);

  const displayedPersons =
    activePersonId === 'all'
      ? HONORED_PERSONS
      : HONORED_PERSONS.filter((p) => p.id === activePersonId);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const handlePrayForPerson = (person: Person) => {
    playTasbeehBeadSound();
    const updated = {
      ...prayedMap,
      [person.id]: (prayedMap[person.id] || 0) + 1,
    };
    setPrayedMap(updated);
    storageService.set('persons_prayed_map', updated);
    recordDedication('dua', `دعاء خاص لـ ${person.name}`, person.id, 1, profile.userName || 'زائر كريم');
    showToast(`تقبّل الله دعاءك للغالي ${person.name} وأسكنه فسيح جناته`);
  };

  const handlePrayForAllFour = () => {
    playPeacefulChime();
    const updated = { ...prayedMap };
    HONORED_PERSONS.forEach((p) => {
      updated[p.id] = (updated[p.id] || 0) + 1;
    });
    setPrayedMap(updated);
    storageService.set('persons_prayed_map', updated);
    recordDedication(
      'dua',
      'دعاء جامع بالرحمة والمغفرة للأعمام الأربعة رحمهم الله',
      'all',
      1,
      profile.userName || 'زائر كريم'
    );
    showToast('اللهم ارحمهم جميعاً واجعل قبورهم روضة من رياض الجنة');
  };

  const handleCopyDua = (person: Person) => {
    const text = `دعاء للمغفور له بإذن الله: ${person.name}\n\n«${person.dedicationDua}»\n\n- صدقة جارية · عائلة الشهاوي`;
    navigator.clipboard.writeText(text);
    showToast('تم نسخ الدعاء لمشاركته مع أحبّتك');
  };

  const handleCopyCondolenceDua = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast('تم نسخ الدعاء لمشاركته مع أحبّتك');
  };

  const handleSayAmeen = () => {
    playPeacefulChime();
    recordDedication('dua', 'تأمين على دعاء جامع للأعمام الأربعة', 'all', 1, profile.userName || 'زائر كريم');
    showToast('اللهم آمين يا رب.. تقبّل الله منك وجزاك خيراً');
  };

  const formatTimestamp = (ts: number) => {
    const diff = Date.now() - ts;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) return 'منذ قليل';
    if (hours < 24) return `منذ ${hours} ساعة`;
    const days = Math.floor(hours / 24);
    return `منذ ${days} يوم`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 sm:space-y-10 text-right">
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl liquid-glass-hud text-amber-200 text-xs font-semibold shadow-2xl animate-fade-scale">
          {toastMsg}
        </div>
      )}

      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <div className="text-xs font-bold text-amber-800 dark:text-[#E6BA56]">
          في رحاب الرحمة والمغفرة · عائلة الشهاوي
        </div>
        <h1 className="font-amiri text-3xl sm:text-5xl font-bold text-stone-900 dark:text-stone-100">
          عن أرواح حبايبنا الغاليين رحمهم الله
        </h1>
        <p className="font-amiri text-base sm:text-lg text-stone-600 dark:text-stone-300 leading-relaxed">
          سيرة طيبة وعِشرة عمر ودعاء لا ينقطع.. نرفع أكفّ الضراعة إلى الله أن يتغمدهم بواسع رحمته ويجمعنا بهم في الفردوس الأعلى.
        </p>

        <div className="pt-2">
          <button
            type="button"
            onClick={handlePrayForAllFour}
            className="min-h-[44px] px-6 py-2.5 rounded-2xl dmda-gold-gradient hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-md inline-flex items-center gap-2 cursor-pointer transition-all dmda-tactile-btn"
          >
            <Heart className="w-4 h-4 fill-current text-rose-200" />
            <span>دعاء جامع للأربعة معاً بالرحمة والمغفرة</span>
          </button>
        </div>
      </div>

      {/* Liquid Glass Filter Tabs */}
      <div className="p-2 rounded-[22px] liquid-glass-panel flex flex-wrap items-center justify-center gap-1.5 max-w-3xl mx-auto">
        <button
          type="button"
          onClick={() => setActivePersonId('all')}
          className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activePersonId === 'all'
              ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
              : 'text-stone-700 dark:text-stone-300 hover:bg-white/60 dark:hover:bg-white/10'
          }`}
        >
          الجميع ({HONORED_PERSONS.length})
        </button>

        {HONORED_PERSONS.map((person) => (
          <button
            key={person.id}
            type="button"
            onClick={() => setActivePersonId(person.id)}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-amiri font-bold transition-all cursor-pointer ${
              activePersonId === person.id
                ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8]'
                : 'text-stone-700 dark:text-stone-300 hover:bg-white/60 dark:hover:bg-white/10'
            }`}
          >
            {person.name}
          </button>
        ))}

        {onOpenOwnerSadaqah && (
          <button
            type="button"
            onClick={onOpenOwnerSadaqah}
            className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-amiri font-bold text-amber-800 dark:text-[#E6BA56] hover:bg-amber-500/10 transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>صدقة صاحب المنصة</span>
          </button>
        )}
      </div>

      {/* Project Owner Emerald Glass Banner */}
      {onOpenOwnerSadaqah && (
        <div className="p-6 rounded-[28px] dmda-glass-emerald text-white flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-center sm:text-right">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-[#E6BA56] shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-amiri text-xl font-bold text-[#FCE7A8]">
                صدقة جارية لصاحب ومُنشئ المنصة
              </h3>
              <p className="text-xs sm:text-sm text-stone-300 max-w-xl leading-relaxed mt-0.5">
                دعوة صادقة من القلب بالرحمة والمغفرة ونور القبر لصاحب هذا العمل في حياته وبعد وفاته، جعله الله خالصاً لوجهه الكريم.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenOwnerSadaqah}
            className="min-h-[42px] px-5 py-2.5 rounded-2xl dmda-gold-gradient hover:brightness-110 text-white font-bold text-xs shrink-0 flex items-center gap-2 shadow-md cursor-pointer transition-all dmda-tactile-btn"
          >
            <span>زيارة صفحة صاحب المنصة</span>
            <Sparkles className="w-4 h-4 text-amber-100" />
          </button>
        </div>
      )}

      {/* Persons Memorial Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {displayedPersons.map((person) => {
          const prayCount = prayedMap[person.id] || 0;
          const isClosest = profile.targetUncleId === person.id;
          const isCompanion =
            profile.connectionType === 'friend' &&
            (profile.targetUncleId === person.id || profile.targetUncleId === 'all');
          const isFamily = profile.connectionType === 'family_relative';

          return (
            <div
              key={person.id}
              className={`p-6 sm:p-7 rounded-[28px] dmda-glass-card flex flex-col justify-between relative overflow-hidden ${
                isClosest ? 'ring-2 ring-amber-500/45' : ''
              }`}
            >
              <div className="absolute -top-10 -left-10 opacity-[0.04] dark:opacity-[0.07] pointer-events-none">
                <Star8Rosette className="w-44 h-44 text-stone-900 dark:text-amber-200" />
              </div>

              <div className="relative z-10">
                {/* Clean Unboxed Kinship Header */}
                <div className="mb-4 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-800 dark:text-[#E6BA56]">
                    {isClosest
                      ? `طرفك الأقرب · ${profile.kinshipTitle || 'صلة وقرابة'}`
                      : isCompanion
                      ? 'رفيق درب · رحمه الله'
                      : isFamily
                      ? 'صلة قرابة · رحمه الله'
                      : 'رحمه الله وأسكنه الفردوس'}
                  </span>

                  {!isClosest && (
                    <button
                      type="button"
                      onClick={() => {
                        userProfileService.setQuickParty(
                          person.id as TargetUncleId,
                          profile.connectionType || 'friend',
                          profile.kinshipTitle
                        );
                        showToast(`تم تحديد ${person.name} كطرفك الأقرب`);
                      }}
                      className="text-[11px] font-bold text-stone-600 dark:text-stone-300 hover:text-amber-800 dark:hover:text-[#E6BA56] underline underline-offset-4 cursor-pointer transition-colors"
                    >
                      تحديد كطرفي الأقرب
                    </button>
                  )}
                </div>

                {/* Person Identity */}
                <div className="flex items-start gap-4 mb-5">
                  <div className="w-14 h-14 rounded-2xl dmda-gold-gradient text-white flex items-center justify-center font-amiri text-2xl font-bold shadow-md shrink-0">
                    {person.name.charAt(0)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-amber-800 dark:text-[#E6BA56]">
                      {person.relationTitle}
                    </div>
                    <h2 className="font-amiri text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                      {person.name}
                    </h2>
                    <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56]" />
                      <span>{person.deathDate || 'رحمه الله وأسكنه الفردوس'}</span>
                    </div>
                  </div>
                </div>

                {/* Biography */}
                <div className="pb-4 mb-4 border-b border-stone-200/70 dark:border-white/10">
                  <div className="text-xs font-bold text-stone-500 dark:text-stone-400 mb-1">
                    الذكرى العطرة
                  </div>
                  <p className="font-amiri text-base text-stone-700 dark:text-stone-300 leading-relaxed">
                    {person.bio}
                  </p>
                </div>

                {/* Dedicated Prayer */}
                <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/55 dark:bg-black/25 border border-amber-500/20 mb-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-amber-900 dark:text-[#E6BA56]">
                      دعاء خاص لروحه الطاهرة
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyDua(person)}
                      className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer transition-colors"
                      title="نسخ الدعاء"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="font-amiri text-lg text-stone-800 dark:text-stone-200 leading-[2.05]">
                    «{person.dedicationDua}»
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="relative z-10 pt-3 border-t border-stone-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => handlePrayForPerson(person)}
                  className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded-xl dmda-gold-gradient hover:brightness-110 text-white text-xs font-bold transition-all cursor-pointer shadow-xs dmda-tactile-btn"
                >
                  <Heart className="w-3.5 h-3.5 fill-current" />
                  <span>دعوت له بالرحمة</span>
                  {prayCount > 0 && (
                    <span className="font-mono text-[11px] opacity-90 tabular-nums">({prayCount})</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenDedicationForPerson(person.id, person.name)}
                  className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/12 hover:bg-white dark:hover:bg-white/12 text-stone-800 dark:text-stone-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56]" />
                  <span>إهداء ثواب سورة / تسبيح</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Virtual Tribute & Collective Prayers Wall */}
      <div className="space-y-5 pt-6 border-t border-stone-200/80 dark:border-white/10">
        <div className="space-y-1">
          <div className="text-xs font-bold text-amber-800 dark:text-[#E6BA56]">
            إهداء وبر موصول للأعمام الغاليين · {messages.length} أدعية جامعة
          </div>
          <h3 className="font-amiri text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-amber-800 dark:text-[#E6BA56]" />
            <span>دفتر الدعاء والوفاء</span>
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
            أدعية جامعة ومباركة مهداة لأرواح عمامي الأربعة رحمهم الله جميعاً: رمضان، الشهاوي، الشافعي، وأحمد الشهاوي عبدالمجيد.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {messages.map((msg, index) => (
            <div
              key={msg.id}
              className="p-5 rounded-[24px] dmda-glass-card flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3 gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full dmda-gold-gradient text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {msg.author.charAt(0)}
                    </span>
                    <span className="font-bold text-stone-900 dark:text-stone-100">{msg.author}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">دعاء #{index + 1}</span>
                  </div>
                  <span className="text-[11px] font-medium text-amber-800 dark:text-[#E6BA56]">
                    للأعمام الأربعة
                  </span>
                </div>

                <p className="font-amiri text-base sm:text-lg text-stone-800 dark:text-stone-200 leading-relaxed mb-4">
                  «{msg.message}»
                </p>
              </div>

              <div className="flex items-center justify-between text-xs border-t border-stone-200/70 dark:border-white/10 pt-3 mt-1">
                <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1 font-medium">
                  <Clock className="w-3 h-3 text-amber-700 dark:text-[#E6BA56]" />
                  <span>{formatTimestamp(msg.createdAt)}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSayAmeen}
                    className="min-h-[34px] px-3 py-1 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-900 dark:text-[#E6BA56] text-[11px] font-bold border border-amber-500/25 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Heart className="w-3 h-3 fill-current" />
                    <span>آمـين</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyCondolenceDua(msg.message)}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    title="نسخ نص الدعاء"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
