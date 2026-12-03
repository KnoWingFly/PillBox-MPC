// Sample data drawn in the onboarding illustrations. Not live data and never sent anywhere.

export type DemoSlotState = 'taken' | 'active' | 'upcoming';

/** The 8-slot tray preview on the first slide: number shown on the slot, dose time, state. */
export const DEMO_SLOTS: readonly { label: string; time: string; state: DemoSlotState }[] = [
  { label: '01', time: '06:00', state: 'taken' },
  { label: '02', time: '07:00', state: 'taken' },
  { label: '03', time: '07:30', state: 'taken' },
  { label: '04', time: '08:00', state: 'active' },
  { label: '05', time: '12:30', state: 'upcoming' },
  { label: '06', time: '15:00', state: 'upcoming' },
  { label: '07', time: '18:30', state: 'upcoming' },
  { label: '08', time: '21:00', state: 'upcoming' },
];
