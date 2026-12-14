import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Tv,
  Volume2,
  VolumeX,
  Maximize2,
  Play,
  Pause,
  RotateCcw,
  Radio
} from 'lucide-react';
import Hls from 'hls.js';
import { mp3QuranService } from '../services/mp3QuranService';
import { MP3QLiveTV } from '../types/mp3quran';

interface LiveTVModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialChannelId?: number;
}

export const LiveTVModal: React.FC<LiveTVModalProps> = ({
  isOpen,
  onClose,
  initialChannelId = 3,
}) => {
  const [channels, setChannels] = useState<MP3QLiveTV[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<MP3QLiveTV | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [showUnmuteHint, setShowUnmuteHint] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setIsLoading(true);

    mp3QuranService
      .getLiveTV('ar')
      .then((list) => {
        if (!isMounted) return;
        setChannels(list);
        const initial = list.find((c) => c.id === initialChannelId) || list[0] || null;
        setSelectedChannel(initial);
        setIsLoading(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, initialChannelId]);

  useEffect(() => {
    if (!isOpen || !selectedChannel || !videoRef.current) return;

    const video = videoRef.current;
    setErrorMsg(null);
    setIsLoading(true);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const streamUrl = selectedChannel.url;

    const tryAutoPlay = () => {
      video
        .play()
        .then(() => {
          setIsPlaying(true);
          setShowUnmuteHint(false);
        })
        .catch((err) => {
          if (err.name === 'NotAllowedError') {
            video.muted = true;
            setIsMuted(true);
            setShowUnmuteHint(true);
            video
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => setIsPlaying(false));
          } else {
            setIsPlaying(false);
          }
        });
    };

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 20,
        liveSyncDurationCount: 2,
      });
      hlsRef.current = hls;

      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setIsLoading(false);
        tryAutoPlay();
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              setErrorMsg('خطأ في الاتصال بالبث المباشر. جاري إعادة المحاولة...');
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              setErrorMsg('جاري استرجاع التدفق...');
              hls.recoverMediaError();
              break;
            default:
              setErrorMsg('تعذر تحميل البث المباشر حالياً.');
              hls.destroy();
              break;
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl;
      const onLoaded = () => {
        setIsLoading(false);
        tryAutoPlay();
      };
      video.addEventListener('loadedmetadata', onLoaded);
      return () => {
        video.removeEventListener('loadedmetadata', onLoaded);
      };
    } else {
      setErrorMsg('المتصفح لا يدعم تشغيل هذا البث مباشرة.');
      setIsLoading(false);
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [isOpen, selectedChannel]);

  if (!isOpen) return null;

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const next = !isMuted;
    videoRef.current.muted = next;
    setIsMuted(next);
    setShowUnmuteHint(false);
  };

  const handleFullscreen = () => {
    if (!videoRef.current) return;
    if (videoRef.current.requestFullscreen) {
      videoRef.current.requestFullscreen().catch(() => {});
    }
  };

  const handleRetry = () => {
    if (selectedChannel) {
      const current = selectedChannel;
      setSelectedChannel(null);
      setTimeout(() => setSelectedChannel(current), 50);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#030D09]/82 backdrop-blur-md animate-in fade-in duration-200 select-none"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-4xl bg-[#071812]/95 backdrop-blur-2xl border border-[#E6BA56]/28 rounded-[28px] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.75)] flex flex-col text-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Liquid Glass Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#05120D]/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E6BA56]/15 border border-[#E6BA56]/30 text-[#E6BA56] flex items-center justify-center">
              <Tv className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-amiri text-xl sm:text-2xl font-bold text-white">
                  البث المباشر للحرمين الشريفين
                </h3>
                <span className="inline-flex items-center gap-1 text-red-400 text-xs font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  <span>مباشر</span>
                </span>
              </div>
              <p className="text-xs text-stone-400">
                بث فضائي حي من المسجد الحرام والمسجد النبوي الشريف
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-white rounded-xl hover:bg-white/10 transition cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Channel Switcher Strip */}
        <div className="p-3 bg-[#06150F] border-b border-white/10 flex items-center gap-2 overflow-x-auto scrollbar-none">
          <span className="text-xs text-stone-400 font-medium shrink-0 ml-1">القناة:</span>
          {channels.map((c) => {
            const isSelected = selectedChannel?.id === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedChannel(c)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shrink-0 dmda-tactile-btn ${
                  isSelected
                    ? 'bg-[#E6BA56] text-stone-950 shadow-xs'
                    : 'bg-white/[0.06] text-stone-300 hover:bg-white/12 border border-white/10'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>

        {/* Video Stage */}
        <div className="relative aspect-video bg-black w-full overflow-hidden flex items-center justify-center group">
          <video
            ref={videoRef}
            className="w-full h-full object-contain cursor-pointer"
            playsInline
            muted={isMuted}
            onClick={togglePlay}
          />

          {showUnmuteHint && isMuted && isPlaying && !isLoading && (
            <button
              onClick={toggleMute}
              className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-2xl liquid-glass-hud border-[#E6BA56]/50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-[#E6BA56]" />
              <span>اضغط لتشغيل الصوت</span>
            </button>
          )}

          {isLoading && (
            <div className="absolute inset-0 bg-[#04110C]/75 flex flex-col items-center justify-center gap-2 text-[#FCE7A8] z-10 backdrop-blur-xs">
              <div className="w-8 h-8 border-2 border-[#E6BA56] border-t-transparent rounded-full animate-spin" />
              <span className="text-xs font-medium">جاري ضبط البث المباشر...</span>
            </div>
          )}

          {errorMsg && (
            <div className="absolute inset-0 bg-[#04110C]/90 flex flex-col items-center justify-center gap-3 text-center p-4 z-20">
              <p className="text-[#FCE7A8] text-sm max-w-md">{errorMsg}</p>
              <button
                onClick={handleRetry}
                className="px-4 py-2 rounded-xl dmda-gold-gradient text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          )}

          {/* Liquid Glass Bottom HUD */}
          <div className="absolute inset-x-3 bottom-3 z-20 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
            <div className="liquid-glass-hud rounded-2xl px-3 py-2 flex items-center justify-between gap-3 text-white">
              <div className="flex items-center gap-2">
                <button
                  onClick={togglePlay}
                  className="p-2 rounded-xl bg-white/15 hover:bg-[#E6BA56] hover:text-stone-950 transition cursor-pointer"
                  title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                </button>

                <button
                  onClick={toggleMute}
                  className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
                  title={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
                >
                  {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-[#FCE7A8]" />}
                </button>

                <span className="text-xs font-semibold px-2 text-stone-200 truncate">
                  {selectedChannel?.name}
                </span>
              </div>

              <button
                onClick={handleFullscreen}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
                title="ملء الشاشة"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 bg-[#05120D] border-t border-white/10 flex items-center justify-between text-xs text-stone-400">
          <span>نقل فضائي مباشر عالي الوضوح</span>
          <span className="text-[#E6BA56]/80 font-amiri font-bold">صدقة جارية · عائلة الشهاوي</span>
        </div>
      </div>
    </div>
  );
};
