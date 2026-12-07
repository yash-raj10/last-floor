import type { Equipped } from './api';

export type Cosmetic = {
  id: string;
  slot: 'scarf' | 'hat';
  name: string;
  icon: string;
  price: number;
  color: string;
};

export const COSMETICS: Cosmetic[] = [
  { id: 'scarf_red', slot: 'scarf', name: 'Red Scarf', icon: '🧣', price: 0, color: '#ff4a4a' },
  { id: 'scarf_gold', slot: 'scarf', name: 'Gold Scarf', icon: '🧣', price: 60, color: '#ffd400' },
  { id: 'scarf_toxic', slot: 'scarf', name: 'Toxic Scarf', icon: '🧣', price: 120, color: '#7dff3a' },
  { id: 'scarf_violet', slot: 'scarf', name: 'Violet Scarf', icon: '🧣', price: 180, color: '#b26bff' },
  { id: 'scarf_ghost', slot: 'scarf', name: 'Ghost Scarf', icon: '🧣', price: 250, color: '#f2f2f2' },
  { id: 'hat_none', slot: 'hat', name: 'No Hat', icon: '🙂', price: 0, color: '' },
  { id: 'hat_cap', slot: 'hat', name: 'Rescue Cap', icon: '🧢', price: 80, color: '#ff7a1a' },
  { id: 'hat_helmet', slot: 'hat', name: 'Hard Hat', icon: '⛑️', price: 150, color: '#ffd400' },
  { id: 'hat_crown', slot: 'hat', name: 'Beast Crown', icon: '👑', price: 400, color: '#ffcf3a' },
];

export const DEFAULT_EQUIPPED: Equipped = { scarf: 'scarf_red', hat: 'hat_none' };
export const FREE_ITEMS = COSMETICS.filter((c) => c.price === 0).map((c) => c.id);

export const cosmetic = (id: string): Cosmetic | undefined => COSMETICS.find((c) => c.id === id);
