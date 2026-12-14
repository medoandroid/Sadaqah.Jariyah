import React, { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';

interface ScrollToTopButtonProps {
  hasActiveAudio?: boolean;
}

export const ScrollToTopButton: React.FC<ScrollToTopButtonProps> = ({
  hasActiveAudio = false,
}) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 420);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={`fixed left-3.5 sm:left-5 z-30 w-10 h-10 rounded-full apple-glass-orb text-stone-800 dark:text-[#FCE7A8] flex items-center justify-center cursor-pointer transition-all duration-200 animate-fade-scale ${
        hasActiveAudio
          ? 'bottom-[10.5rem] lg:bottom-24'
          : 'bottom-[5.25rem] lg:bottom-6'
      }`}
      aria-label="العودة لأعلى الصفحة"
      title="العودة لأعلى الصفحة"
    >
      <ArrowUp className="w-4.5 h-4.5" />
    </button>
  );
};
