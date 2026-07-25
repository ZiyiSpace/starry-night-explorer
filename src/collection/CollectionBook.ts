import type { LevelId, MapNode } from '../map/MapNode';

export type CollectionStatus = 'locked' | 'discoverable' | 'collected' | 'future';

export interface CollectionDetail {
  summary: string;
  tags: readonly string[];
  principle: string;
  formula: string;
  observation: string;
}

export interface CollectionCard {
  levelId: LevelId | null;
  title: string;
  status: CollectionStatus;
  stars: number;
  detail: CollectionDetail | null;
}

const CARD_ORDER: readonly (LevelId | null)[] = [
  '1-1', '1-2', '2-1',
  '2-2', '2-3', '3-1',
  '3-2', null, null,
];

const COLLECTION_DETAILS: Partial<Record<LevelId, CollectionDetail>> = {
  '1-1': {
    summary: '卫星需要沿轨道切线方向前进，\n并达到合适速度，\n才能持续绕行而不坠落或逃逸。',
    tags: ['卫星', '轨道', '速度', '方向', '通信'],
    principle: '重力不断把卫星拉向地球，\n切向速度又让它持续向前。\n两者配合形成稳定轨道。',
    formula: 'v = √(GM / r)\n近地轨道约 7.9 km/s',
    observation: '径向发射会落回地面；速度过低会坠落，\n速度过高会逃逸；合适的切向速度\n可以维持稳定轨道并恢复通信。',
  },
};

const futureCard = (): CollectionCard => ({
  levelId: null,
  title: '新的档案',
  status: 'future',
  stars: 0,
  detail: null,
});

/**
 * 图鉴不单独保存进度；它完全由地图关卡的解锁与星星进度推导。
 */
export const createCollectionCards = (nodes: readonly MapNode[]): CollectionCard[] => {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));

  return CARD_ORDER.map((levelId) => {
    if (!levelId) return futureCard();

    const node = nodeById.get(levelId);
    if (!node) return futureCard();

    const status: CollectionStatus = node.completed
      ? 'collected'
      : node.unlocked
        ? 'discoverable'
        : 'locked';

    return {
      levelId,
      title: node.title,
      status,
      stars: node.stars,
      detail: COLLECTION_DETAILS[levelId] ?? null,
    };
  });
};
