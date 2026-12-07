export type UpgradeId = 'pipe' | 'flare' | 'axe' | 'boots' | 'stomp' | 'adrenaline' | 'medkit' | 'vest';

export type Upgrade = {
  id: UpgradeId;
  icon: string;
  name: string;
  blurb: string;
  max: number;
};

export const UPGRADES: Upgrade[] = [
  { id: 'pipe', icon: '🔧', name: 'Steel Pipe', blurb: '+30% hit damage', max: 5 },
  { id: 'flare', icon: '🔥', name: 'Flare Gun', blurb: 'Auto-fires at nearby creatures', max: 5 },
  { id: 'axe', icon: '🪓', name: 'Fire Axe', blurb: 'Longer reach, more damage', max: 4 },
  { id: 'boots', icon: '👟', name: 'Jump Boots', blurb: 'Higher jumps, harder air kicks', max: 4 },
  { id: 'stomp', icon: '⚡', name: 'Shock Stomp', blurb: 'Periodic shockwave around you', max: 4 },
  { id: 'adrenaline', icon: '💉', name: 'Adrenaline', blurb: '+12% move speed', max: 4 },
  { id: 'medkit', icon: '🩹', name: 'Med Kit', blurb: '+25 max HP and heal', max: 5 },
  { id: 'vest', icon: '🦺', name: 'Armor Vest', blurb: '-10% damage taken', max: 5 },
];
