import { useSyncExternalStore } from 'react';
import { pantheonAddonEnabled, subscribeToEnvironment } from '../../../Common/addonFlag';

const snapshot = () => pantheonAddonEnabled(import.meta.env.VITE_ENABLE_PANTHEON_ADDON);
export const usePantheonAddon = () =>
  useSyncExternalStore(subscribeToEnvironment, snapshot, snapshot);
