export type CelestialBodyId = 'earth' | 'moon' | 'mars';

export interface CelestialBody {
  id: CelestialBodyId;
  name: string;
  gravityLabel: string;
  gravity: number;
  color: number;
}

export const TARGET_HEIGHT = 310;

export const CELESTIAL_BODIES: Record<CelestialBodyId, CelestialBody> = {
  earth: {
    id: 'earth',
    name: '地球',
    gravityLabel: '9.8 m/s²',
    gravity: 980,
    color: 0x4a90d9,
  },
  moon: {
    id: 'moon',
    name: '月球',
    gravityLabel: '1.62 m/s²',
    gravity: 162,
    color: 0xd7d7c8,
  },
  mars: {
    id: 'mars',
    name: '火星',
    gravityLabel: '3.71 m/s²',
    gravity: 371,
    color: 0xc85b48,
  },
};
