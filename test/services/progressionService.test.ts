import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  firstUncompletedLevel,
  loadProgress,
  recordLevelResult,
  resetProgress,
} from '../../services/progressionService';

const PROGRESS_KEY = 'wordkey.progress.state';

describe('progressionService', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('records a completed level and unlocks the next when sequential', () => {
    const result = recordLevelResult('payments', 1, 3, true, 120);
    expect(result.unlockedNext).toBe(true);
    const progress = loadProgress();
    expect(progress['payments']).toEqual({
      unlockedLevel: 2,
      completedLevels: [1],
      bestTimeSeconds: { 1: 120 },
    });
  });

  it('does not unlock past the last level, but flags completedAll', () => {
    recordLevelResult('payments', 1, 2, true, 100);
    const result = recordLevelResult('payments', 2, 2, true, 90);
    expect(result.unlockedNext).toBe(false);
    expect(result.completedAll).toBe(true);
  });

  it('merges best times (keeps the minimum)', () => {
    recordLevelResult('payments', 1, 3, true, 120);
    recordLevelResult('payments', 1, 3, true, 95);
    expect(loadProgress()['payments'].bestTimeSeconds[1]).toBe(95);
  });

  it('is idempotent on completedLevels', () => {
    recordLevelResult('payments', 1, 3, true, 120);
    recordLevelResult('payments', 1, 3, true, 120);
    expect(loadProgress()['payments'].completedLevels).toEqual([1]);
  });

  it('firstUncompletedLevel finds the smallest missing level', () => {
    recordLevelResult('payments', 1, 3, true, 100);
    recordLevelResult('payments', 2, 3, true, 100);
    expect(firstUncompletedLevel(loadProgress(), 'payments', 3)).toBe(3);
    expect(firstUncompletedLevel(loadProgress(), 'unknown', 3)).toBe(1);
  });

  it('does not unlock levels out of order when a later level is recorded first', () => {
    // Non-sequential or resumed play can complete a later level; the unlock
    // counter never skips ahead of actual completion order.
    recordLevelResult('payments', 3, 3, true, 100);
    expect(loadProgress()['payments'].unlockedLevel).toBe(1);
  });

  // #191 (split from #166): resetProgress is the user-facing Settings action
  // for wiping progression — it had zero tests.
  describe('resetProgress', () => {
    it('clears progress state so loadProgress returns empty', () => {
      recordLevelResult('payments', 1, 3, true, 100);
      expect(loadProgress()['payments']).toBeDefined();

      resetProgress();

      expect(loadProgress()).toEqual({});
      expect(window.localStorage.getItem(PROGRESS_KEY)).toBeNull();
    });

    it('only removes the progress key, leaving unrelated storage intact', () => {
      recordLevelResult('payments', 1, 3, true, 100);
      window.localStorage.setItem('wordSearchGameHistory', '[{"theme":"x"}]');
      window.localStorage.setItem('wordkey.badges.state', '{"first-find":{}}');

      resetProgress();

      expect(window.localStorage.getItem('wordSearchGameHistory')).toBe('[{"theme":"x"}]');
      expect(window.localStorage.getItem('wordkey.badges.state')).toBe('{"first-find":{}}');
    });

    it('is idempotent when there is nothing to reset', () => {
      expect(() => resetProgress()).not.toThrow();
      expect(loadProgress()).toEqual({});
    });

    it('swallows storage errors instead of throwing into the Settings UI', () => {
      const removeSpy = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new Error('storage unavailable');
      });
      try {
        expect(() => resetProgress()).not.toThrow();
      } finally {
        removeSpy.mockRestore();
      }
    });
  });

  // #191: the 50-domain bound — pin the current eviction policy (oldest
  // inserted domain drops when a NEW domain arrives at cap; existing domains
  // never evict), mirroring the storage-cap discipline of #47/#49.
  describe('domain cap', () => {
    function fillToCap() {
      for (let i = 0; i < 50; i++) {
        recordLevelResult(`domain-${i}`, 1, 1, true, 60);
      }
    }

    it('evicts the oldest domain when a new one arrives at the 50 cap', () => {
      fillToCap();
      expect(Object.keys(loadProgress())).toHaveLength(50);

      recordLevelResult('domain-50', 1, 1, true, 60);

      const progress = loadProgress();
      expect(Object.keys(progress)).toHaveLength(50);
      expect(progress['domain-0']).toBeUndefined();
      expect(progress['domain-49']).toBeDefined();
      expect(progress['domain-50']).toBeDefined();
    });

    it('does not evict anything when recording an existing domain at cap', () => {
      fillToCap();

      recordLevelResult('domain-25', 1, 1, true, 30);

      const progress = loadProgress();
      expect(Object.keys(progress)).toHaveLength(50);
      expect(progress['domain-0']).toBeDefined();
      expect(progress['domain-25'].bestTimeSeconds[1]).toBe(30);
    });
  });

  // #191: corrupt persisted state must degrade to empty progress, never throw
  // into the serve home that reads it on every render.
  describe('corrupt storage', () => {
    it('returns empty progress for unparseable JSON', () => {
      window.localStorage.setItem(PROGRESS_KEY, '{not json');

      expect(() => loadProgress()).not.toThrow();
      expect(loadProgress()).toEqual({});
    });

    it('returns empty progress for non-object JSON payloads', () => {
      for (const raw of ['"just a string"', '42', 'null', 'true']) {
        window.localStorage.setItem(PROGRESS_KEY, raw);
        expect(loadProgress()).toEqual({});
      }
    });

    it('recovers: recording after corruption overwrites with valid state', () => {
      window.localStorage.setItem(PROGRESS_KEY, '{broken');

      const result = recordLevelResult('payments', 1, 3, true, 100);

      expect(result.unlockedNext).toBe(true);
      expect(loadProgress()['payments'].completedLevels).toEqual([1]);
    });

    it('returns empty progress when storage read throws', () => {
      const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('storage unavailable');
      });
      try {
        expect(loadProgress()).toEqual({});
      } finally {
        getSpy.mockRestore();
      }
    });

    it('still reports the unlock result when the save throws', () => {
      const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('quota exceeded');
      });
      try {
        const result = recordLevelResult('payments', 1, 3, true, 100);
        expect(result).toEqual({ unlockedNext: true, completedAll: false });
      } finally {
        setSpy.mockRestore();
      }
    });
  });
});
