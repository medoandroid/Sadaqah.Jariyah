import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Tv,
  Radio,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  RefreshCw,
  Sparkles,
  MapPin,
  Clock,
  ExternalLink,
  ShieldCheck,
  Headphones,
  AlertTriangle,
  Layers,
  Minimize2,
  Check,
  Sliders,
  Activity,
  Expand,
  Heart,
  Search,
  RadioReceiver
} from 'lucide-react';
import Hls from 'hls.js';
import { mp3QuranService } from '../services/mp3QuranService';
import { MP3QRadio, MP3QLiveTV } from '../types/mp3quran';
import { useAudio } from '../context/AudioContext';
import {
  HARAMAIN_STREAMS,
  HaramainStream,
  HARAMAIN_IMAM_RADIOS,
  HaramainImamRadio
} from '../data/haramainStreams';
import { calculatePrayerTimes, PrayerTimesResult } from '../utils/prayerTimes';
import { recordDedication } from '../services/dedicationService';
import { playTasbeehBeadSound } from '../utils/soundEffects';

interface QualityOption {
  index: number; // -1 for auto
  label: string;
  resolution: string;
  bitrate?: number;
}

/** Architectural SVG Emblem for the Holy Kaaba (Makkah) */
const KaabaEmblem: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="kaaba-gold" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCE7A8" />
        <stop offset="55%" stopColor="#E6BA56" />
        <stop offset="100%" stopColor="#B47B15" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="40" height="40" rx="13" fill="#0B1F18" stroke="url(#kaaba-gold)" strokeWidth="1.4" />
    {/* Isometric Kaaba cube */}
    <path d="M24 11 L36 16.5 V32.5 L24 38 L12 32.5 V16.5 Z" fill="#171513" stroke="url(#kaaba-gold)" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M24 11 V38 M12 16.5 L24 22 L36 16.5" stroke="url(#kaaba-gold)" strokeWidth="1.1" strokeOpacity="0.6" />
    {/* Kiswah golden belt */}
    <path d="M12.5 21.5 L24 26.8 L35.5 21.5" stroke="url(#kaaba-gold)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M28.5 28.5 V34" stroke="url(#kaaba-gold)" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/** Architectural SVG Emblem for the Green Dome (Al-Masjid an-Nabawi, Madinah) */
const NabawiDomeEmblem: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="nabawi-emerald" x1="12" y1="12" x2="36" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#10B981" />
        <stop offset="60%" stopColor="#047857" />
        <stop offset="100%" stopColor="#064E3B" />
      </linearGradient>
      <linearGradient id="nabawi-gold" x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCE7A8" />
        <stop offset="100%" stopColor="#C1861B" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="40" height="40" rx="13" fill="#072219" stroke="url(#nabawi-gold)" strokeWidth="1.4" />
    {/* Spire & Crescent */}
    <path d="M24 9.5 V14" stroke="url(#nabawi-gold)" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="24" cy="9" r="1.4" fill="#FCE7A8" />
    {/* Iconic Green Dome */}
    <path d="M13 29 C13 21.5 18 15.5 24 14 C30 15.5 35 21.5 35 29 Z" fill="url(#nabawi-emerald)" stroke="url(#nabawi-gold)" strokeWidth="1.35" strokeLinejoin="round" />
    {/* Colonnade Arches */}
    <rect x="11" y="29" width="26" height="8" rx="1.5" fill="#0A2B20" stroke="url(#nabawi-gold)" strokeWidth="1.2" />
    <path d="M16 37 V32.5 C16 31.4 17 30.8 18 30.8 C19 30.8 20 31.4 20 32.5 V37 M22 37 V32.5 C22 31.4 23 30.8 24 30.8 C25 30.8 26 31.4 26 32.5 V37 M28 37 V32.5 C28 31.4 29 30.8 30 30.8 C31 30.8 32 31.4 32 32.5 V37" stroke="url(#nabawi-gold)" strokeWidth="1.1" />
  </svg>
);

const LIVE_DHIKR_CHIPS = [
  { id: 'subhan', text: 'سبحان الله وبحمده' },
  { id: 'salawat', text: 'اللهم صلِّ وسلم على نبينا محمد' },
  { id: 'istighfar', text: 'أستغفر الله العظيم وأتوب إليه' },
  { id: 'dua_family', text: 'اللهم ارحم أمواتنا وأموات المسلمين' },
];

export const HaramainLivePage: React.FC = () => {
  const { playRadio, isPlaying: isGlobalAudioPlaying, currentRadio } = useAudio();

  // Selected Sanctuary & Medium
  const [selectedSanctuary, setSelectedSanctuary] = useState<'makkah' | 'madinah'>('makkah');
  const [activeMedium, setActiveMedium] = useState<'video' | 'audio'>('video');

  // Stream source state: 0..N = HLS mirrors (including dynamic MP3Quran API mirror), or YouTube fallback
  const [activeSourceIndex, setActiveSourceIndex] = useState<number>(0);
  const [useYoutubeFallback, setUseYoutubeFallback] = useState<boolean>(false);
  const [apiLiveChannels, setApiLiveChannels] = useState<MP3QLiveTV[]>([]);

  // Video player & live-edge state
  const [isVideoLoading, setIsVideoLoading] = useState<boolean>(true);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(true);
  const [liveLatencySec, setLiveLatencySec] = useState<number>(0);

  // Persistent volume & mute state
  const [volume, setVolume] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('sadaqah_stream_volume');
      return saved ? parseFloat(saved) : 0.9;
    } catch {
      return 0.9;
    }
  });

  const [isMuted, setIsMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sadaqah_stream_muted') === 'true';
    } catch {
      return false;
    }
  });

  const [showUnmuteHint, setShowUnmuteHint] = useState<boolean>(false);
  const [isTheaterMode, setIsTheaterMode] = useState<boolean>(false);
  const [isPiPActive, setIsPiPActive] = useState<boolean>(false);
  const [reconnectCountdown, setReconnectCountdown] = useState<number | null>(null);

  // Quality selector state
  const [qualityLevels, setQualityLevels] = useState<QualityOption[]>([
    { index: -1, label: 'تلقائي ذكي (Auto)', resolution: 'تلقائي' },
  ]);
  const [selectedQualityIndex, setSelectedQualityIndex] = useState<number>(-1);
  const [showQualityMenu, setShowQualityMenu] = useState<boolean>(false);

  // Live Stream Diagnostics
  const [streamBitrate, setStreamBitrate] = useState<string>('تلقائي');
  const [streamResolution, setStreamResolution] = useState<string>('HD 720p');
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false);

  // Additional general Islamic radios from MP3Quran API
  const [generalRadios, setGeneralRadios] = useState<MP3QRadio[]>([]);
  const [radioSearch, setRadioSearch] = useState<string>('');

  // Live Clock & Prayer Times at Holy Mosques
  const [makkahTimeStr, setMakkahTimeStr] = useState<string>('');
  const [sanctuaryPrayerTimes, setSanctuaryPrayerTimes] = useState<PrayerTimesResult | null>(null);

  // Spiritual Companion Counter while watching
  const [liveDhikrCount, setLiveDhikrCount] = useState<number>(0);
  const [dhikrToast, setDhikrToast] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const recoveryAttemptRef = useRef<number>(0);

  // Current active sanctuary config
  const activeStream: HaramainStream = useMemo(() => {
    return HARAMAIN_STREAMS.find((s) => s.slug === selectedSanctuary) || HARAMAIN_STREAMS[0];
  }, [selectedSanctuary]);

  // Merge verified static mirrors with any dynamic live-tv URL from MP3Quran API
  const streamUrls = useMemo(() => {
    const urls = [activeStream.primaryStreamUrl, ...activeStream.backupStreamUrls];
    const apiMatch = apiLiveChannels.find((c) => c.id === activeStream.id);
    if (apiMatch?.url && !urls.includes(apiMatch.url)) {
      urls.push(apiMatch.url);
    }
    return urls;
  }, [activeStream, apiLiveChannels]);

  // Imams of the active sanctuary
  const activeSanctuaryRadios: HaramainImamRadio[] = useMemo(() => {
    return HARAMAIN_IMAM_RADIOS.filter((r) => r.mosque === selectedSanctuary);
  }, [selectedSanctuary]);

  const filteredGeneralRadios = useMemo(() => {
    const q = radioSearch.trim().toLowerCase();
    const list = q
      ? generalRadios.filter((r) => r.name.toLowerCase().includes(q))
      : generalRadios.slice(0, 12);
    return list;
  }, [generalRadios, radioSearch]);

  // Compute live AST time (Makkah/Madinah UTC+3) and Umm Al-Qura prayer times
  useEffect(() => {
    const updateTimes = () => {
      const now = new Date();
      const options: Intl.DateTimeFormatOptions = {
        timeZone: 'Asia/Riyadh',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      };
      setMakkahTimeStr(new Intl.DateTimeFormat('ar-SA', options).format(now));

      const pt = calculatePrayerTimes(
        now,
        activeStream.coordinates.lat,
        activeStream.coordinates.lng,
        3,
        4,
        activeStream.city,
        activeStream.country
      );
      setSanctuaryPrayerTimes(pt);
    };

    updateTimes();
    const timer = setInterval(updateTimes, 1000);
    return () => clearInterval(timer);
  }, [activeStream]);

  // Fetch MP3Quran API Live TV endpoints & Radio directory
  useEffect(() => {
    let isMounted = true;
    mp3QuranService
      .getLiveTV('ar')
      .then((channels) => {
        if (isMounted && channels.length > 0) setApiLiveChannels(channels);
      })
      .catch(() => {});

    mp3QuranService
      .getRadios('ar')
      .then((radios) => {
        if (isMounted) setGeneralRadios(radios);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  // Measure live-edge latency every 2 seconds
  useEffect(() => {
    if (activeMedium !== 'video' || useYoutubeFallback) return;
    const interval = setInterval(() => {
      const video = videoRef.current;
      const hls = hlsRef.current;
      if (!video || video.readyState < 2) return;

      if (hls && typeof hls.latency === 'number' && !Number.isNaN(hls.latency)) {
        setLiveLatencySec(Math.max(0, Math.round(hls.latency)));
      } else if (video.seekable && video.seekable.length > 0) {
        const edge = video.seekable.end(video.seekable.length - 1);
        setLiveLatencySec(Math.max(0, Math.round(edge - video.currentTime)));
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [activeMedium, useYoutubeFallback]);

  const handleSelectSanctuary = (sanctuary: 'makkah' | 'madinah') => {
    if (sanctuary === selectedSanctuary) return;
    setSelectedSanctuary(sanctuary);
    setActiveSourceIndex(0);
    setUseYoutubeFallback(false);
    setVideoError(null);
    setLiveLatencySec(0);
    recoveryAttemptRef.current = 0;
    if (reconnectTimerRef.current) {
      clearInterval(reconnectTimerRef.current);
      setReconnectCountdown(null);
    }
  };

  // Auto-recovery handler cycling through all available HLS mirrors cleanly
  const handleAutoRecovery = useCallback(() => {
    recoveryAttemptRef.current += 1;
    if (activeSourceIndex < streamUrls.length - 1) {
      setActiveSourceIndex((prev) => prev + 1);
    } else {
      let count = 5;
      setReconnectCountdown(count);
      if (reconnectTimerRef.current) clearInterval(reconnectTimerRef.current);
      reconnectTimerRef.current = setInterval(() => {
        count -= 1;
        if (count <= 0) {
          if (reconnectTimerRef.current) clearInterval(reconnectTimerRef.current);
          setReconnectCountdown(null);
          setActiveSourceIndex(0);
        } else {
          setReconnectCountdown(count);
        }
      }, 1000);
    }
  }, [activeSourceIndex, streamUrls.length]);

  // Setup low-latency HLS stream with non-blocking buffering listeners
  useEffect(() => {
    if (activeMedium !== 'video' || useYoutubeFallback) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    setVideoError(null);
    setIsVideoLoading(true);
    setIsBuffering(false);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => {
      setIsBuffering(false);
      setIsVideoLoading(false);
      setIsVideoPlaying(true);
    };
    const onPause = () => setIsVideoPlaying(false);

    video.addEventListener('waiting', onWaiting);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('pause', onPause);

    const currentUrl = streamUrls[activeSourceIndex] || streamUrls[0];

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 18,
        maxBufferLength: 10,
        maxMaxBufferLength: 18,
        maxBufferSize: 32 * 1000 * 1000,
        liveSyncDurationCount: 2,
        liveMaxLatencyDurationCount: 5,
        liveDurationInfinity: true,
        manifestLoadingTimeOut: 9000,
        manifestLoadingMaxRetry: 4,
        levelLoadingTimeOut: 9000,
        fragLoadingTimeOut: 12000,
        startFragPrefetch: true,
        testBandwidth: true,
      });
      hlsRef.current = hls;

      hls.loadSource(currentUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        setIsVideoLoading(false);
        setVideoError(null);

        if (data?.levels && data.levels.length > 0) {
          const parsedLevels: QualityOption[] = [
            { index: -1, label: 'تلقائي ذكي (Auto)', resolution: 'تلقائي' },
            ...data.levels.map((lvl, idx) => ({
              index: idx,
              label: `${lvl.height ? `${lvl.height}p` : `جودة ${idx + 1}`}${
                lvl.bitrate ? ` · ${Math.round(lvl.bitrate / 1000)}k` : ''
              }`,
              resolution: lvl.height ? `${lvl.height}p` : 'HD',
              bitrate: lvl.bitrate,
            })),
          ];
          setQualityLevels(parsedLevels);
          const firstLvl = data.levels[data.levels.length - 1] || data.levels[0];
          if (firstLvl?.height) {
            setStreamResolution(`${firstLvl.width || 1280}x${firstLvl.height}`);
          }
          if (firstLvl?.bitrate) {
            setStreamBitrate(`${Math.round(firstLvl.bitrate / 1000)} kbps`);
          }
        }

        video.volume = volume;
        video.muted = isMuted;

        video
          .play()
          .then(() => {
            setIsVideoPlaying(true);
            setIsVideoLoading(false);
            if (!isMuted) setShowUnmuteHint(false);
          })
          .catch((err) => {
            if (err.name === 'NotAllowedError') {
              video.muted = true;
              setIsMuted(true);
              setShowUnmuteHint(true);
              video
                .play()
                .then(() => setIsVideoPlaying(true))
                .catch(() => setIsVideoPlaying(false));
            } else {
              setIsVideoPlaying(false);
            }
          });
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (_evt, data) => {
        const lvl = hls.levels[data.level];
        if (lvl) {
          if (lvl.height) setStreamResolution(`${lvl.width}x${lvl.height}`);
          if (lvl.bitrate) setStreamBitrate(`${Math.round(lvl.bitrate / 1000)} kbps`);
        }
      });

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              if (recoveryAttemptRef.current === 0) {
                recoveryAttemptRef.current = 1;
                hls.startLoad();
              } else {
                setVideoError('انقطع تدفق الخادم الفضائي، جاري التبديل للمصدر الاحتياطي تلقائياً...');
                handleAutoRecovery();
              }
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              setVideoError('تعذر استقبال الإشارة الفضائية، جاري التحويل للمصدر البديل...');
              handleAutoRecovery();
              break;
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = currentUrl;
      video.volume = volume;
      video.muted = isMuted;

      const onLoaded = () => {
        setIsVideoLoading(false);
        setVideoError(null);
        video
          .play()
          .then(() => {
            setIsVideoPlaying(true);
            if (!isMuted) setShowUnmuteHint(false);
          })
          .catch((err) => {
            if (err.name === 'NotAllowedError') {
              video.muted = true;
              setIsMuted(true);
              setShowUnmuteHint(true);
              video
                .play()
                .then(() => setIsVideoPlaying(true))
                .catch(() => setIsVideoPlaying(false));
            }
          });
      };
      const onError = () => {
        setVideoError('تعذر تحميل البث على هذا المتصفح، جاري تجربة الخادم البديل...');
        handleAutoRecovery();
      };
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onError);

      return () => {
        video.removeEventListener('waiting', onWaiting);
        video.removeEventListener('playing', onPlaying);
        video.removeEventListener('pause', onPause);
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onError);
      };
    } else {
      setVideoError('المتصفح لا يدعم تقنية HLS المباشرة، يمكنك المشاهدة عبر البث الرسمي على يوتيوب.');
      setIsVideoLoading(false);
    }

    return () => {
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('pause', onPause);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (reconnectTimerRef.current) {
        clearInterval(reconnectTimerRef.current);
      }
    };
  }, [activeStream, activeSourceIndex, activeMedium, useYoutubeFallback, streamUrls, handleAutoRecovery]);

  // Jump cleanly to live edge
  const handleSyncLiveEdge = useCallback(() => {
    const video = videoRef.current;
    const hls = hlsRef.current;
    if (!video) return;
    if (hls && typeof hls.liveSyncPosition === 'number' && !Number.isNaN(hls.liveSyncPosition)) {
      video.currentTime = hls.liveSyncPosition;
    } else if (video.seekable && video.seekable.length > 0) {
      video.currentTime = Math.max(0, video.seekable.end(video.seekable.length - 1) - 1);
    }
    video.play().then(() => setIsVideoPlaying(true)).catch(() => {});
    setLiveLatencySec(0);
  }, []);

  const toggleVideoPlay = useCallback(() => {
    if (!videoRef.current) return;
    if (isVideoPlaying) {
      videoRef.current.pause();
      setIsVideoPlaying(false);
    } else {
      videoRef.current.play().then(() => setIsVideoPlaying(true)).catch(() => {});
    }
  }, [isVideoPlaying]);

  const toggleMute = useCallback(() => {
    if (!videoRef.current) return;
    const next = !isMuted;
    videoRef.current.muted = next;
    setIsMuted(next);
    setShowUnmuteHint(false);
    try {
      localStorage.setItem('sadaqah_stream_muted', next ? 'true' : 'false');
    } catch {}
    if (!next) {
      videoRef.current.volume = volume;
    }
  }, [isMuted, volume]);

  const handleUnmuteDirectly = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = false;
    videoRef.current.volume = volume;
    setIsMuted(false);
    setShowUnmuteHint(false);
    try {
      localStorage.setItem('sadaqah_stream_muted', 'false');
    } catch {}
  };

  const handleVolumeChange = (newVol: number) => {
    if (!videoRef.current) return;
    setVolume(newVol);
    videoRef.current.volume = newVol;
    try {
      localStorage.setItem('sadaqah_stream_volume', String(newVol));
    } catch {}
    if (newVol > 0 && isMuted) {
      videoRef.current.muted = false;
      setIsMuted(false);
      setShowUnmuteHint(false);
      try {
        localStorage.setItem('sadaqah_stream_muted', 'false');
      } catch {}
    }
  };

  const handleSelectQuality = (qualityIdx: number) => {
    setSelectedQualityIndex(qualityIdx);
    setShowQualityMenu(false);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = qualityIdx;
      if (qualityIdx === -1) {
        hlsRef.current.loadLevel = -1;
      }
    }
  };

  const handleTogglePiP = async () => {
    if (!videoRef.current) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsPiPActive(false);
      } else if (document.pictureInPictureEnabled && videoRef.current.requestPictureInPicture) {
        await videoRef.current.requestPictureInPicture();
        setIsPiPActive(true);
      }
    } catch {}
  };

  const handleFullscreen = useCallback(() => {
    if (!playerContainerRef.current) return;
    if (!document.fullscreenElement) {
      playerContainerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const handleManualRetry = () => {
    setVideoError(null);
    setIsVideoLoading(true);
    if (reconnectTimerRef.current) clearInterval(reconnectTimerRef.current);
    setReconnectCountdown(null);
    recoveryAttemptRef.current = 0;
    setActiveSourceIndex((prev) => (prev + 1) % streamUrls.length);
  };

  const handlePlayImamRadio = (radioItem: HaramainImamRadio | MP3QRadio) => {
    if (videoRef.current && isVideoPlaying) {
      videoRef.current.pause();
      setIsVideoPlaying(false);
    }
    const targetRadio: MP3QRadio = {
      id: radioItem.id,
      name: radioItem.name,
      url: radioItem.url,
    };
    playRadio(targetRadio);
  };

  // Live Spiritual Companion Dhikr tap
  const handleQuickDhikrTap = (label: string) => {
    playTasbeehBeadSound();
    setLiveDhikrCount((c) => c + 1);
    setDhikrToast(`تقبّل الله: ${label}`);
    setTimeout(() => setDhikrToast(null), 1800);
  };

  const handleDedicateLiveSession = () => {
    if (liveDhikrCount === 0) return;
    recordDedication(
      'tasbeeh',
      `تسبيح ودعاء أثناء مشاهدة ${activeStream.shortName}`,
      'all',
      liveDhikrCount,
      'مشاهد للحرمين'
    );
    setDhikrToast(`تم إهداء ثواب (${liveDhikrCount}) ذكر لأرواحهم الطاهرة`);
    setLiveDhikrCount(0);
    setTimeout(() => setDhikrToast(null), 2600);
  };

  // Cinema keyboard shortcuts (Space, M, F, T)
  useEffect(() => {
    if (activeMedium !== 'video' || useYoutubeFallback) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggleVideoPlay();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      } else if (e.key === 'f' || e.key === 'F') {
        handleFullscreen();
      } else if (e.key === 't' || e.key === 'T') {
        setIsTheaterMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeMedium, useYoutubeFallback, toggleVideoPlay, toggleMute, handleFullscreen]);

  const isBehindLive = liveLatencySec > 8;

  return (
    <div
      className={`mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 text-right transition-all duration-300 ${
        isTheaterMode ? 'max-w-7xl' : 'max-w-6xl'
      }`}
      dir="rtl"
    >
      {/* Floating Dhikr Feedback Toast */}
      {dhikrToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl liquid-glass-hud text-[#FCE7A8] text-xs font-semibold animate-fade-scale flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#E6BA56]" />
          <span>{dhikrToast}</span>
        </div>
      )}

      {/* 1. Liquid Glass Cinema Header & Sanctuary Controls */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0A261C] via-[#071A13] to-[#04100B] text-white p-5 sm:p-7 border border-[#E6BA56]/25 shadow-[0_22px_50px_-14px_rgba(3,20,14,0.65)]">
        {/* Specular Liquid Glass Top Rim */}
        <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#FCE7A8]/65 to-transparent pointer-events-none" />

        {/* Subtle Sanctuary Atmospheric Glow */}
        <div
          className={`absolute -top-20 -left-16 w-72 h-72 rounded-full blur-3xl opacity-20 pointer-events-none transition-colors duration-500 ${
            selectedSanctuary === 'makkah' ? 'bg-[#E6BA56]' : 'bg-emerald-400'
          }`}
        />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            {/* Unboxed Live Metadata Line */}
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-emerald-100/80">
              <span className="inline-flex items-center gap-1.5 text-red-300 font-bold">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                </span>
                <span>بث فضائي مباشر ٢٤/٧</span>
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-[#E6BA56] font-medium">منخفض التأخير</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="tabular-nums font-mono text-stone-200" dir="ltr">
                {makkahTimeStr || '...'}
              </span>
              <span className="text-stone-400 text-[11px]">({activeStream.city})</span>
            </div>

            <h1 className="font-amiri text-2xl sm:text-4xl font-bold tracking-tight text-[#FAF8F3]">
              البث المباشر للحرمين الشريفين
            </h1>

            <p className="text-stone-300/90 text-xs sm:text-sm leading-relaxed max-w-xl">
              مشاهدة حية فائقة الوضوح واستماع صوتي نقي مباشرة من المسجد الحرام بمكة المكرمة والمسجد النبوي الشريف بالمدينة المنورة.
            </p>
          </div>

          {/* Liquid Glass Mode Switcher (Video / Radio) */}
          <div className="flex items-center p-1 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/12 shadow-inner shrink-0">
            <button
              onClick={() => {
                setActiveMedium('video');
                setUseYoutubeFallback(false);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeMedium === 'video'
                  ? 'bg-gradient-to-r from-[#D49B2A] to-[#E6BA56] text-stone-950 shadow-[0_4px_16px_rgba(230,186,86,0.3)]'
                  : 'text-stone-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Tv className="w-4 h-4" />
              <span>البث المرئي</span>
            </button>
            <button
              onClick={() => setActiveMedium('audio')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeMedium === 'audio'
                  ? 'bg-gradient-to-r from-[#D49B2A] to-[#E6BA56] text-stone-950 shadow-[0_4px_16px_rgba(230,186,86,0.3)]'
                  : 'text-stone-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Headphones className="w-4 h-4" />
              <span>إذاعات الحرمين</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Dual Sanctuary Architectural Switcher (Liquid Glass Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {HARAMAIN_STREAMS.map((sanctuary) => {
          const isSelected = selectedSanctuary === sanctuary.slug;
          const isMakkah = sanctuary.slug === 'makkah';
          return (
            <button
              key={sanctuary.slug}
              onClick={() => handleSelectSanctuary(sanctuary.slug)}
              className={`p-4 sm:p-5 rounded-3xl transition-all text-right flex items-center justify-between gap-4 cursor-pointer relative overflow-hidden group dmda-tactile-btn ${
                isSelected
                  ? 'liquid-glass-panel ring-1 ring-[#E6BA56]/55 border-[#D49B2A]/60 dark:border-[#E6BA56]/55'
                  : 'liquid-glass-panel opacity-85 hover:opacity-100'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {isMakkah ? (
                  <KaabaEmblem className="w-12 h-12 shrink-0 transition-transform duration-300 group-hover:scale-105" />
                ) : (
                  <NabawiDomeEmblem className="w-12 h-12 shrink-0 transition-transform duration-300 group-hover:scale-105" />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-amiri text-lg sm:text-xl font-bold text-stone-950 dark:text-[#FAF8F3] truncate">
                      {sanctuary.shortName}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-300 truncate">
                    {sanctuary.mosqueTitle}
                  </p>
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-end gap-1">
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-xl transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-emerald-800 dark:bg-[#E6BA56] text-white dark:text-stone-950'
                      : 'bg-stone-200/70 dark:bg-white/[0.08] text-stone-600 dark:text-stone-300'
                  }`}
                >
                  {isSelected ? 'قيد العرض' : 'انتقال للبث'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Main Liquid Glass Cinema Video Player */}
      {activeMedium === 'video' && (
        <div
          ref={playerContainerRef}
          className={`relative rounded-[28px] bg-[#030A07] overflow-hidden shadow-[0_24px_60px_-14px_rgba(0,0,0,0.75)] border transition-all duration-300 ${
            isTheaterMode ? 'border-[#E6BA56]/45 ring-1 ring-[#E6BA56]/25' : 'border-amber-500/25'
          }`}
        >
          {/* Floating Liquid Glass Top Bar inside Player */}
          <div className="px-4 py-3 bg-gradient-to-b from-[#04110C]/95 via-[#04110C]/80 to-transparent flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-red-600/90 text-white text-[11px] font-bold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                <span>مباشر</span>
              </span>
              <span className="font-amiri text-sm sm:text-base font-bold text-white truncate">
                {activeStream.name}
              </span>
              {!useYoutubeFallback && (
                <span className="hidden md:inline text-[11px] text-emerald-300/85 font-mono tabular-nums">
                  · {streamResolution}
                </span>
              )}
            </div>

            {/* Clean Segmented Source Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.07] border border-white/10 text-xs">
              {streamUrls.slice(0, 3).map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setUseYoutubeFallback(false);
                    setActiveSourceIndex(idx);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    !useYoutubeFallback && activeSourceIndex === idx
                      ? 'bg-[#E6BA56] text-stone-950 shadow-xs'
                      : 'text-stone-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {idx === 0 ? 'بث رئيسي' : `خادم ${idx + 1}`}
                </button>
              ))}

              <button
                onClick={() => setUseYoutubeFallback(true)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                  useYoutubeFallback
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-stone-300 hover:text-white hover:bg-white/10'
                }`}
              >
                يوتيوب الرسمي
              </button>

              <a
                href={activeStream.youtubeLiveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors"
                title="فتح قناة البث على يوتيوب"
                aria-label="فتح على يوتيوب"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* 16:9 Video Canvas */}
          <div className="relative aspect-video w-full bg-black overflow-hidden flex items-center justify-center group select-none">
            {useYoutubeFallback ? (
              <div className="w-full h-full relative">
                <iframe
                  src={activeStream.youtubeEmbedUrl}
                  title={activeStream.name}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
                <div className="absolute top-3 left-3 z-20">
                  <button
                    onClick={() => {
                      setUseYoutubeFallback(false);
                      setActiveSourceIndex(0);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl liquid-glass-hud text-white hover:text-[#FCE7A8] text-xs font-bold transition-all cursor-pointer"
                  >
                    <Tv className="w-3.5 h-3.5 text-[#E6BA56]" />
                    <span>العودة للبث الفضائي المباشر</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  className="w-full h-full object-contain bg-black cursor-pointer"
                  playsInline
                  muted={isMuted}
                  crossOrigin="anonymous"
                  onClick={toggleVideoPlay}
                />

                {/* Smooth Liquid Glass Unmute Prompt (When Browser Autoplay Mutes Video) */}
                {showUnmuteHint && isMuted && isVideoPlaying && !isVideoLoading && (
                  <button
                    onClick={handleUnmuteDirectly}
                    className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-2xl liquid-glass-hud border-[#E6BA56]/55 text-white hover:text-[#FCE7A8] font-bold text-xs flex items-center gap-2.5 cursor-pointer transition-all dmda-tactile-btn"
                    title="تشغيل صوت البث المباشر"
                  >
                    <span className="w-7 h-7 rounded-xl bg-[#E6BA56] text-stone-950 flex items-center justify-center shrink-0">
                      <Volume2 className="w-4 h-4" />
                    </span>
                    <span className="whitespace-nowrap">اضغط لتشغيل الصوت المباشر من الحرم</span>
                  </button>
                )}

                {/* Non-blocking subtle buffering indicator */}
                {isBuffering && !isVideoLoading && !videoError && (
                  <div className="absolute top-4 right-4 z-20 px-3 py-1.5 rounded-xl liquid-glass-hud text-[#FCE7A8] text-xs font-medium flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#E6BA56]" />
                    <span>جاري استقرار التدفق...</span>
                  </div>
                )}

                {/* Initial Loading Overlay */}
                {isVideoLoading && !videoError && (
                  <div className="absolute inset-0 bg-[#04110C]/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-[#FCE7A8] z-20">
                    <div className="relative flex items-center justify-center">
                      <div className="w-14 h-14 rounded-full border-2 border-[#E6BA56]/25 border-t-[#E6BA56] animate-spin" />
                      <Tv className="w-5 h-5 text-[#E6BA56] absolute" />
                    </div>
                    <div className="text-center space-y-1">
                      <span className="text-sm font-bold block text-white">
                        جاري الاتصال ببث {activeStream.shortName}...
                      </span>
                      <span className="text-xs text-emerald-200/75">
                        تهيئة البث الفضائي منخفض التأخير
                      </span>
                    </div>
                  </div>
                )}

                {/* Stream Diagnostics Glass Overlay */}
                {showDiagnostics && (
                  <div className="absolute top-3 right-3 z-30 liquid-glass-hud p-3.5 rounded-2xl text-right text-xs text-stone-200 space-y-1.5 min-w-[215px] animate-fade-scale">
                    <div className="flex items-center justify-between border-b border-white/10 pb-1.5 font-bold text-[#FCE7A8]">
                      <span>معلومات البث الحي</span>
                      <Activity className="w-3.5 h-3.5 text-[#E6BA56]" />
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-stone-400">الدقة:</span>
                      <span className="font-mono tabular-nums text-white">{streamResolution}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-stone-400">معدل التدفق:</span>
                      <span className="font-mono tabular-nums text-white">{streamBitrate}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-stone-400">التأخير عن الحي:</span>
                      <span className="font-mono tabular-nums text-emerald-300">
                        {liveLatencySec > 0 ? `${liveLatencySec} ث` : 'متزامن'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-stone-400">الخادم النشط:</span>
                      <span className="text-[#E6BA56] font-semibold">
                        مصدر #{activeSourceIndex + 1} من {streamUrls.length}
                      </span>
                    </div>
                  </div>
                )}

                {/* Smart Error & Failover Overlay */}
                {videoError && (
                  <div className="absolute inset-0 bg-[#04110C]/92 backdrop-blur-md flex flex-col items-center justify-center gap-4 text-white z-20 p-6 text-center animate-fade-scale">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-[#E6BA56]">
                      <AlertTriangle className="w-6 h-6" />
                    </div>

                    <div className="space-y-1.5 max-w-md">
                      <h3 className="font-amiri text-xl font-bold text-[#FCE7A8]">
                        استعادة إشارة البث المباشر
                      </h3>
                      <p className="text-xs text-stone-300 leading-relaxed">
                        {videoError}
                      </p>
                      {reconnectCountdown !== null && (
                        <p className="text-xs text-[#E6BA56] font-bold tabular-nums">
                          إعادة الاتصال تلقائياً خلال {reconnectCountdown} ثوانٍ...
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        onClick={handleManualRetry}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl dmda-gold-gradient text-white font-bold text-xs cursor-pointer shadow-md dmda-tactile-btn"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>إعادة المحاولة</span>
                      </button>

                      <button
                        onClick={() => setUseYoutubeFallback(true)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer transition"
                      >
                        <Tv className="w-3.5 h-3.5" />
                        <span>بث يوتيوب الرسمي</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveMedium('audio');
                          if (activeSanctuaryRadios[0]) handlePlayImamRadio(activeSanctuaryRadios[0]);
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs cursor-pointer transition"
                      >
                        <Headphones className="w-3.5 h-3.5" />
                        <span>تشغيل الصوت فقط</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Floating Liquid Glass Bottom Cinema HUD */}
                <div className="absolute inset-x-3 sm:inset-x-4 bottom-3 sm:bottom-4 z-20">
                  <div className="liquid-glass-hud rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2 text-white">
                    {/* Playback, Volume & Live-Edge Sync */}
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <button
                        onClick={toggleVideoPlay}
                        className="p-2 rounded-xl bg-white/15 hover:bg-[#E6BA56] hover:text-stone-950 text-white transition-all cursor-pointer shrink-0 dmda-tactile-btn"
                        title={isVideoPlaying ? 'إيقاف مؤقت (Space)' : 'تشغيل البث (Space)'}
                        aria-label={isVideoPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                      >
                        {isVideoPlaying ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 fill-current" />
                        )}
                      </button>

                      {/* Volume Control Group */}
                      <div className="flex items-center gap-1.5 bg-white/[0.08] px-2.5 py-1.5 rounded-xl border border-white/10">
                        <button
                          onClick={toggleMute}
                          className="text-stone-200 hover:text-white transition cursor-pointer"
                          title={isMuted ? 'تشغيل الصوت (M)' : 'كتم الصوت (M)'}
                          aria-label={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
                        >
                          {isMuted || volume === 0 ? (
                            <VolumeX className="w-4 h-4 text-red-400" />
                          ) : (
                            <Volume2 className="w-4 h-4 text-[#FCE7A8]" />
                          )}
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={isMuted ? 0 : volume}
                          onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                          className="w-14 sm:w-20 accent-[#E6BA56] h-1.5 rounded-lg bg-white/20 cursor-pointer hidden xs:block"
                          aria-label="مستوى الصوت"
                        />
                        <span className="text-[10px] font-mono text-stone-300 hidden sm:inline tabular-nums w-7 text-center">
                          {Math.round((isMuted ? 0 : volume) * 100)}%
                        </span>
                      </div>

                      {/* Live Edge Sync Button */}
                      <button
                        onClick={handleSyncLiveEdge}
                        className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                          isBehindLive
                            ? 'bg-amber-500/25 border border-[#E6BA56]/50 text-[#FCE7A8] hover:bg-amber-500/35'
                            : 'bg-emerald-500/15 border border-emerald-400/25 text-emerald-300'
                        }`}
                        title="العودة لأحدث لحظة في البث الحي"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isBehindLive ? 'bg-[#E6BA56]' : 'bg-emerald-400 animate-pulse'
                          }`}
                        />
                        <span>{isBehindLive ? `العودة للحي (-${liveLatencySec}ث)` : 'بث متزامن'}</span>
                      </button>
                    </div>

                    {/* Quality, Audio-Only Switch, Diagnostics, PiP, Theater, Fullscreen */}
                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                      {/* Quality Selector */}
                      <div className="relative">
                        <button
                          onClick={() => setShowQualityMenu(!showQualityMenu)}
                          className="px-2.5 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="اختيار جودة البث"
                        >
                          <Sliders className="w-3.5 h-3.5 text-[#E6BA56]" />
                          <span className="text-[11px]">
                            {selectedQualityIndex === -1
                              ? 'تلقائي'
                              : qualityLevels.find((q) => q.index === selectedQualityIndex)?.resolution || 'HD'}
                          </span>
                        </button>

                        {showQualityMenu && (
                          <div className="absolute bottom-full left-0 mb-2.5 w-48 liquid-glass-hud rounded-2xl p-1.5 z-50 text-right space-y-1 animate-fade-scale">
                            <div className="text-[10px] font-bold text-stone-400 px-2.5 py-1 border-b border-white/10">
                              دقة البث المرئي
                            </div>
                            {qualityLevels.map((lvl) => (
                              <button
                                key={lvl.index}
                                onClick={() => handleSelectQuality(lvl.index)}
                                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition cursor-pointer ${
                                  selectedQualityIndex === lvl.index
                                    ? 'bg-[#E6BA56] text-stone-950 font-bold'
                                    : 'text-stone-200 hover:bg-white/10'
                                }`}
                              >
                                <span>{lvl.label}</span>
                                {selectedQualityIndex === lvl.index && <Check className="w-3.5 h-3.5" />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Quick Switch to Background Audio Mode */}
                      <button
                        onClick={() => {
                          setActiveMedium('audio');
                          if (activeSanctuaryRadios[0]) handlePlayImamRadio(activeSanctuaryRadios[0]);
                        }}
                        className="p-2 rounded-xl bg-white/12 hover:bg-white/20 text-stone-200 hover:text-[#FCE7A8] transition cursor-pointer hidden md:flex"
                        title="التحويل للاستماع الصوتي في الخلفية"
                      >
                        <Headphones className="w-4 h-4" />
                      </button>

                      {/* Diagnostics Toggle */}
                      <button
                        onClick={() => setShowDiagnostics(!showDiagnostics)}
                        className={`p-2 rounded-xl transition cursor-pointer hidden sm:flex ${
                          showDiagnostics
                            ? 'bg-[#E6BA56] text-stone-950'
                            : 'bg-white/12 hover:bg-white/20 text-white'
                        }`}
                        title="معلومات وجودة الاتصال"
                      >
                        <Activity className="w-4 h-4" />
                      </button>

                      {/* Manual Refresh */}
                      <button
                        onClick={handleManualRetry}
                        className="p-2 rounded-xl bg-white/12 hover:bg-white/20 text-white transition cursor-pointer"
                        title="إعادة تنشيط الإشارة"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>

                      {/* Picture-in-Picture */}
                      {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                        <button
                          onClick={handleTogglePiP}
                          className={`p-2 rounded-xl transition cursor-pointer hidden sm:flex ${
                            isPiPActive
                              ? 'bg-[#E6BA56] text-stone-950'
                              : 'bg-white/12 hover:bg-white/20 text-white'
                          }`}
                          title="نافذة مصغّرة عائمة (PiP)"
                        >
                          <Layers className="w-4 h-4" />
                        </button>
                      )}

                      {/* Theater Mode */}
                      <button
                        onClick={() => setIsTheaterMode(!isTheaterMode)}
                        className={`p-2 rounded-xl transition cursor-pointer hidden lg:flex ${
                          isTheaterMode
                            ? 'bg-[#E6BA56] text-stone-950'
                            : 'bg-white/12 hover:bg-white/20 text-white'
                        }`}
                        title={isTheaterMode ? 'الحجم القياسي (T)' : 'وضع السينما الموسع (T)'}
                      >
                        {isTheaterMode ? <Minimize2 className="w-4 h-4" /> : <Expand className="w-4 h-4" />}
                      </button>

                      {/* Fullscreen */}
                      <button
                        onClick={handleFullscreen}
                        className="p-2 rounded-xl bg-white/12 hover:bg-white/20 text-white transition cursor-pointer"
                        title="ملء الشاشة (F)"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 4. Interactive Spiritual Companion Strip (Tasbeeh & Dua while watching) */}
      <section className="liquid-glass-panel rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-[#E6BA56]">
            <Sparkles className="w-4 h-4" />
            <span>رفيق الذكر أثناء مشاهدة {activeStream.shortName}</span>
          </div>
          <p className="text-xs text-stone-600 dark:text-stone-300">
            اغتنم لحظات النظر إلى بيت الله الحرام أو مسجد نبيه ﷺ بالذكر والصلاة على النبي وإهداء ثوابها لأحبائك.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {LIVE_DHIKR_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => handleQuickDhikrTap(chip.text)}
              className="px-3 py-2 rounded-xl bg-white/80 dark:bg-white/[0.06] hover:bg-emerald-800 hover:text-white dark:hover:bg-[#E6BA56] dark:hover:text-stone-950 border border-stone-200/80 dark:border-amber-500/20 text-stone-800 dark:text-stone-200 text-xs font-amiri font-bold transition-all cursor-pointer dmda-tactile-btn"
            >
              {chip.text}
            </button>
          ))}

          {liveDhikrCount > 0 && (
            <button
              type="button"
              onClick={handleDedicateLiveSession}
              className="px-3.5 py-2 rounded-xl dmda-gold-gradient text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer dmda-tactile-btn"
            >
              <Heart className="w-3.5 h-3.5 fill-amber-100" />
              <span className="tabular-nums">إهداء ({liveDhikrCount}) ذكر</span>
            </button>
          )}
        </div>
      </section>

      {/* 5. Direct Audio Stream & Islamic Radio Mode */}
      {activeMedium === 'audio' && (
        <div className="space-y-5 animate-fade-in-up">
          {/* Audio Mode Hero */}
          <div className="liquid-glass-panel p-5 sm:p-6 rounded-3xl text-right flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-amber-800 dark:text-[#E6BA56] block">
                إذاعات أئمة {activeStream.shortName}
              </span>
              <h3 className="font-amiri text-xl sm:text-2xl font-bold text-stone-900 dark:text-white">
                {activeStream.audioRadioName}
              </h3>
              <p className="text-xs text-stone-600 dark:text-stone-300 max-w-xl">
                استماع صوتي مباشر ونقي يستمر في الخلفية بسلاسة عبر المشغل العائم أثناء قراءة المصحف أو الأذكار.
              </p>
            </div>

            <button
              onClick={() => activeSanctuaryRadios[0] && handlePlayImamRadio(activeSanctuaryRadios[0])}
              className="px-5 py-2.5 rounded-2xl dmda-gold-gradient text-white font-bold text-xs transition-all shadow-md flex items-center gap-2 cursor-pointer shrink-0 dmda-tactile-btn"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>تشغيل إذاعة الحرم الآن</span>
            </button>
          </div>

          {/* Featured Sanctuary Imams Radios */}
          <div className="space-y-3">
            <h4 className="font-amiri text-lg font-bold text-stone-900 dark:text-stone-100 pr-1">
              إذاعات أئمة {activeStream.city}
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeSanctuaryRadios.map((imamRadio) => {
                const isSelected = currentRadio?.url === imamRadio.url;
                return (
                  <div
                    key={imamRadio.id}
                    className={`p-4 rounded-2xl transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'liquid-glass-panel ring-1 ring-[#E6BA56]/60 border-[#E6BA56]/50'
                        : 'liquid-glass-panel'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-amber-500/15 dark:bg-emerald-900/60 text-amber-800 dark:text-[#E6BA56] flex items-center justify-center shrink-0">
                        <Radio className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 block truncate">
                          {imamRadio.name}
                        </span>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400 block truncate">
                          {imamRadio.role}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handlePlayImamRadio(imamRadio)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 dmda-tactile-btn ${
                        isSelected && isGlobalAudioPlaying
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-900 dark:bg-[#E6BA56] text-white dark:text-stone-950'
                      }`}
                    >
                      {isSelected && isGlobalAudioPlaying ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                          <span>يعمل</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>استماع</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Imams of the Other Sanctuary */}
          <div className="space-y-3">
            <h4 className="font-amiri text-lg font-bold text-stone-900 dark:text-stone-100 pr-1">
              إذاعات أئمة الحرم الآخر
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {HARAMAIN_IMAM_RADIOS.filter((r) => r.mosque !== selectedSanctuary).map((imamRadio) => {
                const isSelected = currentRadio?.url === imamRadio.url;
                return (
                  <div
                    key={imamRadio.id}
                    className={`p-4 rounded-2xl transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'liquid-glass-panel ring-1 ring-[#E6BA56]/60'
                        : 'liquid-glass-panel'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-stone-200/70 dark:bg-white/[0.06] text-stone-600 dark:text-stone-300 flex items-center justify-center shrink-0">
                        <Radio className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 block truncate">
                          {imamRadio.name}
                        </span>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400 block truncate">
                          {imamRadio.role}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handlePlayImamRadio(imamRadio)}
                      className="px-3.5 py-2 rounded-xl bg-stone-200/80 dark:bg-white/[0.08] hover:bg-emerald-800 hover:text-white dark:hover:bg-[#E6BA56] dark:hover:text-stone-950 text-stone-800 dark:text-stone-200 font-bold text-xs transition cursor-pointer shrink-0 flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>تشغيل</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Searchable General MP3Quran Live Radios */}
          {generalRadios.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <h4 className="font-amiri text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <RadioReceiver className="w-4 h-4 text-amber-700 dark:text-[#E6BA56]" />
                  <span>إذاعات القرآن الكريم المباشرة ({generalRadios.length} إذاعة)</span>
                </h4>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={radioSearch}
                    onChange={(e) => setRadioSearch(e.target.value)}
                    placeholder="ابحث عن قارئ أو إذاعة..."
                    className="w-full pr-9 pl-3 py-2 rounded-xl text-xs bg-white/80 dark:bg-[#071510] border border-stone-200 dark:border-amber-500/20 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:border-amber-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredGeneralRadios.map((radio) => {
                  const isSelected = currentRadio?.url === radio.url;
                  return (
                    <button
                      key={radio.id}
                      onClick={() => handlePlayImamRadio(radio)}
                      className={`p-3.5 rounded-2xl text-right flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        isSelected
                          ? 'liquid-glass-panel ring-1 ring-[#E6BA56]/60'
                          : 'liquid-glass-panel hover:border-amber-500/40'
                      }`}
                    >
                      <span className="text-xs font-bold text-stone-800 dark:text-stone-200 truncate">
                        {radio.name}
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-800 dark:text-[#E6BA56] flex items-center justify-center shrink-0">
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Sanctuary Prayer Times Strip (Umm Al-Qura) */}
      {sanctuaryPrayerTimes && (
        <section className="liquid-glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-200/70 dark:border-amber-500/15">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-700 dark:text-[#E6BA56]" />
              <h2 className="font-amiri text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                مواقيت الصلاة اليوم في {activeStream.shortName}
              </h2>
            </div>
            <div className="text-xs text-stone-600 dark:text-stone-300 flex items-center gap-2">
              <span>الصلاة القادمة:</span>
              <strong className="text-amber-800 dark:text-[#E6BA56]">
                {sanctuaryPrayerTimes.nextPrayer.arabicName}
              </strong>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <span className="font-mono tabular-nums font-bold text-stone-800 dark:text-stone-200">
                {sanctuaryPrayerTimes.nextPrayer.remainingFormatted}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-center">
            {[
              { name: 'الفجر', time: sanctuaryPrayerTimes.fajr, id: 'fajr' },
              { name: 'الشروق', time: sanctuaryPrayerTimes.sunrise, id: 'sunrise' },
              { name: 'الظهر', time: sanctuaryPrayerTimes.dhuhr, id: 'dhuhr' },
              { name: 'العصر', time: sanctuaryPrayerTimes.asr, id: 'asr' },
              { name: 'المغرب', time: sanctuaryPrayerTimes.maghrib, id: 'maghrib' },
              { name: 'العشاء', time: sanctuaryPrayerTimes.isha, id: 'isha' },
            ].map((p) => {
              const isNext = sanctuaryPrayerTimes.nextPrayer.id === p.id;
              return (
                <div
                  key={p.id}
                  className={`p-3 rounded-2xl border transition-all ${
                    isNext
                      ? 'bg-emerald-900/10 dark:bg-[#E6BA56]/15 border-amber-600/45 dark:border-[#E6BA56]/50 shadow-xs'
                      : 'bg-white/60 dark:bg-[#071510]/70 border-stone-200/70 dark:border-amber-500/12'
                  }`}
                >
                  <span
                    className={`text-[11px] font-bold block ${
                      isNext ? 'text-amber-800 dark:text-[#FCE7A8]' : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    {p.name}
                  </span>
                  <span
                    className={`text-xs sm:text-sm font-mono tabular-nums font-bold mt-1 block ${
                      isNext ? 'text-emerald-950 dark:text-[#E6BA56]' : 'text-stone-900 dark:text-stone-100'
                    }`}
                  >
                    {p.time}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 7. Sanctuary Virtues, Imams & Landmarks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 liquid-glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="text-xs font-bold text-amber-800 dark:text-[#E6BA56]">
            فضل الصلاة في {activeStream.shortName}
          </div>

          <blockquote className="font-amiri text-lg sm:text-xl font-bold text-stone-900 dark:text-[#FCE7A8] leading-relaxed py-3 border-y border-stone-200/80 dark:border-amber-500/20">
            {activeStream.spiritualVirtue}
          </blockquote>

          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            {activeStream.description}
          </p>

          <div className="pt-1 text-xs text-stone-600 dark:text-stone-300">
            <span className="font-bold text-stone-800 dark:text-stone-100 ml-2">
              من أئمة وخطباء {activeStream.shortName}:
            </span>
            <span>{activeStream.imams.join(' · ')}</span>
          </div>
        </div>

        <div className="liquid-glass-panel rounded-3xl p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
            <MapPin className="w-4 h-4" />
            <span>معالم {activeStream.city} المباركة</span>
          </div>

          <ul className="space-y-2.5 text-xs text-stone-700 dark:text-stone-300 font-medium">
            {activeStream.landmarks.map((landmark, idx) => (
              <li
                key={idx}
                className="pb-2 border-b border-stone-200/60 dark:border-amber-500/10 last:border-0 last:pb-0"
              >
                {landmark}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 8. Quiet Institutional Footnote */}
      <div className="px-4 py-3 text-xs text-stone-500 dark:text-stone-400 text-center flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
        <span>
          نقل فضائي مباشر لقناتي القرآن الكريم والسنة النبوية بإشراف هيئة الإذاعة والتلفزيون بالمملكة العربية السعودية.
        </span>
      </div>
    </div>
  );
};
