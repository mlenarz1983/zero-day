// Silent tactile feedback via mobile Vibration API (gracefully no-ops on desktop/TV/iOS Safari)

export function hapticTap(): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(12);
    }
  } catch {
    // Ignore unsupported platforms
  }
}

export function hapticStamp(): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([18, 30, 35]);
    }
  } catch {
    // Ignore
  }
}

export function hapticWarn(): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([35, 45, 35]);
    }
  } catch {
    // Ignore
  }
}
