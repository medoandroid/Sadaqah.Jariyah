/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AudioProvider, useAudio } from './context/AudioContext';
import { ThemeProvider } from './context/ThemeContext';
import { storageService } from './services/storageService';
import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { Footer } from './components/Footer';
import { SearchModal } from './components/SearchModal';
import { DedicationModal } from './components/DedicationModal';
import { UserProfileModal } from './components/UserProfileModal';
import { IslamicHeaderBar } from './components/IslamicHeaderBar';
import { OfflineStatusBanner } from './components/OfflineStatusBanner';
import { OfflineQuranModal } from './components/OfflineQuranModal';
import { PrayerTimesModal } from './components/PrayerTimesModal';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { EgyptianCompanionModal } from './components/EgyptianCompanionModal';
import { FloatingSebhaWidget } from './components/FloatingSebhaWidget';
import { FloatingSebhaInfoModal } from './components/FloatingSebhaInfoModal';
import { NotificationSettingsModal, NotificationsHubTab } from './components/NotificationSettingsModal';
import { floatingSebhaService } from './services/floatingSebhaService';
import { notificationService } from './services/notificationService';
import { prayerTimesService } from './services/prayerTimesService';
import { backgroundNotificationBridge } from './services/backgroundNotificationBridge';
import { metricsService } from './services/metricsService';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sparkles } from 'lucide-react';

// Home Page loaded eagerly for instant initial rendering
import { HomePage } from './pages/HomePage';

// Secondary pages lazy-loaded to cut initial JS bundle size and maximize loading speed
const QuranPage = lazy(() => import('./pages/QuranPage').then(m => ({ default: m.QuranPage })));
const RecitationsPage = lazy(() => import('./pages/RecitationsPage').then(m => ({ default: m.RecitationsPage })));
const DuasPage = lazy(() => import('./pages/DuasPage').then(m => ({ default: m.DuasPage })));
const PersonalDuaPage = lazy(() => import('./pages/PersonalDuaPage').then(m => ({ default: m.PersonalDuaPage })));
const AdhkarPage = lazy(() => import('./pages/AdhkarPage').then(m => ({ default: m.AdhkarPage })));
const TasbeehPage = lazy(() => import('./pages/TasbeehPage').then(m => ({ default: m.TasbeehPage })));
const PersonsPage = lazy(() => import('./pages/PersonsPage').then(m => ({ default: m.PersonsPage })));
const DedicationsPage = lazy(() => import('./pages/DedicationsPage').then(m => ({ default: m.DedicationsPage })));
const KhatmahPage = lazy(() => import('./pages/KhatmahPage').then(m => ({ default: m.KhatmahPage })));
const AsmaAlHusnaPage = lazy(() => import('./pages/AsmaAlHusnaPage').then(m => ({ default: m.AsmaAlHusnaPage })));
const RuqyahPage = lazy(() => import('./pages/RuqyahPage').then(m => ({ default: m.RuqyahPage })));
const HadithPage = lazy(() => import('./pages/HadithPage').then(m => ({ default: m.HadithPage })));
const PrayerTimesPage = lazy(() => import('./pages/PrayerTimesPage').then(m => ({ default: m.PrayerTimesPage })));
const HaramainLivePage = lazy(() => import('./pages/HaramainLivePage').then(m => ({ default: m.HaramainLivePage })));
const OwnerSadaqahPage = lazy(() => import('./pages/OwnerSadaqahPage').then(m => ({ default: m.OwnerSadaqahPage })));

import { SplashScreen } from './components/SplashScreen';
import { userStateService } from './services/userStateService';

function PageLoadingFallback() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-150">
      <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/50 flex items-center justify-center text-amber-800 dark:text-amber-300 mb-3 animate-spin">
        <Sparkles className="w-6 h-6" />
      </div>
      <p className="font-amiri text-lg font-bold text-stone-800 dark:text-stone-200">
        جاري فتح الصفحة المباركة...
      </p>
      <span className="text-xs text-stone-400 dark:text-stone-500 mt-1 font-amiri">
        بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
      </span>
    </div>
  );
}

function AppContent() {
  const { isPlayerVisible, currentSurah, currentRadio, currentTafsir } = useAudio();
  const isAudioActive = isPlayerVisible && (!!currentSurah || !!currentRadio || !!currentTafsir);

  const [initialState] = useState(() => userStateService.getInitialState());

  const [activeTab, setActiveTab] = useState<string>(() =>
    initialState.activeTab === 'mushaf' ? 'quran' : initialState.activeTab
  );
  const [quranSubMode, setQuranSubMode] = useState<'text' | 'mushaf'>(() =>
    initialState.activeTab === 'mushaf' ? 'mushaf' : (storageService.getString('quran_sub_mode', 'text') === 'mushaf' ? 'mushaf' : 'text')
  );
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(initialState.selectedSurahNumber);
  const [selectedMushafPage, setSelectedMushafPage] = useState<number>(initialState.selectedMushafPage);
  const [selectedPersonId, setSelectedPersonId] = useState<string>(initialState.selectedPersonId);

  const handleSetActiveTab = (tabId: string) => {
    if (tabId === 'mushaf') {
      setQuranSubMode('mushaf');
      storageService.setString('quran_sub_mode', 'mushaf');
      setActiveTab('quran');
      return;
    }
    setActiveTab(tabId);
  };
  
  // Modals state
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isDedicationOpen, setIsDedicationOpen] = useState<boolean>(false);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [isOfflineModalOpen, setIsOfflineModalOpen] = useState<boolean>(false);
  const [isPrayerTimesOpen, setIsPrayerTimesOpen] = useState<boolean>(false);
  const [isBackupOpen, setIsBackupOpen] = useState<boolean>(false);
  const [isEgyptianCompanionOpen, setIsEgyptianCompanionOpen] = useState<boolean>(false);
  const [dedicationPersonId, setDedicationPersonId] = useState<string>('all');
  const [dedicationType, setDedicationType] = useState<'surah' | 'tasbeeh' | 'dua' | 'khatmah'>('dua');
  const [isFloatingSebhaOpen, setIsFloatingSebhaOpen] = useState<boolean>(() => floatingSebhaService.isOpen());
  const [isFloatingInfoOpen, setIsFloatingInfoOpen] = useState<boolean>(false);
  const [isNotificationsModalOpen, setIsNotificationsModalOpen] = useState<boolean>(false);
  const [notificationsInitialTab, setNotificationsInitialTab] = useState<NotificationsHubTab>('permissions');

  const openNotificationsHub = (tab: NotificationsHubTab = 'permissions') => {
    setNotificationsInitialTab(tab);
    setIsNotificationsModalOpen(true);
  };

  // Subscribe to floating sebha service updates
  useEffect(() => {
    return floatingSebhaService.subscribe((open) => {
      setIsFloatingSebhaOpen(open);
    });
  }, []);

  // Initialize background notification scheduler & Service Worker click routing
  useEffect(() => {
    const settings = notificationService.getSettings();
    if (settings.enabled && notificationService.getPermissionStatus() === 'granted') {
      notificationService.startBackgroundScheduler();
    }
    prayerTimesService.syncScheduleToBackground();

    // Handle fresh app launch from a closed-app background notification click (?tab=...&action=play_adhan)
    try {
      const params = new URLSearchParams(window.location.search);
      const deepTab = params.get('tab');
      const deepAction = params.get('action');
      if (deepTab) {
        setActiveTab(deepTab);
        userStateService.saveState({ activeTab: deepTab });
      }
      if (deepAction === 'play_adhan') {
        setTimeout(() => {
          prayerTimesService.playAdhan();
        }, 400);
      }
      if (deepTab || deepAction) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // Ignore malformed query string
    }

    // Handle notification click routing while app window is already open
    const unsubSwNav = backgroundNotificationBridge.onServiceWorkerEvent((event) => {
      if (event.type === 'NOTIFICATION_NAVIGATE') {
        if (event.tab) {
          setActiveTab(event.tab);
          userStateService.saveState({ activeTab: event.tab });
        }
        if (event.playAdhan) {
          prayerTimesService.playAdhan();
        }
      }
    });

    return () => {
      unsubSwNav();
      notificationService.stopBackgroundScheduler();
    };
  }, []);

  // Track real session visit in hidden project metrics file (.sadaqah-metrics.json)
  useEffect(() => {
    metricsService.trackSessionView();
  }, []);

  // Track Haramain live stream tab visits once per session
  useEffect(() => {
    if (activeTab !== 'haramain') return;
    try {
      const key = 'sadaqah_haramain_visit_recorded_v1';
      if (sessionStorage.getItem(key) === '1') return;
      sessionStorage.setItem(key, '1');
    } catch {
      // Proceed even if sessionStorage is unavailable
    }
    metricsService.trackEvent('haramain', 1, 'مشاهدة بث الحرمين الشريفين');
  }, [activeTab]);

  // Persist state across reloads, tab closes, and page navigation
  useEffect(() => {
    userStateService.saveState({
      activeTab,
      selectedSurahNumber,
      selectedMushafPage,
      selectedPersonId,
    });
  }, [activeTab, selectedSurahNumber, selectedMushafPage, selectedPersonId]);

  // Native mobile back button handling (closing modals first, then restoring previous tab)
  useEffect(() => {
    const isAnyModalOpen =
      isSearchOpen ||
      isDedicationOpen ||
      isProfileOpen ||
      isOfflineModalOpen ||
      isPrayerTimesOpen ||
      isBackupOpen ||
      isEgyptianCompanionOpen ||
      isFloatingInfoOpen ||
      isNotificationsModalOpen;

    const handlePopState = (e: PopStateEvent) => {
      if (isAnyModalOpen) {
        setIsSearchOpen(false);
        setIsDedicationOpen(false);
        setIsProfileOpen(false);
        setIsOfflineModalOpen(false);
        setIsPrayerTimesOpen(false);
        setIsBackupOpen(false);
        setIsEgyptianCompanionOpen(false);
        setIsFloatingInfoOpen(false);
        setIsNotificationsModalOpen(false);
        return;
      }

      if (e.state && e.state.tab) {
        setActiveTab(e.state.tab);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [
    isSearchOpen,
    isDedicationOpen,
    isProfileOpen,
    isOfflineModalOpen,
    isPrayerTimesOpen,
    isBackupOpen,
    isEgyptianCompanionOpen,
    isFloatingInfoOpen,
    isNotificationsModalOpen,
  ]);

  const navigateToTab = (tabId: string) => {
    if (tabId === activeTab) return;
    try {
      window.history.pushState({ tab: tabId }, '', window.location.pathname);
    } catch {}
    setActiveTab(tabId);
    userStateService.saveState({ activeTab: tabId });
  };

  // Scroll to top on tab switch
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  // Global Keyboard Shortcuts (Ctrl+K for search, Esc to close modals)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K or Cmd+K to toggle universal search
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
        return;
      }

      // Escape to close open modal
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setIsDedicationOpen(false);
        setIsProfileOpen(false);
        setIsOfflineModalOpen(false);
        setIsPrayerTimesOpen(false);
        setIsBackupOpen(false);
        setIsEgyptianCompanionOpen(false);
        setIsFloatingInfoOpen(false);
        setIsNotificationsModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectSurah = (surahNumber: number) => {
    setSelectedSurahNumber(surahNumber);
    setQuranSubMode('text');
    storageService.setString('quran_sub_mode', 'text');
    setActiveTab('quran');
  };

  const handleOpenMushafPage = (pageNumber: number) => {
    setSelectedMushafPage(pageNumber);
    setQuranSubMode('mushaf');
    storageService.setString('quran_sub_mode', 'mushaf');
    setActiveTab('quran');
  };

  const handleSelectPerson = (personId: string) => {
    setSelectedPersonId(personId);
    setActiveTab('persons');
  };

  const handleOpenDedication = (personId = 'all', type: 'surah' | 'tasbeeh' | 'dua' | 'khatmah' = 'dua') => {
    setDedicationPersonId(personId);
    setDedicationType(type);
    setIsDedicationOpen(true);
  };

  return (
    <div
      data-dmda-engine="v1-enterprise"
      className="min-h-screen flex flex-col overflow-x-clip bg-[#F6F4EF] dark:bg-[#050F0B] text-stone-900 dark:text-stone-100 font-sans selection:bg-amber-200/70 selection:text-stone-950 transition-colors duration-300"
    >
      
      {/* Top Date & Reminders Bar */}
      <IslamicHeaderBar
        onOpenKhatmah={() => setActiveTab('khatmah')}
        onOpenDedication={() => handleOpenDedication('all', 'dua')}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenOfflineManager={() => setIsOfflineModalOpen(true)}
        onOpenPrayerTimes={() => setIsPrayerTimesOpen(true)}
        onOpenNotifications={(tab) => openNotificationsHub(tab || 'permissions')}
        onOpenBackup={() => setIsBackupOpen(true)}
        onOpenEgyptianCompanion={() => setIsEgyptianCompanionOpen(true)}
      />

      {/* Floating Apple Liquid Glass Navigation Bar */}
      <Navbar
        activeTab={activeTab === 'quran' && quranSubMode === 'mushaf' ? 'mushaf' : activeTab}
        setActiveTab={handleSetActiveTab}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenDedication={() => handleOpenDedication('all', 'dua')}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenOfflineManager={() => setIsOfflineModalOpen(true)}
        onOpenPrayerTimes={() => setIsPrayerTimesOpen(true)}
        onOpenNotifications={(tab) => openNotificationsHub(tab || 'permissions')}
        onOpenBackup={() => setIsBackupOpen(true)}
      />

      {/* Main Body Content with Dynamic Padding & Native Smooth View Transition */}
      <main
        className={`flex-1 w-full pt-2.5 sm:pt-5 transition-all duration-300 ${
          isAudioActive ? 'pb-48 lg:pb-32' : 'pb-28 lg:pb-12'
        }`}
      >
        <div key={activeTab} className="animate-native-view">
        {activeTab === 'home' && (
          <HomePage
            setActiveTab={handleSetActiveTab}
            onOpenDedication={() => handleOpenDedication('all', 'dua')}
            onSelectPerson={handleSelectPerson}
            onSelectSurah={handleSelectSurah}
            onOpenProfile={() => setIsProfileOpen(true)}
            onOpenPrayerTimes={() => setIsPrayerTimesOpen(true)}
            onOpenBackup={() => setIsBackupOpen(true)}
            onOpenSearch={() => setIsSearchOpen(true)}
            onOpenEgyptianCompanion={() => setIsEgyptianCompanionOpen(true)}
          />
        )}

        <Suspense fallback={<PageLoadingFallback />}>
          {(activeTab === 'quran' || activeTab === 'mushaf') && (
            <QuranPage
              initialSurahNumber={selectedSurahNumber}
              initialSubMode={activeTab === 'mushaf' ? 'mushaf' : quranSubMode}
              initialMushafPage={selectedMushafPage}
              onSubModeChange={(mode) => setQuranSubMode(mode)}
              onOpenDedicationForSurah={(surahName) => handleOpenDedication('all', 'surah')}
              onOpenMushafPage={handleOpenMushafPage}
            />
          )}

          {activeTab === 'khatmah' && (
            <KhatmahPage
              onOpenSurah={handleSelectSurah}
            />
          )}

          {activeTab === 'recitations' && (
            <RecitationsPage />
          )}

          {activeTab === 'asma' && (
            <AsmaAlHusnaPage />
          )}

          {activeTab === 'duas' && (
            <DuasPage
              onOpenDedication={() => handleOpenDedication('all', 'dua')}
              onOpenProfile={() => setIsProfileOpen(true)}
            />
          )}

          {activeTab === 'personalDua' && (
            <PersonalDuaPage
              onOpenDedicationForDua={(duaTitle) => handleOpenDedication('all', 'dua')}
              onOpenProfile={() => setIsProfileOpen(true)}
            />
          )}

          {activeTab === 'adhkar' && (
            <AdhkarPage
              onOpenDedication={() => handleOpenDedication('all', 'tasbeeh')}
            />
          )}

          {activeTab === 'tasbeeh' && (
            <TasbeehPage />
          )}

          {activeTab === 'persons' && (
            <PersonsPage
              selectedPersonId={selectedPersonId}
              onOpenDedicationForPerson={(personId) => handleOpenDedication(personId, 'dua')}
              onOpenOwnerSadaqah={() => { setActiveTab('owner_sadaqah'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            />
          )}

          {activeTab === 'owner_sadaqah' && (
            <OwnerSadaqahPage
              onOpenDedication={(type) => handleOpenDedication('project_owner', type || 'dua')}
              onOpenQuran={() => { setActiveTab('quran'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              onOpenPersons={() => { setActiveTab('persons'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            />
          )}

          {activeTab === 'dedications' && (
            <DedicationsPage
              onOpenDedicationModal={() => handleOpenDedication('all', 'dua')}
            />
          )}

          {activeTab === 'ruqyah' && (
            <RuqyahPage
              onOpenDedication={() => handleOpenDedication('all', 'dua')}
            />
          )}

          {activeTab === 'hadith' && (
            <HadithPage
              onOpenDedication={() => handleOpenDedication('all', 'dua')}
            />
          )}

          {activeTab === 'prayer' && (
            <PrayerTimesPage
              onOpenNotifications={(tab) => openNotificationsHub(tab || 'permissions')}
            />
          )}

          {activeTab === 'haramain' && (
            <HaramainLivePage />
          )}
        </Suspense>
        </div>
      </main>

      {/* Floating Quranic Liquid Glass Player Island */}
      <AudioPlayerBar />

      {/* Apple Liquid Glass Scroll-to-Top Orb */}
      <ScrollToTopButton hasActiveAudio={isAudioActive} />

      {/* Mobile Bottom Thumb Navigation */}
      <MobileBottomNav
        activeTab={activeTab === 'quran' && quranSubMode === 'mushaf' ? 'mushaf' : activeTab}
        setActiveTab={handleSetActiveTab}
        onOpenNotifications={(tab) => openNotificationsHub(tab || 'permissions')}
      />

      {/* Global Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectSurah={handleSelectSurah}
        onNavigateTab={(tab) => {
          handleSetActiveTab(tab);
          setIsSearchOpen(false);
        }}
      />

      {/* Dedication Action Modal */}
      <DedicationModal
        isOpen={isDedicationOpen}
        onClose={() => setIsDedicationOpen(false)}
        preselectedPersonId={dedicationPersonId}
        preselectedType={dedicationType}
      />

      {/* Local User Profile & Personalization Modal */}
      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
      />

      {/* Offline Center & Cache Manager Modal */}
      <OfflineQuranModal
        isOpen={isOfflineModalOpen}
        onClose={() => setIsOfflineModalOpen(false)}
      />

      {/* Prayer Times & Qibla Direction Modal */}
      <PrayerTimesModal
        isOpen={isPrayerTimesOpen}
        onClose={() => setIsPrayerTimesOpen(false)}
        onOpenNotifications={(tab) => {
          setIsPrayerTimesOpen(false);
          openNotificationsHub(tab || 'permissions');
        }}
      />

      {/* Local Data Backup & Safe Restore Modal */}
      <BackupRestoreModal
        isOpen={isBackupOpen}
        onClose={() => setIsBackupOpen(false)}
      />

      {/* Egyptian Companion & Heartfelt Advice Modal */}
      <EgyptianCompanionModal
        isOpen={isEgyptianCompanionOpen}
        onClose={() => setIsEgyptianCompanionOpen(false)}
        onNavigateTab={(tab, extra) => {
          handleSetActiveTab(tab);
          if (extra?.surahNumber) {
            setSelectedSurahNumber(extra.surahNumber);
          }
        }}
      />

      {/* Floating Offline & Reconnected Toast Banner */}
      <OfflineStatusBanner
        onOpenOfflineManager={() => setIsOfflineModalOpen(true)}
      />

      {/* Floating Sebha Widget across all platform pages */}
      <FloatingSebhaWidget
        isOpen={isFloatingSebhaOpen}
        onClose={() => floatingSebhaService.setOpen(false)}
        onOpenInfoModal={() => setIsFloatingInfoOpen(true)}
      />

      {/* Unified Background Notifications Hub (Prayer Times + Periodic Dhikr) */}
      <NotificationSettingsModal
        isOpen={isNotificationsModalOpen}
        onClose={() => setIsNotificationsModalOpen(false)}
        initialTab={notificationsInitialTab}
      />

      {/* Floating Sebha & Out-of-app Capabilities Info Modal */}
      <FloatingSebhaInfoModal
        isOpen={isFloatingInfoOpen}
        onClose={() => setIsFloatingInfoOpen(false)}
        onOpenNotifications={() => {
          setIsFloatingInfoOpen(false);
          openNotificationsHub('dhikr');
        }}
      />

      {/* Site Footer */}
      <Footer
        setActiveTab={handleSetActiveTab}
        onOpenDedication={() => handleOpenDedication('all', 'dua')}
        onOpenPrayerTimes={() => setIsPrayerTimesOpen(true)}
        onOpenBackup={() => setIsBackupOpen(true)}
      />

    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AudioProvider>
          <SplashScreen />
          <AppContent />
        </AudioProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
