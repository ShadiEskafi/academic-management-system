import { GraduationCap, Plus } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';

export function EmptySemesterWidget({ onGoSemesters }) {
  return (
    <Card className="flex flex-col items-center justify-center px-6 py-14 text-center border-line-amber bg-gradient-to-br from-amber-soft/60 to-transparent">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-line-amber bg-surface text-amber">
        <GraduationCap size={32} />
      </div>
      <h2 className="text-xl font-bold text-fg mb-2">لا يوجد فصل دراسي نشط حالياً</h2>
      <p className="max-w-md text-sm text-fg-secondary leading-relaxed mb-6">
        لوحة التحكم تستعرض الإحصائيات والمقررات الخاصة بالفصل الحالي. أنشئ فصلاً جديداً أو عيّن أحد فصولك كفصل نشط لبدء متابعة تقدمك.
      </p>
      <Button onClick={onGoSemesters}>
        <Plus size={18} />
        <span>الانتقال لإدارة الفصول الدراسية</span>
      </Button>
    </Card>
  );
}
