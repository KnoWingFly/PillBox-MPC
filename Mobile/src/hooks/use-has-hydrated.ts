import { useSyncExternalStore } from 'react';

const noopSubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/**
 * False during the server render and during hydration, true afterwards. Use it to defer output that
 * differs between server and client (e.g. icon fonts) so the web hydration matches.
 */
export function useHasHydrated() {
  return useSyncExternalStore(noopSubscribe, clientSnapshot, serverSnapshot);
}
