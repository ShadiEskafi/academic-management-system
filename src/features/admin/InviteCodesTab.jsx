import { useState } from 'react';
import { Sparkles, Copy, Edit3, Trash2, Check, X, ShieldCheck, Shield, Plus } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';

function formatDate(dateString) {
  if (!dateString) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(dateString));
  } catch {
    return dateString;
  }
}

export function InviteCodesTab({
  inviteCodes,
  metrics,
  onCopyCode,
  onViewCodeUsers,
  onToggleStatus,
  onSaveCode,
  onDeleteCode,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ code: '', name: '', notes: '', max_uses: '' });
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState(null);
  const [delSaving, setDelSaving] = useState(false);

  function openCreate() {
    setEditing(null);
    setForm({ code: '', name: '', notes: '', max_uses: '' });
    setFormErr('');
    setModalOpen(true);
  }

  function openEdit(c) {
    setEditing(c);
    setForm({
      code: c.code || '',
      name: c.name || '',
      notes: c.notes || '',
      max_uses: c.max_uses != null ? String(c.max_uses) : '',
    });
    setFormErr('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const code = form.code.trim().toUpperCase();
    const name = form.name.trim();
    if (!code || !name) {
      setFormErr('يرجى إدخال الكود واسم الجهة أو الشريك.');
      return;
    }
    setSaving(true);
    setFormErr('');
    const err = await onSaveCode(editing?.id || null, {
      code,
      name,
      notes: form.notes.trim(),
      max_uses: form.max_uses ? Number(form.max_uses) : null,
    });
    setSaving(false);
    if (err) setFormErr(err.message || 'حدث خطأ أثناء حفظ الكود.');
    else setModalOpen(false);
  }

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-amber">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-fg">إدارة أكواد الدعوة والشراكات</h2>
              <p className="text-xs text-fg-secondary">
                إنشاء وتعديل أكواد الشركاء مع تحديد الحد الأقصى للاستخدام والتحكم في الاعتماد الفوري.
              </p>
            </div>
          </div>
          <Button onClick={openCreate}>
            <Plus size={16} />
            <span>إضافة كود دعوة جديد</span>
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-elevated/50 p-3.5">
            <span className="text-xs text-fg-tertiary">إجمالي الأكواد</span>
            <div className="mt-1 text-2xl font-extrabold text-fg tabular-nums">{inviteCodes.length}</div>
          </div>
          <div className="rounded-xl border border-line bg-elevated/50 p-3.5">
            <span className="text-xs text-fg-tertiary">الأكواد النشطة</span>
            <div className="mt-1 text-2xl font-extrabold text-emerald tabular-nums">{metrics.activeCodes || 0}</div>
          </div>
          <div className="rounded-xl border border-line bg-elevated/50 p-3.5">
            <span className="text-xs text-fg-tertiary">المنضمون عبر الأكواد</span>
            <div className="mt-1 text-2xl font-extrabold text-amber tabular-nums">{metrics.totalStudentsWithCodes || 0}</div>
          </div>
        </div>
      </Card>

      {inviteCodes.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={28} />}
          title="لا توجد أكواد دعوة بعد"
          description="أضف أول كود دعوة للشركاء أو المجتمعات الطلابية."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-elevated/50 text-xs font-semibold text-fg-secondary">
                <th className="px-4 py-3 text-right">الكود</th>
                <th className="px-4 py-3 text-right">الجهة / الشريك</th>
                <th className="px-4 py-3 text-right">الاستخدام</th>
                <th className="px-4 py-3 text-right">الحالة</th>
                <th className="px-4 py-3 text-right">تاريخ الإنشاء</th>
                <th className="w-48 px-4 py-3 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {inviteCodes.map((item) => {
                const count = metrics.codeUsageMap?.[item.id] || 0;
                const isActive = Boolean(item.is_active);
                return (
                  <tr key={item.id} className="hover:bg-elevated/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="amber" className="font-mono bidi-plaintext" dir="ltr">
                          {item.code}
                        </Badge>
                        <Button
                          variant="icon"
                          className="h-6 w-6"
                          aria-label="نسخ الكود"
                          onClick={() => onCopyCode(item.code)}
                        >
                          <Copy size={13} />
                        </Button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-bold text-fg">{item.name}</div>
                      {item.notes && <div className="text-[11px] text-fg-tertiary">{item.notes}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onViewCodeUsers(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-elevated px-2.5 py-1 text-xs font-semibold text-fg hover:border-line-amber cursor-pointer tabular-nums"
                      >
                        <span>{count}</span>
                        {item.max_uses != null && (
                          <span className="text-fg-tertiary">/ {item.max_uses}</span>
                        )}
                        <span className="text-fg-tertiary">طالب</span>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      {isActive ? (
                        <Badge variant="emerald">
                          <Check size={12} /> نشط
                        </Badge>
                      ) : (
                        <Badge variant="neutral">
                          <X size={12} /> متوقف
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-tertiary whitespace-nowrap">
                      {formatDate(item.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onToggleStatus(item.id, !isActive, item.code)}
                        >
                          {isActive ? <ShieldCheck size={13} /> : <Shield size={13} />}
                          <span>{isActive ? 'إيقاف' : 'تفعيل'}</span>
                        </Button>
                        <Button variant="icon" aria-label="تعديل الكود" onClick={() => openEdit(item)}>
                          <Edit3 size={14} />
                        </Button>
                        <Button
                          variant="icon"
                          className="text-danger hover:bg-danger-soft"
                          aria-label="حذف الكود"
                          onClick={() => setDeleting({ ...item, count })}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        maxWidth="max-w-md"
        title={editing ? 'تعديل كود الدعوة' : 'إضافة كود دعوة جديد'}
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">كود الدعوة *</label>
            <input
              type="text"
              dir="ltr"
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
              placeholder="ISLAND-HEAVEN"
              maxLength={40}
              required
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 font-mono text-sm uppercase text-fg bidi-plaintext"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">اسم الجهة أو الشريك *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              maxLength={100}
              required
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">الحد الأقصى للاستخدام (اختياري)</label>
            <input
              type="number"
              min={1}
              dir="ltr"
              value={form.max_uses}
              onChange={(e) => setForm((f) => ({ ...f, max_uses: e.target.value }))}
              placeholder="اتركه فارغاً للاستخدام المفتوح"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg bidi-plaintext"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">ملاحظات داخلية (اختياري)</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm text-fg"
            />
          </div>

          {formErr && <p className="text-xs text-danger">{formErr}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" loading={saving}>
              <Check size={14} />
              <span>{editing ? 'حفظ التعديلات' : 'إنشاء الكود'}</span>
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`حذف كود ${deleting?.code || ''}`}
        description={
          deleting?.count > 0
            ? `لا يمكن حذف هذا الكود لوجود ${deleting.count} طالب مسجلين باستخدامه. يمكنك إيقافه بدلاً من ذلك.`
            : `هل أنت متأكد من حذف كود الدعوة (${deleting?.code || ''})؟`
        }
        confirmLabel={deleting?.count > 0 ? 'فهمت' : 'تأكيد الحذف'}
        variant={deleting?.count > 0 ? 'secondary' : 'danger'}
        loading={delSaving}
        onConfirm={async () => {
          if (deleting?.count > 0) {
            setDeleting(null);
            return;
          }
          setDelSaving(true);
          await onDeleteCode(deleting.id, deleting.code);
          setDelSaving(false);
          setDeleting(null);
        }}
      />
    </div>
  );
}
