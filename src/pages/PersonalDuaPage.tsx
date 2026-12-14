import React, { useState, useEffect, useMemo } from 'react';
import {
  Heart,
  Plus,
  Edit3,
  Trash2,
  Copy,
  Check,
  Star,
  Sparkles,
  BookOpen,
  Search,
  X,
} from 'lucide-react';
import { PersonalDua } from '../types';
import { personalDuaService } from '../services/personalDuaService';
import { userProfileService } from '../services/userProfileService';
import { CustomSelect } from '../components/CustomSelect';
import { recordDedication } from '../services/dedicationService';
import { playTasbeehBeadSound } from '../utils/soundEffects';
import { Star8Rosette, ArabesqueDivider } from '../components/IslamicDecoration';

interface PersonalDuaPageProps {
  onOpenDedicationForDua?: (duaTitle: string) => void;
  onOpenProfile?: () => void;
}

const CATEGORIES = [
  'الكل',
  'المفضلة',
  'الأموات والأرحام',
  'بر الوالدين',
  'الاستغفار والمناجاة',
  'تفريج الكروب',
  'جوامع الخير',
  'خاص بي',
];

const INSPIRATIONAL_PHRASES = [
  'اللَّهُمَّ اغْفِرْ لَهُ وَارْحَمْهُ وَعَافِهِ وَاعْفُ عَنْهُ وَأَكْرِمْ نُزُلَهُ وَوَسِّعْ مُدْخَلَهُ.',
  'اللَّهُمَّ اجْعَلْ قَبْرَهُ رَوْضَةً مِنْ رِيَاضِ الجَنَّةِ وَلا تَجْعَلْهُ حُفْرَةً مِنْ حُفَرِ النَّارِ.',
  'اللَّهُمَّ إِنَّكَ عَفُوٌّ كَرِيمٌ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي وَعَنْ وَالِدَيَّ.',
  'رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ وَارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيراً.',
  'اللَّهُمَّ يَا فَارِجَ الهَمِّ وَيَا كَاشِفَ الغَمِّ فَرِّجْ هَمِّي وَيَسِّرْ أَمْرِي.',
  'اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ المَسْأَلَةِ، وَخَيْرَ الدُّعَاءِ، وَخَيْرَ النَّجَاحِ.',
];

export const PersonalDuaPage: React.FC<PersonalDuaPageProps> = ({
  onOpenDedicationForDua,
  onOpenProfile,
}) => {
  const [profile, setProfile] = useState(userProfileService.getProfile());
  const [duasList, setDuasList] = useState<PersonalDua[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('الكل');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [showEditor, setShowEditor] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState<string>('');
  const [textInput, setTextInput] = useState<string>('');
  const [categoryInput, setCategoryInput] = useState<string>('الأموات والأرحام');
  const [targetPersonInput, setTargetPersonInput] = useState<string>('عمامي الأربعة رحمهم الله');

  const [recitingDua, setRecitingDua] = useState<PersonalDua | null>(null);
  const [reciteCounter, setReciteCounter] = useState<number>(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadDuas = () => {
    setDuasList(personalDuaService.getPersonalDuas());
  };

  useEffect(() => {
    loadDuas();
    return userProfileService.subscribe(setProfile);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleOpenCreate = () => {
    const p = userProfileService.getProfile();
    setEditingId(null);
    setTitleInput('');
    setTextInput('');
    setCategoryInput('الأموات والأرحام');
    setTargetPersonInput(p.closestRelative || 'عمامي الأربعة رحمهم الله');
    setShowEditor(true);
  };

  const handleOpenEdit = (dua: PersonalDua) => {
    setEditingId(dua.id);
    setTitleInput(dua.title);
    setTextInput(dua.text);
    setCategoryInput(dua.category || 'الأموات والأرحام');
    setTargetPersonInput(dua.targetPerson || 'عمامي الأربعة رحمهم الله');
    setShowEditor(true);
  };

  const handleSaveDua = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim() || !textInput.trim()) {
      showToast('يرجى كتابة عنوان ونص الدعاء');
      return;
    }

    if (editingId) {
      personalDuaService.updatePersonalDua(editingId, {
        title: titleInput.trim(),
        text: textInput.trim(),
        category: categoryInput,
        targetPerson: targetPersonInput,
      });
      showToast('تم تعديل الدعاء وحفظه بنجاح');
    } else {
      personalDuaService.savePersonalDua({
        title: titleInput.trim(),
        text: textInput.trim(),
        category: categoryInput,
        targetPerson: targetPersonInput,
      });
      showToast('تم حفظ دعائك المبارك بنجاح');
    }

    loadDuas();
    setShowEditor(false);
  };

  const handleConfirmDelete = () => {
    if (!deletingId) return;
    personalDuaService.deletePersonalDua(deletingId);
    setDeletingId(null);
    loadDuas();
    showToast('تم حذف الدعاء بنجاح');
  };

  const handleToggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    personalDuaService.toggleFavorite(id);
    loadDuas();
  };

  const handleCopyText = (text: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(text);
    showToast('تم نسخ نص الدعاء إلى الحافظة');
  };

  const handleDedicateThawab = (dua: PersonalDua, e: React.MouseEvent) => {
    e.stopPropagation();
    recordDedication('dua', dua.title, 'all', 1, profile.userName || 'داعي مخلص');
    showToast(`تم إهداء ثواب (${dua.title}) لأرواحهم الطاهرة`);
    if (onOpenDedicationForDua) {
      onOpenDedicationForDua(dua.title);
    }
  };

  const handleInsertPhrase = (phrase: string) => {
    setTextInput((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed} ${phrase}` : phrase;
    });
  };

  const handleExportAll = () => {
    const text = personalDuaService.exportAllAsText();
    navigator.clipboard.writeText(text);
    showToast('تم نسخ جميع أدعيتك الشخصية بنجاح');
  };

  const filteredDuas = useMemo(() => {
    return duasList.filter((dua) => {
      const matchesSearch =
        searchQuery.trim() === '' ||
        dua.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        dua.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (dua.targetPerson && dua.targetPerson.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;
      if (activeCategory === 'الكل') return true;
      if (activeCategory === 'المفضلة') return dua.isFavorite;
      return dua.category === activeCategory;
    });
  }, [duasList, activeCategory, searchQuery]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-7 text-right select-none">
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl liquid-glass-hud text-amber-200 text-xs font-semibold shadow-2xl animate-fade-scale flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#E6BA56]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Hero Glass Banner */}
      <div className="relative p-6 sm:p-10 rounded-[30px] dmda-glass-emerald text-white overflow-hidden text-center">
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.05] pointer-events-none">
          <Star8Rosette className="w-[460px] h-[460px] text-amber-200" />
        </div>

        <div className="relative z-10 max-w-3xl mx-auto space-y-3">
          <div className="text-xs font-bold text-[#E6BA56]">
            مساحتك الإيمانية الخاصة للمناجاة وحفظ الدعاء
          </div>

          <h1 className="font-amiri text-3xl sm:text-5xl font-bold text-white tracking-tight">
            أدعيتي ومناجاتي الخاصة
          </h1>

          <p className="font-amiri text-base sm:text-lg text-amber-100/90 leading-relaxed max-w-2xl mx-auto">
            «وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ»
          </p>

          <p className="text-xs sm:text-sm text-stone-300 max-w-xl mx-auto">
            اكتب أدعيتك الخاصة واحفظها لترددها في أوقات الإجابة أو تهدي ثوابها لمن تحب.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleOpenCreate}
              className="min-h-[44px] px-6 py-2.5 rounded-2xl dmda-gold-gradient hover:brightness-110 text-white font-amiri text-base font-bold shadow-md transition-all cursor-pointer flex items-center gap-2 dmda-tactile-btn"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>كتابة دعاء جديد</span>
            </button>

            <button
              type="button"
              onClick={handleExportAll}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2"
            >
              <Copy className="w-4 h-4 text-[#E6BA56]" />
              <span>نسخ جميع أدعيتي</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tailored Kinship & Friendship Prayers */}
      <div className="p-5 sm:p-7 rounded-[28px] liquid-glass-panel space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-stone-200/70 dark:border-white/10 pb-3">
          <div>
            <div className="text-[11px] font-bold text-amber-800 dark:text-[#E6BA56]">
              صلة القرابة والوفاء · {userProfileService.getConnectionBadge(profile)}
            </div>
            <h3 className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 mt-0.5">
              أدعية مخصصة لصلتك بالأعمام الكرام
            </h3>
          </div>

          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="text-xs text-amber-800 dark:text-[#E6BA56] font-bold hover:underline underline-offset-4 cursor-pointer"
            >
              {profile.hasConfigured ? 'تعديل صلتك بهم' : 'تحديد صلتك بالأعمام'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {userProfileService.getSmartTailoredPrayers(profile).map((p, idx) => (
            <div
              key={idx}
              className="p-4 sm:p-5 rounded-2xl dmda-glass-card space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <span className="text-xs font-bold text-amber-900 dark:text-[#E6BA56] block">
                  {p.title}
                </span>
                <p className="font-amiri text-base text-stone-800 dark:text-stone-200 leading-relaxed">
                  «{p.arabic}»
                </p>
                <span className="text-[11px] text-stone-500 dark:text-stone-400 block">
                  {p.virtue}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-stone-200/70 dark:border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(p.arabic);
                    showToast('تم نسخ الدعاء المبارك');
                  }}
                  className="flex items-center gap-1 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    personalDuaService.savePersonalDua({
                      title: p.title,
                      text: p.arabic,
                      category: 'الأموات والأرحام',
                      targetPerson: p.targetUncleName || 'عمامي الأربعة رحمهم الله',
                    });
                    loadDuas();
                    showToast('تم حفظ الدعاء في قائمة أدعيتك الشخصية');
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/22 text-amber-900 dark:text-[#E6BA56] font-bold transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة لقائمتي</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Liquid Glass Search & Categories Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3.5 rounded-[24px] liquid-glass-panel">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في عناوين ونصوص أدعيتك الشخصية..."
            className="w-full pr-10 pl-4 py-2.5 text-xs sm:text-sm rounded-2xl bg-white/75 dark:bg-black/25 border border-stone-200/80 dark:border-white/12 focus:outline-hidden focus:border-amber-600 text-stone-900 dark:text-stone-100"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeCategory === cat
                  ? 'apple-glass-pill-active text-emerald-950 dark:text-[#FCE7A8] font-bold'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-white/60 dark:hover:bg-white/10'
              }`}
            >
              {cat === 'المفضلة' ? '★ المفضلة' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Duas List Grid */}
      {filteredDuas.length === 0 ? (
        <div className="py-16 px-4 text-center rounded-[28px] liquid-glass-panel space-y-4">
          <Heart className="w-11 h-11 text-amber-700/50 dark:text-[#E6BA56]/50 mx-auto" />
          <div className="font-amiri text-xl font-bold text-stone-800 dark:text-stone-200">
            لا توجد أدعية في هذا القسم حالياً
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto leading-relaxed">
            يمكنك كتابة مناجاتك ودعائك الخاص وحفظه بنقرة واحدة ليبقى معك دائماً.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl dmda-gold-gradient text-white text-xs font-bold hover:brightness-110 cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>كتابة دعاء جديد</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {filteredDuas.map((dua) => (
            <div
              key={dua.id}
              className="p-5 sm:p-6 rounded-[26px] dmda-glass-card flex flex-col justify-between group"
            >
              <div>
                {/* Clean Unboxed Metadata Header */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    <span className="text-amber-800 dark:text-[#E6BA56]">{dua.category}</span>
                    {dua.targetPerson && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{dua.targetPerson}</span>
                      </>
                    )}
                    {(dua.reciteCount ?? 0) > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">رُدّد {dua.reciteCount} مرة</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleToggleFavorite(dua.id, e)}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      dua.isFavorite
                        ? 'text-amber-500'
                        : 'text-stone-400 hover:text-amber-500'
                    }`}
                    title={dua.isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                  >
                    <Star className={`w-4 h-4 ${dua.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <h3 className="font-amiri text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 mb-3">
                  {dua.title}
                </h3>

                <div className="p-4 rounded-2xl bg-amber-50/45 dark:bg-black/25 border border-amber-500/15 mb-4">
                  <p className="font-amiri text-base sm:text-lg text-stone-800 dark:text-stone-200 leading-[2.05] select-text">
                    «{dua.text}»
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200/70 dark:border-white/10 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRecitingDua(dua);
                      setReciteCounter(0);
                    }}
                    className="min-h-[36px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl dmda-gold-gradient hover:brightness-110 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>ترديد ومناجاة</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleDedicateThawab(dua, e)}
                    className="min-h-[36px] flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-900 dark:text-[#E6BA56] text-xs font-semibold transition-all cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">إهداء ثوابه</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => handleCopyText(dua.text, e)}
                    className="p-2 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    title="نسخ نص الدعاء"
                  >
                    <Copy className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenEdit(dua)}
                    className="p-2 rounded-lg text-stone-500 hover:text-amber-800 dark:hover:text-[#E6BA56] hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    title="تعديل الدعاء"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeletingId(dua.id)}
                    className="p-2 rounded-lg text-stone-500 hover:text-red-600 hover:bg-red-500/10 transition-colors cursor-pointer"
                    title="حذف الدعاء"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* COMPOSER / EDITOR MODAL */}
      {showEditor && (
        <div
          onClick={() => setShowEditor(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-sm animate-fade-scale"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl liquid-glass-panel rounded-[30px] p-6 sm:p-8 text-right space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/70 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5 text-amber-700 dark:text-[#E6BA56]" />
                <h3 className="font-amiri text-2xl font-bold text-stone-900 dark:text-stone-100">
                  {editingId ? 'تعديل الدعاء المحفوظ' : 'كتابة وحفظ دعاء مبارك'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDua} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                  عنوان الدعاء *
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: دعاء قيام الليل، دعاء لعمي رمضان، دعاء تفريج الكرب"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white/80 dark:bg-black/30 border border-stone-200 dark:border-white/15 rounded-xl focus:outline-hidden focus:border-amber-600 text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <CustomSelect
                    label="تصنيف الدعاء"
                    value={categoryInput}
                    onChange={(val) => setCategoryInput(String(val))}
                    options={[
                      { value: 'الأموات والأرحام', label: 'الأموات والأرحام' },
                      { value: 'بر الوالدين', label: 'بر الوالدين' },
                      { value: 'الاستغفار والمناجاة', label: 'الاستغفار والمناجاة' },
                      { value: 'تفريج الكروب', label: 'تفريج الكروب' },
                      { value: 'جوامع الخير', label: 'جوامع الخير' },
                      { value: 'خاص بي', label: 'خاص بي' },
                    ]}
                    size="md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                    المقصود بالدعاء
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: والدي، أمي، عمامي الأربعة رحمهم الله..."
                    value={targetPersonInput}
                    onChange={(e) => setTargetPersonInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white/80 dark:bg-black/30 border border-stone-200 dark:border-white/15 rounded-xl focus:outline-hidden focus:border-amber-600 text-stone-900 dark:text-stone-100"
                  />
                  <div className="flex flex-wrap gap-1 pt-1.5">
                    {profile.closestRelative && (
                      <button
                        type="button"
                        onClick={() => setTargetPersonInput(profile.closestRelative)}
                        className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-900 dark:text-[#E6BA56] text-[10px] font-bold border border-amber-500/30 cursor-pointer"
                      >
                        {profile.closestRelative}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTargetPersonInput('عمامي الأربعة رحمهم الله')}
                      className="px-2 py-0.5 rounded-md bg-white/60 dark:bg-white/10 text-stone-700 dark:text-stone-300 text-[10px] border border-stone-200 dark:border-white/10 cursor-pointer"
                    >
                      عمامي الأربعة رحمهم الله
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetPersonInput('لوالديّ الكرام')}
                      className="px-2 py-0.5 rounded-md bg-white/60 dark:bg-white/10 text-stone-700 dark:text-stone-300 text-[10px] border border-stone-200 dark:border-white/10 cursor-pointer"
                    >
                      لوالديّ الكرام
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                  نص الدعاء المبارك *
                </label>
                <textarea
                  required
                  rows={5}
                  placeholder="اكتب هنا دعاءك ومناجاتك بخشوع وطمأنينة..."
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  className="w-full px-3.5 py-3 text-base font-amiri leading-relaxed bg-white/80 dark:bg-black/30 border border-stone-200 dark:border-white/15 rounded-xl focus:outline-hidden focus:border-amber-600 text-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
                  اضغط على أي صيغة مأثورة لإضافتها إلى نص دعائك:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {profile.closestRelative && (
                    <button
                      type="button"
                      onClick={() =>
                        handleInsertPhrase(
                          profile.relativeStatus === 'living'
                            ? `اللَّهُمَّ بَارِكْ فِي عُمْرِ ${profile.closestRelative} وَاحْفَظْهُ وَمَتِّعْهُ بِالصِّحَّةِ وَالعَافِيَةِ.`
                            : `اللَّهُمَّ اغْفِرْ لِـ ${profile.closestRelative} وَارْحَمْهُ وَاجْعَلْ قَبْرَهُ رَوْضَةً مِنْ رِيَاضِ الْجَنَّةِ.`
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-950 dark:text-[#FCE7A8] text-[11px] font-amiri font-bold transition-colors cursor-pointer border border-amber-500/30 text-right truncate max-w-xs"
                    >
                      دعاء لـ ({profile.closestRelative})
                    </button>
                  )}
                  {INSPIRATIONAL_PHRASES.map((phrase, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleInsertPhrase(phrase)}
                      className="px-2.5 py-1 rounded-lg bg-white/60 hover:bg-amber-500/12 dark:bg-white/[0.06] dark:hover:bg-white/12 text-stone-700 dark:text-stone-300 text-[11px] font-amiri transition-colors cursor-pointer border border-stone-200/70 dark:border-white/10 text-right truncate max-w-xs"
                      title={phrase}
                    >
                      {phrase}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-200/70 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl dmda-gold-gradient text-white text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>حفظ الدعاء</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECITE MODE POPUP */}
      {recitingDua && (
        <div
          onClick={() => setRecitingDua(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/75 backdrop-blur-md animate-fade-scale"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl liquid-glass-panel rounded-[30px] p-6 sm:p-8 text-center space-y-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/70 dark:border-white/10">
              <div className="flex items-center gap-2 text-amber-800 dark:text-[#E6BA56] text-xs font-bold">
                <Sparkles className="w-4 h-4" />
                <span>جلسة ترديد ومناجاة</span>
              </div>
              <button
                type="button"
                onClick={() => setRecitingDua(null)}
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h3 className="font-amiri text-2xl font-bold text-stone-900 dark:text-stone-100 mb-3">
                {recitingDua.title}
              </h3>
              <p className="font-amiri text-xl sm:text-2xl text-stone-800 dark:text-stone-100 leading-[2.2] p-5 rounded-2xl bg-amber-50/55 dark:bg-black/25 border border-amber-500/20">
                «{recitingDua.text}»
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  playTasbeehBeadSound();
                  setReciteCounter((prev) => prev + 1);
                  personalDuaService.incrementReciteCount(recitingDua.id);
                  loadDuas();
                  if (typeof window !== 'undefined' && 'vibrate' in navigator) {
                    try {
                      navigator.vibrate(20);
                    } catch {}
                  }
                }}
                className="w-28 h-28 mx-auto rounded-full dmda-gold-gradient text-white flex flex-col items-center justify-center cursor-pointer shadow-xl hover:scale-105 active:scale-95 transition-transform ring-4 ring-amber-400/25"
              >
                <span className="text-[10px] opacity-90">اضغط للترديد</span>
                <span className="font-mono text-3xl font-bold tabular-nums">{reciteCounter}</span>
                <span className="text-[10px] opacity-85">مرة</span>
              </button>

              <div className="text-xs text-stone-500 dark:text-stone-400">
                تُحفظ مرات ترديدك تلقائياً مع هذا الدعاء.
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={(e) => handleDedicateThawab(recitingDua, e)}
                className="min-h-[40px] px-5 py-2 rounded-xl dmda-gold-gradient text-white text-xs font-bold cursor-pointer shadow-sm flex items-center gap-1.5"
              >
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>إهداء ثواب هذا الترديد</span>
              </button>
              <button
                type="button"
                onClick={() => setRecitingDua(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white/70 dark:bg-white/10 text-stone-700 dark:text-stone-200 text-xs font-semibold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingId && (
        <div
          onClick={() => setDeletingId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm liquid-glass-panel rounded-[28px] p-6 text-right space-y-4 shadow-2xl"
          >
            <h3 className="font-amiri text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-red-600" />
              <span>تأكيد حذف الدعاء</span>
            </h3>
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              هل أنت متأكد من حذف هذا الدعاء من قائمة أدعيتك الشخصية؟
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-white/10 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      <ArabesqueDivider />
    </div>
  );
};
