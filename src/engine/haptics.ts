// Silent tactile feedback via Vibration API (gracefully no-ops where unsupported or before user gesture)

function canVibrate(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
    .userActivation;
  if (activation && !activation.hasBeenActive) {
    return false;
  }
  return true;
}

export function hapticTap(): void {
  try {
    if (canVibrate()) navigator.vibrate(12);
  } catch {
    // Ignore unsupported platforms
  }
}

export function hapticStamp(): void {
  try {
    if (canVibrate()) navigator.vibrate([18, 30, 35]);
  } catch {
    // Ignore
  }
}

export function hapticWarn(): void {
  try {
    if (canVibrate()) navigator.vibrate([35, 45, 35]);
  } catch {
    // Ignore
  }
}
