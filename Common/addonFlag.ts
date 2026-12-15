export const environmentChangedEvent = 'pantheon:environment';

/** Presentation rollout only; authentication and authorization stay on the server. */
export function pantheonAddonEnabled(buildValue: unknown) {
  const runtime = (
    globalThis as typeof globalThis & {
      __PANTHEON_ENV__?: { VITE_ENABLE_PANTHEON_ADDON?: unknown };
    }
  ).__PANTHEON_ENV__;
  return (runtime?.VITE_ENABLE_PANTHEON_ADDON ?? buildValue) === 'true';
}

export function subscribeToEnvironment(notify: () => void) {
  globalThis.addEventListener?.(environmentChangedEvent, notify);
  return () => globalThis.removeEventListener?.(environmentChangedEvent, notify);
}
