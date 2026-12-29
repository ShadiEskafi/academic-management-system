import { describe, it, expect } from 'vitest';
import {
  getLeafTopics,
  calculateLeafProgress,
  buildTopicTree,
  getOrderedLeafTopics,
  flattenTopicTree,
  computeCascadedParentStatuses,
} from '../courseProgress.js';

const sampleTopics = [
  { id: 'u1', parent_id: null, title: 'Unit 1', order: 1, status: 'not_started' },
  { id: 'u1-a', parent_id: 'u1', title: 'Lesson 1A', order: 1, status: 'completed' },
  { id: 'u1-b', parent_id: 'u1', title: 'Lesson 1B', order: 2, status: 'not_started' },
  { id: 'u1-b-1', parent_id: 'u1-b', title: 'Sub 1B-1', order: 1, status: 'needs_review' },
  { id: 'u2', parent_id: null, title: 'Unit 2', order: 2, status: 'completed' },
];

describe('courseProgress utilities', () => {
  it('computes progress using leaf topics only', () => {
    const leaves = getLeafTopics(sampleTopics);
    expect(leaves.map((t) => t.id).sort()).toEqual(['u1-a', 'u1-b-1', 'u2']);

    const stats = calculateLeafProgress(sampleTopics);
    expect(stats.totalTopics).toBe(3);
    expect(stats.completedTopics).toBe(2);
    expect(stats.needsReviewTopics).toBe(1);
    expect(stats.progressPercent).toBe(67);
  });

  it('builds sorted DFS tree and flattens with depth for arbitrary nesting', () => {
    const tree = buildTopicTree(sampleTopics);
    expect(tree).toHaveLength(2);
    expect(getOrderedLeafTopics(sampleTopics).map((t) => t.id)).toEqual(['u1-a', 'u1-b-1', 'u2']);

    const flat = flattenTopicTree(sampleTopics);
    const deepest = flat.find((t) => t.id === 'u1-b-1');
    expect(deepest.depth).toBe(2);
    expect(deepest.isLeaf).toBe(true);
  });

  it('cascades parent statuses bottom-up across multiple levels including needs_review', () => {
    const updated = computeCascadedParentStatuses(sampleTopics);
    const byId = new Map(updated.map((t) => [t.id, t.status]));
    expect(byId.get('u1-b')).toBe('in_progress');
    expect(byId.get('u1')).toBe('in_progress');
    expect(byId.get('u2')).toBe('completed');
  });
});
