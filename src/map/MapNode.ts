export const MAP_REFERENCE_SIZE = {
  width: 1_402,
  height: 1_122,
} as const;

export type LevelId = '1-1' | '1-2' | '2-1' | '2-2' | '2-3' | '3-1' | '3-2';

export interface MapPosition {
  x: number;
  y: number;
}

export interface MapNodeDefinition {
  id: LevelId;
  position: MapPosition;
  title: string;
  maxStars: number;
  sceneKey: string | null;
  prerequisites: readonly LevelId[];
}

export interface MapNode extends MapNodeDefinition {
  unlocked: boolean;
  stars: number;
  completed: boolean;
}

export type LevelStarProgress = Partial<Record<LevelId, number>>;

export const MAP_NODE_DEFINITIONS: readonly MapNodeDefinition[] = [
  {
    id: '1-1',
    position: { x: 188, y: 398 },
    title: '轨道通信钥匙',
    maxStars: 3,
    sceneKey: 'OrbitRelayScene',
    prerequisites: [],
  },
  {
    id: '1-2',
    position: { x: 480, y: 392 },
    title: '重力设施',
    maxStars: 3,
    sceneKey: 'GravityLabScene',
    prerequisites: ['1-1'],
  },
  {
    id: '2-1',
    position: { x: 785, y: 409 },
    title: '让卫星不掉下来',
    maxStars: 3,
    sceneKey: 'OrbitLaunchScene',
    prerequisites: ['1-2'],
  },
  {
    id: '2-2',
    position: { x: 1_113, y: 418 },
    title: '轨道高度',
    maxStars: 3,
    sceneKey: 'OrbitAltitudeScene',
    prerequisites: ['2-1'],
  },
  {
    id: '2-3',
    position: { x: 253, y: 733 },
    title: '月球救援',
    maxStars: 3,
    sceneKey: 'MoonRescueScene',
    prerequisites: ['2-2'],
  },
  {
    id: '3-1',
    position: { x: 576, y: 738 },
    title: '设计星系',
    maxStars: 3,
    sceneKey: 'SystemDesignerScene',
    prerequisites: ['2-3'],
  },
  {
    id: '3-2',
    position: { x: 914, y: 747 },
    title: '创造你的星球',
    maxStars: 3,
    sceneKey: 'PlanetCreatorScene',
    prerequisites: ['3-1'],
  },
];

export const getMapNodeDefinition = (id: LevelId): MapNodeDefinition | undefined => (
  MAP_NODE_DEFINITIONS.find((node) => node.id === id)
);

export const getNextMapNodeDefinition = (id: LevelId): MapNodeDefinition | undefined => {
  const currentIndex = MAP_NODE_DEFINITIONS.findIndex((node) => node.id === id);
  if (currentIndex < 0) return undefined;
  return MAP_NODE_DEFINITIONS[currentIndex + 1];
};

export const createMapNodes = (progress: LevelStarProgress): MapNode[] => (
  MAP_NODE_DEFINITIONS.map((definition) => {
    const savedStars = progress[definition.id] ?? 0;
    const numericStars = Number.isFinite(savedStars) ? savedStars : 0;
    const stars = Math.max(0, Math.min(definition.maxStars, Math.floor(numericStars)));
    const unlocked = definition.prerequisites.length === 0
      || definition.prerequisites.every((id) => (progress[id] ?? 0) > 0);

    return {
      ...definition,
      prerequisites: [...definition.prerequisites],
      unlocked,
      stars,
      completed: stars > 0,
    };
  })
);
