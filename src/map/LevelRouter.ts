import {
  createMapNodes,
  getMapNodeDefinition,
  type LevelId,
  type MapNode,
} from './MapNode';
import { StarManager, type StarAwardResult } from './StarManager';

export interface SceneNavigator {
  start(sceneKey: string, data?: object): void;
}

export interface LevelCompletionResult {
  award: StarAwardResult;
  completedNode: MapNode;
  newlyUnlockedIds: LevelId[];
}

export class LevelRouter {
  constructor(
    private readonly navigator: SceneNavigator,
    private readonly stars: StarManager,
    private readonly mapSceneKey = 'MenuScene',
  ) {}

  getNodes(): MapNode[] {
    return createMapNodes(this.stars.getProgress());
  }

  openLevel(levelId: LevelId): boolean {
    const node = this.getNodes().find((candidate) => candidate.id === levelId);
    if (!node?.unlocked || !node.sceneKey) return false;

    this.navigator.start(node.sceneKey, { levelId });
    return true;
  }

  completeLevel(levelId: LevelId, earnedStars: number): LevelCompletionResult {
    const before = this.getNodes();
    const award = this.stars.awardStars(levelId, earnedStars);
    const after = this.getNodes();
    const completedNode = after.find((node) => node.id === levelId);

    if (!completedNode) {
      throw new Error(`Unknown level: ${levelId}`);
    }

    const previouslyUnlockedIds = new Set(
      before.filter((node) => node.unlocked).map((node) => node.id),
    );
    const newlyUnlockedIds = after
      .filter((node) => node.unlocked && !previouslyUnlockedIds.has(node.id))
      .map((node) => node.id);

    return { award, completedNode, newlyUnlockedIds };
  }

  completeAndReturnToMap(levelId: LevelId, earnedStars: number): LevelCompletionResult {
    const result = this.completeLevel(levelId, earnedStars);
    this.navigator.start(this.mapSceneKey, {
      completedLevelId: levelId,
      stars: result.award.currentStars,
      newlyUnlockedIds: result.newlyUnlockedIds,
    });
    return result;
  }

  returnToMap(): void {
    this.navigator.start(this.mapSceneKey);
  }

  canOpenLevel(levelId: LevelId): boolean {
    const definition = getMapNodeDefinition(levelId);
    if (!definition?.sceneKey) return false;
    return this.getNodes().some((node) => node.id === levelId && node.unlocked);
  }
}
