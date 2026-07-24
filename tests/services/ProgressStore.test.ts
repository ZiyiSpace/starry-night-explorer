import { describe, expect, it } from 'vitest';
import { ProgressStore, type StorageAdapter } from '../../src/services/ProgressStore';

const memoryStorage = (initialValue?: string): StorageAdapter => {
  let value = initialValue ?? null;
  return {
    getItem: () => value,
    setItem: (_key, nextValue) => {
      value = nextValue;
    },
  };
};

describe('ProgressStore', () => {
  it('falls back to default progress for invalid JSON', () => {
    const store = new ProgressStore(memoryStorage('{'));

    expect(store.load()).toEqual({ moonJumpCompleted: false, unlockedKnowledgeIds: [] });
  });

  it('persists the moon knowledge card exactly once', () => {
    const store = new ProgressStore(memoryStorage());
    store.completeMoonJump();
    store.completeMoonJump();

    expect(store.load()).toEqual({
      moonJumpCompleted: true,
      unlockedKnowledgeIds: ['gravity-difference'],
    });
  });
});
