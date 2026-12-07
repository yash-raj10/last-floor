
export type TwistId = 'fastFlood' | 'blackout' | 'swarm' | 'glassCannon' | 'crumble';

export type Twist = { id: TwistId; icon: string; name: string; blurb: string };

// Twists rotate in this order, one per day: Day #1 Glass Cannon, Day #2 Crumbling Tower, ...
export const TWISTS: Twist[] = [
  { id: 'glassCannon', icon: '💥', name: 'Glass Cannon', blurb: 'Everyone hits twice as hard. You too' },
  { id: 'crumble', icon: '🧱', name: 'Crumbling Tower', blurb: 'Way more floors give way under you' },
  { id: 'fastFlood', icon: '🌊', name: 'Flash Flood', blurb: 'The water rises 50% faster' },
  { id: 'swarm', icon: '🦇', name: 'Swarm', blurb: 'Twice the flyers guard every ladder' },
  { id: 'blackout', icon: '🌑', name: 'Blackout', blurb: 'Power is out. You only see what is near you' },
];

const LAUNCH = Date.UTC(2026, 11, 1); // Day #1

export const dayNumber = (day: string): number => Math.floor((Date.parse(`${day}T00:00:00Z`) - LAUNCH) / 86_400_000) + 1;

export const twistForDay = (day: string): Twist => {
  const n = TWISTS.length;
  return TWISTS[(((dayNumber(day) - 1) % n) + n) % n] ?? TWISTS[0]!;
};
