/**
 * Lightweight native-feel haptic feedback helper.
 * Uses the Web Vibration API safely where supported (Android Chrome / PWA)
 * and respects prefers-reduced-motion gracefully without throwing on iOS/Desktop.
 */
export function triggerHaptic(style: 'light' | 'selection' | 'medium' | 'success' = 'light'): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    switch (style) {
      case 'selection':
        navigator.vibrate(6);
        break;
      case 'medium':
        navigator.vibrate(14);
        break;
      case 'success':
        navigator.vibrate([10, 35, 14]);
        break;
      case 'light':
      default:
        navigator.vibrate(8);
        break;
    }
  } catch {
    // Ignore unsupported platforms
  }
}
