import { ChevronDown, ChevronLeft, Plus, Edit3, Trash2 } from 'lucide-react';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { cn } from '../../utils/cn.js';

const STATUS_META = {
  not_started: { label: 'لم يبدأ', variant: 'neutral' },
  in_progress: { label: 'قيد الدراسة', variant: 'amber' },
  completed: { label: 'مكتمل', variant: 'emerald' },
  needs_review: { label: 'بحاجة مراجعة', variant: 'coral' },
};

export function TopicNode({
  topic,
  currentTopicId,
  expandedIds,
  onToggleExpand,
  onStatusChange,
  onAddChild,
  onEdit,
  onDelete,
  highlightedId,
}) {
  const children = topic.children || [];
  const isParent = children.length > 0;
  const isCurrent = topic.id === currentTopicId;
  const isExpanded = expandedIds.has(topic.id);
  const isHighlighted = highlightedId === topic.id;
  const st = STATUS_META[topic.status] || STATUS_META.not_started;

  return (
    <div id={`topic-node-${topic.id}`} className="w-full" data-current-position={isCurrent ? 'true' : undefined}>
      <div
        className={cn(
          'mb-1.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors',
          isCurrent
            ? 'border-line-amber bg-amber-soft/50'
            : isParent
            ? 'border-line bg-elevated/55'
            : 'border-line bg-surface',
          isHighlighted && 'highlight-current-position'
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isParent ? (
            <button
              type="button"
              onClick={() => onToggleExpand(topic.id)}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? 'طي المواضيع الفرعية' : 'توسيع المواضيع الفرعية'}
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-fg-secondary hover:bg-elevated hover:text-fg cursor-pointer"
            >
              {isExpanded ? <ChevronDown size={15} /> : <ChevronLeft size={15} />}
            </button>
          ) : (
            <span className="w-6 shrink-0" />
          )}

          <span
            className={cn(
              'truncate text-sm',
              isCurrent ? 'font-bold text-amber' : isParent ? 'font-semibold text-fg' : 'text-fg'
            )}
            title={topic.title}
          >
            {topic.title}
          </span>

          {isCurrent && <Badge variant="amber">الموضع الحالي</Badge>}
          {isParent && (
            <Badge variant="neutral" className="tabular-nums text-[11px] px-1.5 py-0">
              {children.length}
            </Badge>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isParent ? (
            <Badge variant={st.variant}>{st.label}</Badge>
          ) : (
            <select
              value={topic.status || 'not_started'}
              onChange={(e) => onStatusChange(topic.id, e.target.value, topic.status)}
              aria-label={`حالة ${topic.title}`}
              className="rounded-lg border border-line bg-canvas px-2 py-1 text-xs font-medium text-fg focus:border-amber focus:outline-none cursor-pointer"
            >
              <option value="not_started">لم يبدأ</option>
              <option value="in_progress">قيد الدراسة</option>
              <option value="completed">مكتمل</option>
              <option value="needs_review">بحاجة مراجعة</option>
            </select>
          )}

          <Button size="sm" variant="ghost" onClick={() => onAddChild(topic)}>
            <Plus size={13} />
            <span className="hidden sm:inline">فرعي</span>
          </Button>
          <Button variant="icon" aria-label="تعديل الموضوع" onClick={() => onEdit(topic)}>
            <Edit3 size={14} />
          </Button>
          <Button
            variant="icon"
            aria-label="حذف الموضوع"
            className="text-danger hover:bg-danger-soft"
            onClick={() => onDelete(topic, isParent, children.length)}
          >
            <Trash2 size={14} />
          </Button>
        </div>
      </div>

      {isParent && isExpanded && (
        <div className="ms-4 border-s-2 border-line ps-3 pb-1">
          {children.map((child) => (
            <TopicNode
              key={child.id}
              topic={child}
              currentTopicId={currentTopicId}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
              onStatusChange={onStatusChange}
              onAddChild={onAddChild}
              onEdit={onEdit}
              onDelete={onDelete}
              highlightedId={highlightedId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
