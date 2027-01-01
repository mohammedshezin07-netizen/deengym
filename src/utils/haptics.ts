import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/**
 * Triggers light tactile feedback via Capacitor Haptics on Android/iOS,
 * falling back safely to Vibration API or no-op on web browsers.
 */
export async function triggerLightHaptic(): Promise<void> {
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
    return;
  } catch {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(10);
      }
    } catch {
      // No-op when unsupported
    }
  }
}

export async function triggerSuccessHaptic(): Promise<void> {
  try {
    await Haptics.notification({ type: NotificationType.Success });
    return;
  } catch {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([18, 40, 22]);
      }
    } catch {
      // No-op when unsupported
    }
  }
}
