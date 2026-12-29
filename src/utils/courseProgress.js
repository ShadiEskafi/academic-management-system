// src/utils/courseProgress.js
// دوال نقية موحّدة لحساب شجرة المواضيع والعقد الورقية ونسبة الإنجاز وتصعيد حالات الآباء

/**
 * استخراج المواضيع الورقية القابلة للدراسة فقط (بدون أبناء)
 */
export function getLeafTopics(topics = []) {
  if (!Array.isArray(topics) || topics.length === 0) return [];
  const parentIds = new Set(topics.map((t) => t.parent_id).filter(Boolean));
  return topics.filter((t) => !parentIds.has(t.id));
}

/**
 * حساب نسبة الإنجاز ومؤشرات الحالة على العقد الورقية فقط لتطابق Trigger قاعدة البيانات
 */
export function calculateLeafProgress(topics = []) {
  const leafTopics = getLeafTopics(topics);
  const totalTopics = leafTopics.length;
  const completedTopics = leafTopics.filter((t) => t.status === 'completed').length;
  const inProgressTopics = leafTopics.filter((t) => t.status === 'in_progress').length;
  const needsReviewTopics = leafTopics.filter((t) => t.status === 'needs_review').length;
  const progressPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  return {
    totalTopics,
    completedTopics,
    inProgressTopics,
    needsReviewTopics,
    progressPercent,
  };
}

/**
 * بناء شجرة المواضيع الهرمية مرتبة حسب order
 */
export function buildTopicTree(topics = []) {
  const topicMap = new Map();
  const rootTopics = [];

  topics.forEach((topic) => {
    topicMap.set(topic.id, { ...topic, children: [] });
  });

  topics.forEach((topic) => {
    const currentTopic = topicMap.get(topic.id);
    if (!topic.parent_id) {
      rootTopics.push(currentTopic);
      return;
    }
    const parentTopic = topicMap.get(topic.parent_id);
    if (parentTopic) {
      parentTopic.children.push(currentTopic);
    } else {
      rootTopics.push(currentTopic);
    }
  });

  const sortRecursive = (nodes) => {
    nodes.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
    nodes.forEach((node) => sortRecursive(node.children));
  };

  sortRecursive(rootTopics);
  return rootTopics;
}

/**
 * إرجاع قائمة المواضيع الورقية بترتيب DFS مطابق لترتيب عرض الشجرة
 */
export function getOrderedLeafTopics(topics = []) {
  const tree = buildTopicTree(topics);
  const leaves = [];

  const traverse = (node) => {
    if (!node.children || node.children.length === 0) {
      leaves.push(node);
    } else {
      node.children.forEach(traverse);
    }
  };

  tree.forEach(traverse);
  return leaves;
}

/**
 * تسطيح الشجرة بترتيب DFS مع مستوى العمق (لدعم اختيار أي موضوع بعمق 3+ مستويات)
 */
export function flattenTopicTree(topics = []) {
  const tree = buildTopicTree(topics);
  const result = [];

  const traverse = (node, depth = 0) => {
    const isLeaf = !node.children || node.children.length === 0;
    result.push({ ...node, depth, isLeaf });
    if (node.children) {
      node.children.forEach((child) => traverse(child, depth + 1));
    }
  };

  tree.forEach((root) => traverse(root, 0));
  return result;
}

/**
 * حساب الحالات المصعّدة من الأسفل للأعلى عبر جميع مستويات الشجرة (شاملة needs_review)
 */
export function computeCascadedParentStatuses(topics = []) {
  const clone = topics.map((t) => ({ ...t }));
  const byId = new Map(clone.map((t) => [t.id, t]));
  const parentMap = new Map();

  clone.forEach((t) => {
    if (t.parent_id) {
      if (!parentMap.has(t.parent_id)) parentMap.set(t.parent_id, []);
      parentMap.get(t.parent_id).push(t);
    }
  });

  for (let pass = 0; pass < 10; pass++) {
    let changed = false;

    parentMap.forEach((children, parentId) => {
      const parentTopic = byId.get(parentId);
      if (!parentTopic) return;

      const allCompleted = children.every((c) => c.status === 'completed');
      const anyActive = children.some(
        (c) =>
          c.status === 'in_progress' ||
          c.status === 'completed' ||
          c.status === 'needs_review'
      );

      const nextStatus = allCompleted
        ? 'completed'
        : anyActive
        ? 'in_progress'
        : 'not_started';

      if (parentTopic.status !== nextStatus) {
        parentTopic.status = nextStatus;
        changed = true;
      }
    });

    if (!changed) break;
  }

  return clone;
}
