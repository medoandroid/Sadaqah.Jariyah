import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  Bookmark,
  Volume2,
  Maximize2,
  Minimize2,
  Layers,
  Heart,
  ZoomIn,
  ZoomOut,
  VolumeX,
  Share2,
  BookMarked,
  ChevronDown,
  Download,
  LampDesk,
  Eye,
  EyeOff,
  Headphones,
  HardDrive,
  Check,
} from 'lucide-react';
import { ALL_SURAHS } from '../data/quranMeta';
import { useAudio } from '../context/AudioContext';
import { useTheme } from '../context/ThemeContext';
import { Star8Rosette, IslamicCorner } from '../components/IslamicDecoration';
import { recordDedication } from '../services/dedicationService';
import { playPaperFlipSound } from '../utils/soundEffects';
import { triggerHaptic } from '../utils/haptics';
import { SurahPickerModal } from '../components/SurahPickerModal';
import { JuzPickerModal } from '../components/JuzPickerModal';
import { AyahShareModal } from '../components/AyahShareModal';
import { MushafPageCanvas, preloadMushafPage } from '../components/MushafPageCanvas';
import { storageService } from '../services/storageService';

interface PaperMushafPageProps {
  initialPage?: number;
  onOpenDedication?: () => void;
  embedded?: boolean;
}

export type PaperTheme = 'classic' | 'sepia' | 'night' | 'emerald';
export type GrabZone = 'top' | 'center' | 'bottom';

export const PaperMushafPage: React.FC<PaperMushafPageProps> = ({
  initialPage = 1,
  embedded = false,
}) => {
  const { isDarkMode } = useTheme();
  const [currentPage, setCurrentPage] = useState<number>(() => {
    return storageService.getNumber('paper_mushaf_page', initialPage);
  });

  const [dualPageMode, setDualPageMode] = useState<boolean>(() => {
    return storageService.get<boolean>('paper_mushaf_dual', false);
  });
  const [zoomLevel, setZoomLevel] = useState<number>(() => {
    return storageService.getNumber('paper_mushaf_zoom', 100);
  });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isBookmarked, setIsBookmarked] = useState<boolean>(false);
  const [savedBookmarkPage, setSavedBookmarkPage] = useState<number | null>(null);
  const [paperTheme, setPaperTheme] = useState<PaperTheme>(() => {
    if (isDarkMode) return 'night';
    const saved = storageService.getString('paper_mushaf_theme', 'classic') as PaperTheme;
    return saved || 'classic';
  });
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(() => {
    return storageService.get<boolean>('paper_mushaf_sound', true);
  });
  const [readingLamp, setReadingLamp] = useState<boolean>(() => {
    return storageService.get<boolean>('paper_mushaf_lamp', true);
  });
  const [nightInkTone, setNightInkTone] = useState<'ivory' | 'pure'>(() => {
    const saved = storageService.getString('paper_mushaf_night_ink', 'ivory');
    return saved === 'pure' ? 'pure' : 'ivory';
  });
  const [showMobileTools, setShowMobileTools] = useState<boolean>(false);
  const prevDarkModeRef = useRef<boolean>(isDarkMode);
  const dragAxisLockedRef = useRef<'x' | 'y' | null>(null);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [isCachingJuz, setIsCachingJuz] = useState<boolean>(false);
  const [loadedPages, setLoadedPages] = useState<Record<number, boolean>>({});

  // Page scrubber preview state
  const [scrubPage, setScrubPage] = useState<number | null>(null);

  // 3D Realistic Page Turning States with Dynamic Grab Zone
  const [isFlipping, setIsFlipping] = useState<boolean>(false);
  const [targetPage, setTargetPage] = useState<number>(currentPage);
  const [leafRotation, setLeafRotation] = useState<number>(0);
  const [grabZone, setGrabZone] = useState<GrabZone>('center');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modals for single-choice selectors & share
  const [showSurahPicker, setShowSurahPicker] = useState<boolean>(false);
  const [showJuzPicker, setShowJuzPicker] = useState<boolean>(false);
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [shareModalMode, setShareModalMode] = useState<'page' | 'fullQuran'>('page');

  // Direct page input
  const [jumpInput, setJumpInput] = useState<string>('');

  // Interactive Drag & Touch States
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartXRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const bookContainerRef = useRef<HTMLDivElement | null>(null);

  const { playSurah, currentReciter } = useAudio();

  // Sync if initialPage prop changes explicitly from QuranPage jump
  useEffect(() => {
    if (initialPage && initialPage >= 1 && initialPage <= 604) {
      setCurrentPage(initialPage);
    }
  }, [initialPage]);

  // Automatically sync Mushaf paper theme when user toggles global Dark Mode
  useEffect(() => {
    if (prevDarkModeRef.current === isDarkMode) return;
    prevDarkModeRef.current = isDarkMode;
    if (isDarkMode) {
      setPaperTheme((curr) => {
        if (curr !== 'night') {
          storageService.setString('paper_mushaf_last_light_theme', curr);
        }
        return 'night';
      });
    } else {
      const lastLight = storageService.getString('paper_mushaf_last_light_theme', 'classic') as PaperTheme;
      setPaperTheme(lastLight && lastLight !== 'night' ? lastLight : 'classic');
    }
  }, [isDarkMode]);

  // CORS-enabled CDN for fetch/download/offline cache operations
  const getCorsPageImageUrl = (page: number) => {
    const padded = String(page).padStart(3, '0');
    return `https://cdn.jsdelivr.net/gh/GovarJabbar/Quran-PNG@master/${padded}.png`;
  };

  const activeDisplayPage = scrubPage ?? currentPage;

  // Find current Surah and Juz for current/scrubbed page
  const currentSurah =
    ALL_SURAHS.slice().reverse().find((s) => s.startPage <= activeDisplayPage) || ALL_SURAHS[0];
  const currentJuz = Math.min(30, Math.floor((activeDisplayPage - 1) / 20) + 1);
  const currentHizb = Math.min(60, Math.floor((activeDisplayPage - 1) / 10) + 1);
  const khatmahPercent = Math.max(1, Math.round((currentPage / 604) * 100));

  // In an authentic Madinah Mushaf spread:
  // Right page is always ODD (1, 3, 5, ...). Left page is always EVEN (2, 4, 6, ...)
  const isOddPage = currentPage % 2 !== 0;
  const spreadRightPage = isOddPage ? currentPage : Math.max(1, currentPage - 1);
  const spreadLeftPage = isOddPage ? Math.min(604, currentPage + 1) : currentPage;

  // Realistic physical stacked-paper fore-edge widths proportional to reading progress (in Arabic RTL):
  // Near page 1: thin stack on right, thick stack on left. Near page 604: thick on right, thin on left.
  const progressRatio = (currentPage - 1) / 603;
  const rightStackWidth = Math.round(4 + progressRatio * 14);
  const leftStackWidth = Math.round(18 - progressRatio * 14);

  // Ultra-Fast Preloading & Decoding of Adjacent Pages for 0ms Instant Flipping
  useEffect(() => {
    [1, -1, 2, -2, 3, -3, 4].forEach((offset) => preloadMushafPage(currentPage + offset));
  }, [currentPage]);

  // Check saved bookmark on load
  useEffect(() => {
    try {
      const savedBm = localStorage.getItem('sadaqah_paper_mushaf_bookmark');
      if (savedBm) {
        const p = parseInt(savedBm, 10);
        setSavedBookmarkPage(p);
        setIsBookmarked(p === currentPage);
      }
    } catch {}
  }, [currentPage]);

  // Sync settings and current page to storageService
  useEffect(() => {
    storageService.setNumber('paper_mushaf_page', currentPage);
    storageService.setString('paper_mushaf_theme', paperTheme);
    storageService.set('paper_mushaf_dual', dualPageMode);
    storageService.setNumber('paper_mushaf_zoom', zoomLevel);
    storageService.set('paper_mushaf_sound', isSoundEnabled);
    storageService.set('paper_mushaf_lamp', readingLamp);
    storageService.setString('paper_mushaf_night_ink', nightInkTone);
  }, [currentPage, paperTheme, dualPageMode, zoomLevel, isSoundEnabled, readingLamp, nightInkTone]);

  // Fullscreen listener sync
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  // Realistic Page Turn Animation with Dynamic Corner Peeling
  const triggerPageTurn = useCallback(
    (direction: 'next' | 'prev', newPage: number, zone: GrabZone = 'center') => {
      if (newPage < 1 || newPage > 604 || isFlipping || newPage === currentPage) return;

      setTargetPage(newPage);
      setGrabZone(zone);
      setIsFlipping(true);
      triggerHaptic('selection');

      if (isSoundEnabled) {
        playPaperFlipSound();
      }

      const targetAngle = direction === 'next' ? 180 : -180;
      setLeafRotation(targetAngle);

      setTimeout(() => {
        setCurrentPage(newPage);
        setIsFlipping(false);
        setLeafRotation(0);
        setDragOffset(0);
        try {
          localStorage.setItem('sadaqah_paper_mushaf_page', String(newPage));
        } catch {}
      }, 290);
    },
    [isFlipping, isSoundEnabled, currentPage]
  );

  const handleNextPage = useCallback(
    (zone: GrabZone = 'center') => {
      if (currentPage < 604) {
        const step = dualPageMode ? 2 : 1;
        triggerPageTurn('next', Math.min(604, currentPage + step), zone);
      }
    },
    [currentPage, dualPageMode, triggerPageTurn]
  );

  const handlePrevPage = useCallback(
    (zone: GrabZone = 'center') => {
      if (currentPage > 1) {
        const step = dualPageMode ? 2 : 1;
        triggerPageTurn('prev', Math.max(1, currentPage - step), zone);
      }
    },
    [currentPage, dualPageMode, triggerPageTurn]
  );

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        handleNextPage();
      } else if (e.key === 'ArrowRight') {
        handlePrevPage();
      } else if (e.key === 'Escape' && focusMode) {
        setFocusMode(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNextPage, handlePrevPage, focusMode]);

  // Real-time Interactive Touch & Drag Handlers with Native Axis Lock (preserves vertical scrolling)
  const handleDragStart = (clientX: number, clientY: number) => {
    if (isFlipping) return;
    dragStartXRef.current = clientX;
    dragStartYRef.current = clientY;
    dragStartTimeRef.current = Date.now();
    dragAxisLockedRef.current = null;
    setIsDragging(true);

    if (pageContainerRef.current) {
      const rect = pageContainerRef.current.getBoundingClientRect();
      const ratioY = (clientY - rect.top) / rect.height;
      if (ratioY < 0.35) {
        setGrabZone('top');
      } else if (ratioY > 0.65) {
        setGrabZone('bottom');
      } else {
        setGrabZone('center');
      }
    }
  };

  const handleDragMove = (clientX: number, clientY?: number) => {
    if (dragStartXRef.current === null || isFlipping) return;
    const diffX = clientX - dragStartXRef.current;

    if (clientY !== undefined && dragStartYRef.current !== null && dragAxisLockedRef.current === null) {
      const diffY = clientY - dragStartYRef.current;
      if (Math.abs(diffX) > 10 || Math.abs(diffY) > 10) {
        dragAxisLockedRef.current = Math.abs(diffX) > Math.abs(diffY) * 1.15 ? 'x' : 'y';
      }
    }

    if (dragAxisLockedRef.current === 'y') return;

    const bounded = Math.max(-160, Math.min(160, diffX));
    setDragOffset(bounded);

    if (bounded > 0 && currentPage < 604) {
      const angle = (bounded / 160) * 115;
      setLeafRotation(angle);
      setTargetPage(currentPage + 1);
    } else if (bounded < 0 && currentPage > 1) {
      const angle = (bounded / 160) * 115;
      setLeafRotation(angle);
      setTargetPage(currentPage - 1);
    }
  };

  const handleDragEnd = () => {
    if (dragStartXRef.current === null) return;
    const duration = Date.now() - dragStartTimeRef.current;
    const distance = dragAxisLockedRef.current === 'y' ? 0 : dragOffset;
    const velocity = Math.abs(distance) / Math.max(duration, 1);

    dragStartXRef.current = null;
    dragStartYRef.current = null;
    dragAxisLockedRef.current = null;
    setIsDragging(false);

    if (distance > 34 || (distance > 18 && velocity > 0.28)) {
      handleNextPage(grabZone);
    } else if (distance < -34 || (distance < -18 && velocity > 0.28)) {
      handlePrevPage(grabZone);
    } else {
      setLeafRotation(0);
      setDragOffset(0);
    }
  };

  const handleBookmarkCurrent = () => {
    try {
      localStorage.setItem('sadaqah_paper_mushaf_bookmark', String(currentPage));
      setSavedBookmarkPage(currentPage);
      setIsBookmarked(true);
      triggerHaptic('success');
      showToast(`تم وضع الشريط الحريري عند الصفحة ${currentPage}`);
    } catch {}
  };

  const handleResumeBookmark = () => {
    try {
      const savedBm = localStorage.getItem('sadaqah_paper_mushaf_bookmark');
      if (savedBm) {
        const p = parseInt(savedBm, 10);
        triggerPageTurn(p > currentPage ? 'next' : 'prev', p);
        showToast(`تم الانتقال للعلامة المحفوظة: صفحة ${savedBm}`);
      } else {
        showToast('لا توجد علامة محفوظة بعد');
      }
    } catch {}
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseInt(jumpInput, 10);
    if (!isNaN(p) && p >= 1 && p <= 604) {
      triggerPageTurn(p > currentPage ? 'next' : 'prev', p);
      setJumpInput('');
    } else {
      showToast('رقم الصفحة يجب أن يكون بين 1 و 604');
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      bookContainerRef.current?.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  const handleDedicatePageReading = () => {
    recordDedication(
      'surah',
      `قراءة صفحة ${currentPage} من المصحف الشريف (سورة ${currentSurah.name})`,
      'all',
      1,
      'قارئ كريم'
    );
    showToast('تقبل الله قراءتك وجعلها نوراً لأرواحهم الكريمة');
  };

  const handleDownloadPageImage = async (pageNum: number) => {
    try {
      showToast('جاري تحضير وتنزيل صورة الصفحة بدقة عالية...');
      const padded = String(pageNum).padStart(3, '0');
      const url = getCorsPageImageUrl(pageNum);
      const res = await fetch(url);
      if (!res.ok) throw new Error('فشل جلب الصورة');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `مصحف_المدينة_صفحة_${padded}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      showToast(`تم تنزيل صفحة المصحف رقم ${pageNum} بنجاح`);
    } catch {
      showToast('تعذر تنزيل الصورة، يرجى التحقق من اتصال الإنترنت');
    }
  };

  const handleCacheJuzPages = async (juzNum: number) => {
    if (isCachingJuz) return;
    setIsCachingJuz(true);
    try {
      showToast(`جاري حفظ صفحات الجزء ${juzNum} للقراءة دون إنترنت...`);
      const startPage = (juzNum - 1) * 20 + 1;
      const endPage = Math.min(604, juzNum * 20);
      if ('caches' in window) {
        const cache = await caches.open('mushaf_pages_offline_cache_v1');
        for (let p = startPage; p <= endPage; p++) {
          const url = getCorsPageImageUrl(p);
          try {
            await cache.add(url);
          } catch {}
        }
        showToast(`تم حفظ صفحات الجزء ${juzNum} بنجاح للقراءة بدون نت`);
      } else {
        showToast('تم حفظ الصفحات في الذاكرة المؤقتة');
      }
    } catch {
      showToast('تعذر إكمال حفظ الصفحات أوفلاين');
    } finally {
      setIsCachingJuz(false);
    }
  };

  // Authentic material styling based on paper theme (pixel-baked paperHex + inkHex for zero contrast bugs)
  const getThemeStyles = () => {
    switch (paperTheme) {
      case 'sepia':
        return {
          leatherClass: 'mushaf-leather-cover',
          paperBg: 'bg-[#F5EBD6] border-[#CEBA98]',
          paperHex: '#F5EBD6',
          inkHex: '#281B0F',
          innerFrame: 'border-[#B69358]/40',
          grainClass: 'mushaf-paper-grain',
          stackClassRight: 'mushaf-stack-edge-right',
          stackClassLeft: 'mushaf-stack-edge-left',
          headerText: 'text-amber-100/95',
          subText: 'text-amber-200/85',
          pageNumColor: 'text-amber-900/80',
          cornerColor: 'text-amber-800/35',
          isDarkPaper: false,
        };
      case 'night':
        return {
          leatherClass: 'mushaf-leather-cover-night',
          paperBg: 'bg-[#0E1F18] border-[#2C5544]',
          paperHex: '#0E1F18',
          inkHex: nightInkTone === 'pure' ? '#FFFFFF' : '#FBF2DC',
          innerFrame: 'border-[#E6BA56]/35',
          grainClass: 'mushaf-paper-grain-night',
          stackClassRight: 'mushaf-stack-edge-night',
          stackClassLeft: 'mushaf-stack-edge-night',
          headerText: 'text-[#FAF5E8]',
          subText: 'text-[#D8E6DF]',
          pageNumColor: 'text-[#F5D37B]',
          cornerColor: 'text-[#E6BA56]/60',
          isDarkPaper: true,
        };
      case 'emerald':
        return {
          leatherClass: 'mushaf-leather-cover-emerald',
          paperBg: 'bg-[#EEF5F0] border-[#BBD2C1]',
          paperHex: '#EEF5F0',
          inkHex: '#09241B',
          innerFrame: 'border-emerald-700/30',
          grainClass: 'mushaf-paper-grain',
          stackClassRight: 'mushaf-stack-edge-right',
          stackClassLeft: 'mushaf-stack-edge-left',
          headerText: 'text-emerald-100',
          subText: 'text-emerald-200/85',
          pageNumColor: 'text-emerald-900/80',
          cornerColor: 'text-emerald-800/35',
          isDarkPaper: false,
        };
      default: // classic Royal Madinah Parchment
        return {
          leatherClass: 'mushaf-leather-cover',
          paperBg: 'bg-[#FCF9F0] border-[#D9CCB4]',
          paperHex: '#FCF9F0',
          inkHex: '#181410',
          innerFrame: 'border-[#B47B15]/35',
          grainClass: 'mushaf-paper-grain',
          stackClassRight: 'mushaf-stack-edge-right',
          stackClassLeft: 'mushaf-stack-edge-left',
          headerText: 'text-amber-100',
          subText: 'text-amber-200/85',
          pageNumColor: 'text-stone-700',
          cornerColor: 'text-amber-700/35',
          isDarkPaper: false,
        };
    }
  };

  const themeStyles = getThemeStyles();

  const handlePageCanvasLoaded = useCallback((loadedPage: number) => {
    setLoadedPages((prev) => (prev[loadedPage] ? prev : { ...prev, [loadedPage]: true }));
  }, []);

  // Dynamic 3D Transform based on corner where the user grabbed the paper
  const getLeafTransform = () => {
    if (grabZone === 'top') {
      return {
        transformOrigin: 'top right',
        transform: `rotateZ(-3.5deg) rotateY(${leafRotation}deg) skewY(-1.8deg)`,
      };
    } else if (grabZone === 'bottom') {
      return {
        transformOrigin: 'bottom right',
        transform: `rotateZ(3.5deg) rotateY(${leafRotation}deg) skewY(1.8deg)`,
      };
    }
    return {
      transformOrigin: 'right center',
      transform: `rotateY(${leafRotation}deg)`,
    };
  };

  const renderPageSheet = (
    pageNum: number,
    position: 'single' | 'right' | 'left',
    extraClass = ''
  ) => {
    const isLoaded = !!loadedPages[pageNum];
    const curveClass =
      position === 'right'
        ? 'mushaf-curve-right'
        : position === 'left'
        ? 'mushaf-curve-left'
        : 'mushaf-curve-single';
    const roundedClass =
      position === 'right'
        ? 'rounded-r-xl rounded-l-[3px]'
        : position === 'left'
        ? 'rounded-l-xl rounded-r-[3px]'
        : 'rounded-xl';

    return (
      <div
        className={`relative overflow-hidden border select-none transition-colors duration-300 ${roundedClass} ${themeStyles.paperBg} ${extraClass}`}
      >
        {/* Cotton Paper Fiber Grain Overlay (behind calligraphy so text stays luminous) */}
        <div
          className={`pointer-events-none absolute inset-0 z-[1] ${themeStyles.grainClass}`}
        />

        {/* Authentic 3D Page Arch & Spine Gutter Lighting (behind calligraphy) */}
        <div
          className={`pointer-events-none absolute inset-0 z-[2] ${
            themeStyles.isDarkPaper ? 'mushaf-curve-night' : curveClass
          }`}
        />

        {/* Subtle Illuminated Double Hairline Margin */}
        <div
          className={`pointer-events-none absolute inset-1.5 sm:inset-2.5 rounded-lg border ${themeStyles.innerFrame} z-[8]`}
        />

        {/* Delicate Corner Rosette Flourishes */}
        <IslamicCorner
          position="top-right"
          className={`pointer-events-none absolute top-1.5 right-1.5 w-5 h-5 z-[8] ${themeStyles.cornerColor || 'text-amber-700/35'}`}
        />
        <IslamicCorner
          position="top-left"
          className={`pointer-events-none absolute top-1.5 left-1.5 w-5 h-5 z-[8] ${themeStyles.cornerColor || 'text-amber-700/35'}`}
        />
        <IslamicCorner
          position="bottom-right"
          className={`pointer-events-none absolute bottom-1.5 right-1.5 w-5 h-5 z-[8] ${themeStyles.cornerColor || 'text-amber-700/35'}`}
        />
        <IslamicCorner
          position="bottom-left"
          className={`pointer-events-none absolute bottom-1.5 left-1.5 w-5 h-5 z-[8] ${themeStyles.cornerColor || 'text-amber-700/35'}`}
        />

        {/* Loading Shimmer while High-Res Madinah Page Decodes */}
        {!isLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-[5] bg-stone-100/40 dark:bg-[#0D1C16]/70">
            <div className="w-6 h-6 border-2 border-[#E6BA56] border-t-transparent rounded-full animate-spin" />
            <span className="font-amiri text-xs text-stone-700 dark:text-[#F5EFE2]">
              جاري تجهيز صفحة {pageNum}...
            </span>
          </div>
        )}

        {/* Authentic Madinah Mushaf Calligraphic Page (Opaque pixel-baked canvas immune to Force-Dark) */}
        <div className="relative z-[15] p-2.5 sm:p-4">
          <MushafPageCanvas
            pageNum={pageNum}
            paperColor={themeStyles.paperHex}
            inkColor={themeStyles.inkHex}
            isDarkPaper={themeStyles.isDarkPaper}
            onLoaded={handlePageCanvasLoaded}
          />
        </div>

        {/* Bottom Subtle Folio Number */}
        <div
          className={`pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 z-20 font-mono text-[10px] font-bold tabular-nums px-2 py-0.5 rounded-full ${themeStyles.pageNumColor}`}
        >
          {pageNum}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={bookContainerRef}
      className={`${
        embedded ? 'w-full space-y-4' : 'max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4'
      } text-right transition-colors duration-300 select-none ${
        isFullscreen ? 'bg-[#08130E] overflow-y-auto min-h-screen px-4 py-4' : ''
      }`}
    >
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-stone-900/95 text-amber-200 text-xs font-semibold shadow-2xl backdrop-blur-md border border-amber-500/25 animate-fade-scale">
          {toastMsg}
        </div>
      )}

      {/* Surah Single-Choice Picker Modal */}
      <SurahPickerModal
        isOpen={showSurahPicker}
        onClose={() => setShowSurahPicker(false)}
        selectedSurahNumber={currentSurah.number}
        onSelectSurah={(surahNum) => {
          const s = ALL_SURAHS.find((item) => item.number === surahNum);
          if (s) {
            triggerPageTurn(s.startPage > currentPage ? 'next' : 'prev', s.startPage);
          }
        }}
      />

      {/* Juz Single-Choice Picker Modal */}
      <JuzPickerModal
        isOpen={showJuzPicker}
        onClose={() => setShowJuzPicker(false)}
        selectedJuzNumber={currentJuz}
        onSelectJuz={(juzNum: number) => {
          const startPage = (juzNum - 1) * 20 + 1;
          triggerPageTurn(startPage > currentPage ? 'next' : 'prev', startPage);
        }}
      />

      {/* Full Page and Surah PDF / Image Share Modal */}
      <AyahShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        initialMode={shareModalMode}
        pageNumber={currentPage}
        surahName={currentSurah.name}
        surahNumber={currentSurah.number}
        onNavigateToMushafPage={(pageNum) =>
          triggerPageTurn(pageNum > currentPage ? 'next' : 'prev', pageNum)
        }
      />

      {/* Focus Mode Compact Exit Strip */}
      {focusMode && (
        <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-2xl liquid-glass-nav max-w-2xl mx-auto">
          <div className="flex items-center gap-2 text-xs text-stone-700 dark:text-stone-200">
            <span className="font-amiri font-bold text-sm text-amber-900 dark:text-[#E6BA56]">
              سورة {currentSurah.name}
            </span>
            <span aria-hidden="true" className="text-stone-400">·</span>
            <span className="tabular-nums">الجزء {currentJuz}</span>
            <span aria-hidden="true" className="text-stone-400">·</span>
            <span className="font-mono tabular-nums">ص {currentPage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFocusMode(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>إظهار أدوات المصحف</span>
          </button>
        </div>
      )}

      {/* Apple Liquid Glass Unified Mushaf Toolbar */}
      {!focusMode && (
        <div className="p-3 sm:p-4 rounded-3xl liquid-glass-panel space-y-3">
          {/* Row 1: Navigation Selectors + Quick Audio + Page Jump */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Surah, Juz & Page Jump */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowSurahPicker(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/80 dark:bg-white/6 hover:border-amber-500/60 text-xs font-semibold text-stone-800 dark:text-stone-100 transition-all cursor-pointer group"
                title="تغيير السورة"
              >
                <span className="text-stone-400 dark:text-stone-400 font-normal">السورة:</span>
                <span className="font-amiri text-sm text-amber-900 dark:text-[#E6BA56] font-bold">
                  سورة {currentSurah.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-700 dark:group-hover:text-[#E6BA56]" />
              </button>

              <button
                type="button"
                onClick={() => setShowJuzPicker(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/80 dark:bg-white/6 hover:border-amber-500/60 text-xs font-semibold text-stone-800 dark:text-stone-100 transition-all cursor-pointer group"
                title="تغيير الجزء القرآني"
              >
                <span className="text-stone-400 font-normal">الجزء:</span>
                <span className="text-amber-900 dark:text-[#E6BA56] font-bold tabular-nums">
                  {currentJuz}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-700 dark:group-hover:text-[#E6BA56]" />
              </button>

              <form onSubmit={handleJumpSubmit} className="flex items-center gap-1">
                <input
                  type="number"
                  min="1"
                  max="604"
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  placeholder={`ص ${currentPage}`}
                  aria-label="الانتقال إلى رقم الصفحة"
                  className="w-16 px-2 py-1.5 text-center rounded-xl border border-stone-200/90 dark:border-white/12 bg-white/80 dark:bg-black/25 text-xs focus:outline-hidden focus:border-amber-600 font-mono tabular-nums text-stone-800 dark:text-stone-100"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-xl bg-stone-800 dark:bg-amber-600 text-white dark:text-stone-950 font-bold hover:brightness-110 cursor-pointer text-xs transition-all"
                >
                  انتقال
                </button>
              </form>

              {/* Wired Recitation Button for Current Surah */}
              <button
                type="button"
                onClick={() => {
                  playSurah(currentSurah.number);
                  showToast(`جاري تشغيل تلاوة سورة ${currentSurah.name} · ${currentReciter.name}`);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl dmda-gold-gradient hover:brightness-110 text-white text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
                title={`استماع لتلاوة سورة ${currentSurah.name} بصوت ${currentReciter.name}`}
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>تلاوة السورة</span>
              </button>
            </div>

            {/* Paper Material, Lamp, Dual Page, Zoom & Focus Controls */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Paper Texture Theme Selectors */}
              <div
                className="flex items-center gap-1 p-1 rounded-xl liquid-glass-track"
                role="group"
                aria-label="خامة ورق المصحف"
              >
                {[
                  {
                    id: 'classic' as PaperTheme,
                    label: 'كلاسيك',
                    swatch: 'bg-[#FCFBF7] border-stone-300',
                    title: 'ورق المدينة الأصيل',
                  },
                  {
                    id: 'sepia' as PaperTheme,
                    label: 'مخطوطة',
                    swatch: 'bg-[#F0E1C6] border-amber-400',
                    title: 'ورق مخطوطة سيبيا دافئ',
                  },
                  {
                    id: 'emerald' as PaperTheme,
                    label: 'روضة',
                    swatch: 'bg-[#DCECE0] border-emerald-400',
                    title: 'ورق زمردي هادئ للعين',
                  },
                  {
                    id: 'night' as PaperTheme,
                    label: 'ليلي',
                    swatch: 'bg-[#141922] border-amber-500/60',
                    title: 'وضع قراءة ليلي',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setPaperTheme(opt.id);
                    }}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                      paperTheme === opt.id
                        ? 'apple-glass-pill-active text-stone-900 dark:text-amber-200 font-bold'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                    }`}
                    title={opt.title}
                  >
                    <span className={`w-3 h-3 rounded-full border ${opt.swatch}`} />
                    <span className="hidden sm:inline">{opt.label}</span>
                  </button>
                ))}
              </div>

              {/* Night Mode Calligraphy Contrast Switcher (Ivory vs Ultra-Crisp Pure White) */}
              {paperTheme === 'night' && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setNightInkTone((prev) => {
                      const next = prev === 'ivory' ? 'pure' : 'ivory';
                      showToast(
                        next === 'pure'
                          ? 'تم التبديل إلى خط أبيض ناصع عالي التباين'
                          : 'تم التبديل إلى خط عاجي دافئ مريح للعين'
                      );
                      return next;
                    });
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-amber-400/70 dark:border-[#E6BA56]/40 bg-amber-100/90 dark:bg-[#E6BA56]/15 text-amber-950 dark:text-[#FCE7A8] text-[11px] font-bold cursor-pointer hover:bg-amber-200/80 dark:hover:bg-[#E6BA56]/25 transition-colors"
                  title="تبديل لون الخط الليلي بين العاجي الدافئ والأبيض الناصع"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full border border-stone-400 dark:border-white/50 ${
                      nightInkTone === 'pure' ? 'bg-white' : 'bg-[#FAF0D7]'
                    }`}
                  />
                  <span>{nightInkTone === 'pure' ? 'خط أبيض ناصع' : 'خط عاجي دافئ'}</span>
                </button>
              )}

              {/* Ambient Reading Lamp Toggle */}
              <button
                type="button"
                onClick={() => {
                  setReadingLamp((prev) => {
                    const next = !prev;
                    showToast(next ? 'تم تشغيل إضاءة مصباح القراءة الدافئة' : 'تم إطفاء إضاءة المصباح');
                    return next;
                  });
                }}
                className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                  readingLamp
                    ? 'bg-amber-100/90 dark:bg-amber-500/20 border-amber-400/70 dark:border-amber-500/40 text-amber-900 dark:text-[#E6BA56]'
                    : 'border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
                title={readingLamp ? 'إضاءة مصباح القراءة مفعّلة' : 'تشغيل إضاءة مصباح القراءة'}
              >
                <LampDesk className="w-3.5 h-3.5" />
              </button>

              {/* Paper Flip Sound Toggle */}
              <button
                type="button"
                onClick={() => {
                  setIsSoundEnabled(!isSoundEnabled);
                  showToast(isSoundEnabled ? 'تم كتم صوت تقليب الورق' : 'تم تفعيل صوت تقليب الورق الواقعي');
                }}
                className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                  isSoundEnabled
                    ? 'bg-amber-100/90 dark:bg-amber-500/20 border-amber-400/70 dark:border-amber-500/40 text-amber-900 dark:text-[#E6BA56]'
                    : 'border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 text-stone-500 dark:text-stone-400'
                }`}
                title={isSoundEnabled ? 'صوت تقليب الورق مفعّل' : 'تفعيل صوت تقليب الورق'}
              >
                {isSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>

              {/* Dual Page Spread Toggle on Desktop */}
              <button
                type="button"
                onClick={() => setDualPageMode(!dualPageMode)}
                className={`hidden lg:flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                  dualPageMode
                    ? 'bg-emerald-800 dark:bg-amber-500/25 border-emerald-700 dark:border-amber-500/40 text-white dark:text-amber-200 font-bold'
                    : 'border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 text-stone-700 dark:text-stone-200 hover:border-amber-400'
                }`}
                title="عرض صفحتين متقابلتين كالمصحف المفتوح"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>صفحتان</span>
              </button>

              {/* Zoom Controls */}
              <div className="flex items-center gap-0.5 p-0.5 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(80, z - 10))}
                  className="p-1.5 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
                  title="تصغير"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-[11px] font-bold text-stone-600 dark:text-stone-300 px-1 tabular-nums">
                  {zoomLevel}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(130, z + 10))}
                  className="p-1.5 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
                  title="تكبير"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Focus Mode */}
              <button
                type="button"
                onClick={() => setFocusMode(true)}
                className="p-2 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 text-stone-600 dark:text-stone-300 hover:text-amber-900 dark:hover:text-[#E6BA56] cursor-pointer transition-colors"
                title="وضع القراءة المركزة (إخفاء الأشرطة)"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>

              {/* Fullscreen */}
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-2 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 text-stone-600 dark:text-stone-300 hover:text-amber-900 dark:hover:text-[#E6BA56] cursor-pointer transition-colors"
                title="وضع ملء الشاشة للقراءة الهادئة"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              {/* Mobile Extra Tools Drawer Toggle */}
              <button
                type="button"
                onClick={() => setShowMobileTools((prev) => !prev)}
                className="sm:hidden inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-xl border border-stone-200/80 dark:border-white/15 bg-white/75 dark:bg-white/8 text-stone-700 dark:text-[#F5EFE2] text-[11px] font-bold cursor-pointer"
                aria-expanded={showMobileTools}
              >
                <span>{showMobileTools ? 'إخفاء الأدوات' : 'أدوات إضافية'}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMobileTools ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>

          {/* Row 2: Bookmarks, Dedication, Export & Offline Juz Caching (Collapsible on Mobile for Native Cleanliness) */}
          <div
            className={`${
              showMobileTools ? 'flex' : 'hidden sm:flex'
            } flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-stone-200/70 dark:border-white/10`}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleBookmarkCurrent}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  isBookmarked
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700/60 text-rose-800 dark:text-rose-200'
                    : 'border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 hover:border-amber-400 text-stone-700 dark:text-stone-200'
                }`}
                title="وضع شريط العلامة عند هذه الصفحة"
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${
                    isBookmarked ? 'fill-rose-600 text-rose-600 dark:fill-rose-400 dark:text-rose-400' : 'text-amber-700 dark:text-[#E6BA56]'
                  }`}
                />
                <span>{isBookmarked ? 'الشريط محفوظ هنا' : 'حفظ علامة'}</span>
              </button>

              {savedBookmarkPage && savedBookmarkPage !== currentPage && (
                <button
                  type="button"
                  onClick={handleResumeBookmark}
                  className="flex items-center gap-1.5 text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 border border-amber-300/80 dark:border-amber-500/35 px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer"
                  title="متابعة القراءة من العلامة المحفوظة"
                >
                  <BookMarked className="w-3.5 h-3.5" />
                  <span className="tabular-nums">متابعة من ص {savedBookmarkPage}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDedicatePageReading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 hover:border-amber-400 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:text-amber-900 dark:hover:text-[#E6BA56] transition-colors cursor-pointer"
                title="إهداء ثواب قراءة هذه الصفحة"
              >
                <Heart className="w-3.5 h-3.5 text-amber-600 dark:text-[#E6BA56]" />
                <span>إهداء ثواب الصفحة</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleCacheJuzPages(currentJuz)}
                disabled={isCachingJuz}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 hover:border-emerald-500/50 text-xs font-semibold text-stone-700 dark:text-stone-200 transition-colors cursor-pointer disabled:opacity-50"
                title={`حفظ صفحات الجزء ${currentJuz} للقراءة بدون إنترنت`}
              >
                {isCachingJuz ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                ) : (
                  <HardDrive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                <span className="hidden sm:inline">حفظ الجزء {currentJuz} أوفلاين</span>
                <span className="sm:hidden">أوفلاين</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShareModalMode('page');
                  setShowShareModal(true);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/90 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 text-xs font-semibold text-amber-900 dark:text-amber-200 transition-colors cursor-pointer"
                title="مشاركة وتصدير صفحة المصحف كصورة مؤطرة أو PDF"
              >
                <Share2 className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56]" />
                <span className="hidden sm:inline">مشاركة وتصدير</span>
                <span className="sm:hidden">مشاركة</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadPageImage(currentPage)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 hover:border-emerald-400 text-xs font-semibold text-stone-700 dark:text-stone-200 transition-colors cursor-pointer"
                title="تنزيل صورة صفحة المصحف عالية الدقة PNG"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline">صورة PNG</span>
                <span className="sm:hidden">PNG</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShareModalMode('fullQuran');
                  setShowShareModal(true);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-stone-200/80 dark:border-white/12 bg-white/70 dark:bg-white/5 hover:border-amber-400 text-xs font-semibold text-stone-700 dark:text-stone-200 transition-colors cursor-pointer"
                title="تنزيل المصحف كاملاً كملف PDF رسمي أو حسب الأجزاء"
              >
                <Download className="w-3.5 h-3.5 text-amber-700 dark:text-[#E6BA56]" />
                <span className="hidden sm:inline">المصحف PDF</span>
                <span className="sm:hidden">PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          PHYSICAL ILLUMINATED MUSHAF DESK & HARDCOVER LEATHER BINDING VIEWPORT
          ==================================================================== */}
      <div
        ref={pageContainerRef}
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          handleDragStart(e.clientX, e.clientY);
        }}
        onMouseMove={(e) => {
          if (isDragging) handleDragMove(e.clientX, e.clientY);
        }}
        onMouseUp={() => {
          if (isDragging) handleDragEnd();
        }}
        onMouseLeave={() => {
          if (isDragging) handleDragEnd();
        }}
        onTouchStart={(e) => handleDragStart(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={(e) => handleDragMove(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={handleDragEnd}
        className={`relative p-3 sm:p-7 lg:p-9 rounded-[2rem] mushaf-desk-surface mushaf-gold-tooling flex flex-col items-center justify-center overflow-hidden transition-all duration-300 cursor-grab active:cursor-grabbing select-none ${themeStyles.leatherClass}`}
      >
        {/* Warm Overhead Study Lamp Glow (non-darkening aura in night mode) */}
        {readingLamp && (
          <div
            className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-500 ${
              themeStyles.isDarkPaper ? 'mushaf-reading-lamp-night' : 'mushaf-reading-lamp'
            }`}
          />
        )}

        {/* Tactile Crimson & Gold Silk Hanging Bookmark Ribbon */}
        {isBookmarked && (
          <div
            className="absolute top-0 right-10 sm:right-20 z-30 flex flex-col items-center pointer-events-none drop-shadow-xl animate-fade-scale"
            title="الشريط الحريري للعلامة المحفوظة"
          >
            <div className="w-7 sm:w-8 h-14 sm:h-20 bg-gradient-to-b from-rose-900 via-rose-800 to-rose-950 border-x border-amber-400/50 shadow-lg flex flex-col items-center justify-end pb-2.5">
              <div className="w-full h-px bg-amber-300/40 mb-1.5" />
              <Star8Rosette className="w-3.5 h-3.5 text-amber-300" />
            </div>
            <div className="w-0 h-0 border-l-[14px] sm:border-l-[16px] border-l-transparent border-r-[14px] sm:border-r-[16px] border-r-transparent border-t-[11px] sm:border-t-[13px] border-t-rose-950" />
          </div>
        )}

        {/* Subtle Corner Turn Hotspots (Left for Next, Right for Prev) */}
        <button
          type="button"
          onClick={() => handleNextPage('top')}
          disabled={currentPage >= 604}
          className="absolute top-14 left-3 sm:left-5 z-30 w-9 h-9 rounded-full bg-amber-400/10 hover:bg-amber-400/25 text-amber-200/80 hover:text-amber-100 border border-amber-300/15 opacity-55 hover:opacity-100 transition-all flex items-center justify-center cursor-pointer disabled:opacity-0"
          title="ثني الصفحة من الركن العلوي الأيسر (الصفحة التالية)"
          aria-label="الصفحة التالية من الركن العلوي"
        >
          <span className="text-xs font-bold">↖</span>
        </button>

        <button
          type="button"
          onClick={() => handleNextPage('bottom')}
          disabled={currentPage >= 604}
          className="absolute bottom-24 left-3 sm:left-5 z-30 w-9 h-9 rounded-full bg-amber-400/10 hover:bg-amber-400/25 text-amber-200/80 hover:text-amber-100 border border-amber-300/15 opacity-55 hover:opacity-100 transition-all flex items-center justify-center cursor-pointer disabled:opacity-0"
          title="ثني الصفحة من الركن السفلي الأيسر (الصفحة التالية)"
          aria-label="الصفحة التالية من الركن السفلي"
        >
          <span className="text-xs font-bold">↙</span>
        </button>

        <button
          type="button"
          onClick={() => handlePrevPage('top')}
          disabled={currentPage <= 1}
          className="absolute top-14 right-3 sm:right-5 z-30 w-9 h-9 rounded-full bg-amber-400/10 hover:bg-amber-400/25 text-amber-200/80 hover:text-amber-100 border border-amber-300/15 opacity-55 hover:opacity-100 transition-all flex items-center justify-center cursor-pointer disabled:opacity-0"
          title="ثني الصفحة من الركن العلوي الأيمن (الصفحة السابقة)"
          aria-label="الصفحة السابقة من الركن العلوي"
        >
          <span className="text-xs font-bold">↗</span>
        </button>

        <button
          type="button"
          onClick={() => handlePrevPage('bottom')}
          disabled={currentPage <= 1}
          className="absolute bottom-24 right-3 sm:right-5 z-30 w-9 h-9 rounded-full bg-amber-400/10 hover:bg-amber-400/25 text-amber-200/80 hover:text-amber-100 border border-amber-300/15 opacity-55 hover:opacity-100 transition-all flex items-center justify-center cursor-pointer disabled:opacity-0"
          title="ثني الصفحة من الركن السفلي الأيمن (الصفحة السابقة)"
          aria-label="الصفحة السابقة من الركن السفلي"
        >
          <span className="text-xs font-bold">↘</span>
        </button>

        {/* Floating Side Glass Navigation Orbs for Desktop & Tablet */}
        <button
          type="button"
          onClick={() => handlePrevPage('center')}
          disabled={currentPage <= 1}
          className="hidden sm:flex absolute right-3 lg:right-6 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-2xl liquid-glass-hud text-amber-100 hover:text-[#E6BA56] items-center justify-center transition-all hover:scale-105 active:scale-95 disabled:opacity-20 disabled:pointer-events-none cursor-pointer group"
          title="الصفحة السابقة (السهم الأيمن →)"
          aria-label="الصفحة السابقة"
        >
          <ChevronRight className="w-6 h-6 transition-transform group-hover:translate-x-0.5" />
        </button>

        <button
          type="button"
          onClick={() => handleNextPage('center')}
          disabled={currentPage >= 604}
          className="hidden sm:flex absolute left-3 lg:left-6 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-2xl liquid-glass-hud text-amber-100 hover:text-[#E6BA56] items-center justify-center transition-all hover:scale-105 active:scale-95 disabled:opacity-20 disabled:pointer-events-none cursor-pointer group"
          title="الصفحة التالية (السهم الأيسر ←)"
          aria-label="الصفحة التالية"
        >
          <ChevronLeft className="w-6 h-6 transition-transform group-hover:-translate-x-0.5" />
        </button>

        {/* Illuminated Gilded Running Header inside the Hardcover Desk */}
        <div className="w-full max-w-4xl flex items-center justify-between text-xs sm:text-sm font-amiri font-bold px-3 sm:px-5 py-2.5 border-b border-amber-400/20 mb-4 select-none relative z-20">
          <div className="flex items-center gap-2">
            <span className={themeStyles.headerText}>الجزء {currentJuz}</span>
            <span aria-hidden="true" className="text-amber-400/40">·</span>
            <span className={`font-sans text-[11px] font-medium tabular-nums ${themeStyles.subText}`}>
              الحزب {currentHizb}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-amber-200/80 font-sans text-xs">
            <Star8Rosette className="w-3.5 h-3.5 text-[#E6BA56]" />
            <span>مصحف المدينة النبوية الشريفة</span>
            <Star8Rosette className="w-3.5 h-3.5 text-[#E6BA56]" />
          </div>

          <div className="flex items-center gap-2">
            <span className={themeStyles.headerText}>سورة {currentSurah.name}</span>
            <span className={`text-xs font-sans font-normal hidden sm:inline ${themeStyles.subText}`}>
              ({currentSurah.revelationArabic})
            </span>
          </div>
        </div>

        {/* 3D PHYSICAL BOOK BLOCK WITH DYNAMIC STACKED FORE-EDGES & SPINE GUTTER */}
        <div
          className={`${
            isFlipping || isDragging ? 'mushaf-perspective ' : ''
          }relative flex items-stretch justify-center transition-transform duration-200 z-20 max-w-full`}
          style={
            zoomLevel !== 100
              ? {
                  transform: `scale(${zoomLevel / 100})`,
                  transformOrigin: 'top center',
                }
              : undefined
          }
        >
          {/* Right Physical Page Stack Fore-Edge (grows thicker as you advance toward page 604) */}
          <div
            aria-hidden="true"
            className={`hidden sm:block shrink-0 my-2.5 rounded-r-md transition-all duration-300 ${themeStyles.stackClassRight}`}
            style={{ width: `${rightStackWidth}px` }}
          />

          {/* DUAL PAGE OPEN SPREAD MODE */}
          {dualPageMode ? (
            <div className="relative flex items-stretch justify-center shadow-[0_24px_60px_-10px_rgba(0,0,0,0.65)] rounded-xl">
              {/* Right Page (Odd Page) */}
              <div className="w-[435px] xl:w-[465px]">
                {renderPageSheet(spreadRightPage, 'right', 'h-full')}
              </div>

              {/* Authentic Stitched Concave Center Spine Gutter */}
              <div
                aria-hidden="true"
                className="w-6 -mx-3 z-20 pointer-events-none mushaf-center-gutter self-stretch"
              />

              {/* Left Page (Even Page) */}
              <div className="w-[435px] xl:w-[465px]">
                {renderPageSheet(spreadLeftPage, 'left', 'h-full')}
              </div>
            </div>
          ) : (
            /* SINGLE PAGE REALISTIC BOOK BED + 3D TURNING LEAF */
            <div className="relative w-full max-w-[515px] shadow-[0_26px_64px_-12px_rgba(0,0,0,0.68)] rounded-xl">
              {/* Underneath Target Page (Ready at 0ms) */}
              {renderPageSheet(isFlipping ? targetPage : currentPage, 'single')}

              {/* Turning 3D Paper Leaf with Realistic Curl Specular Light & Spine Shadow */}
              {(isFlipping || isDragging) && (
                <div
                  className={`mushaf-page-leaf absolute inset-0 rounded-xl shadow-2xl overflow-hidden border select-none z-20 ${
                    isDragging ? 'transition-none' : 'transition-transform duration-300 ease-out'
                  } ${themeStyles.paperBg}`}
                  style={getLeafTransform()}
                >
                  <div
                    className={`pointer-events-none absolute inset-0 z-[1] ${themeStyles.grainClass}`}
                  />
                  <div className="relative z-[15] p-2.5 sm:p-4">
                    <MushafPageCanvas
                      pageNum={currentPage}
                      paperColor={themeStyles.paperHex}
                      inkColor={themeStyles.inkHex}
                      isDarkPaper={themeStyles.isDarkPaper}
                    />
                  </div>

                  {/* Moving Paper Crease & Curl Specular Shading */}
                  <div
                    className="mushaf-page-curl-shadow absolute inset-0 pointer-events-none transition-opacity z-20"
                    style={{
                      opacity: Math.min(1, Math.abs(leafRotation) / 85),
                    }}
                  />

                  {/* Spine Hinge Shadow */}
                  <div className="mushaf-spine-shadow absolute inset-y-0 right-0 w-9 pointer-events-none z-20" />
                </div>
              )}
            </div>
          )}

          {/* Left Physical Page Stack Fore-Edge (thickest at page 1, thins toward page 604) */}
          <div
            aria-hidden="true"
            className={`hidden sm:block shrink-0 my-2.5 rounded-l-md transition-all duration-300 ${themeStyles.stackClassLeft}`}
            style={{ width: `${leftStackWidth}px` }}
          />
        </div>

        {/* Interactive Page Scrubber & Reading Progress Rail */}
        <div className="w-full max-w-4xl pt-5 mt-5 border-t border-amber-400/20 px-2 sm:px-4 space-y-4 relative z-20">
          {/* Tactile Scrubber Slider (1 to 604) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-amber-200/80 font-sans">
              <span className="tabular-nums">
                {scrubPage !== null
                  ? `معاينة: صفحة ${scrubPage} · سورة ${currentSurah.name} (الجزء ${currentJuz})`
                  : `تقدم الختمة في المصحف: ${khatmahPercent}%`}
              </span>
              <span className="font-mono tabular-nums text-amber-200/70">
                1 — 604
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={604}
              value={activeDisplayPage}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onChange={(e) => setScrubPage(Number(e.target.value))}
              onMouseUp={() => {
                if (scrubPage !== null) {
                  triggerPageTurn(scrubPage > currentPage ? 'next' : 'prev', scrubPage);
                  setScrubPage(null);
                }
              }}
              onTouchEnd={() => {
                if (scrubPage !== null) {
                  triggerPageTurn(scrubPage > currentPage ? 'next' : 'prev', scrubPage);
                  setScrubPage(null);
                }
              }}
              aria-label="شريط التنقل السريع بين صفحات المصحف"
              className="w-full h-1.5 bg-white/15 rounded-full accent-[#E6BA56] cursor-pointer"
            />
          </div>

          {/* Bottom Previous / Current Folio / Next Buttons */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handlePrevPage('center')}
              disabled={currentPage <= 1}
              className="flex items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2.5 rounded-xl bg-white/10 hover:bg-white/18 disabled:opacity-25 disabled:pointer-events-none text-amber-50 text-xs sm:text-sm font-bold border border-white/15 transition-all cursor-pointer active:scale-95"
              title="الانتقال إلى الصفحة السابقة (السهم الأيمن →)"
            >
              <ChevronRight className="w-4 h-4" />
              <span>الصفحة السابقة</span>
            </button>

            <div className="flex flex-col items-center text-center">
              <span className="font-mono text-sm sm:text-base font-bold text-[#E6BA56] tabular-nums">
                صفحة {currentPage} <span className="text-amber-200/50 font-normal">من 604</span>
              </span>
              <span className="text-[11px] text-amber-100/60 mt-0.5 hidden sm:inline">
                اسحب الصفحة لليمين للتقدم، أو استخدم الأسهم للتقليب
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleNextPage('center')}
              disabled={currentPage >= 604}
              className="flex items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2.5 rounded-xl dmda-gold-gradient hover:brightness-110 disabled:opacity-25 disabled:pointer-events-none text-white text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-lg active:scale-95"
              title="الانتقال إلى الصفحة التالية (السهم الأيسر ←)"
            >
              <span>الصفحة التالية</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
