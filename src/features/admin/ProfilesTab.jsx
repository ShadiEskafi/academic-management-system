import { Shield, GraduationCap } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';

function formatDate(dateString) {
  if (!dateString) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateString));
  } catch {
    return dateString;
  }
}

export function ProfilesTab({ profiles = [] }) {
  return (
    <Card className="overflow-x-auto p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
        <h3 className="text-base font-bold text-fg">
          قاعدة بيانات المستخدمين المسجلين (<span className="tabular-nums">{profiles.length}</span>)
        </h3>
        <span className="text-xs text-fg-tertiary">مؤشر الحسابات ذات الصلاحيات والطلاب</span>
      </div>

      {profiles.length === 0 ? (
        <p className="p-10 text-center text-sm text-fg-secondary">لا توجد ملفات تعريف مسجلة حتى الآن.</p>
      ) : (
        <table className="w-full min-w-[700px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-elevated/50 text-xs font-semibold text-fg-secondary">
              <th className="px-4 py-3 text-right">المستخدم</th>
              <th className="px-4 py-3 text-right">الرتبة</th>
              <th className="px-4 py-3 text-right">الجامعة والتخصص</th>
              <th className="px-4 py-3 text-right">رقم المقعد</th>
              <th className="px-4 py-3 text-right">تاريخ الانضمام</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {profiles.map((p) => {
              const isAdmin = p.role === 'admin';
              return (
                <tr key={p.id} className="hover:bg-elevated/30">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-fg">{p.full_name || 'بدون اسم'}</div>
                    <div className="font-mono text-[11px] text-fg-tertiary bidi-plaintext" dir="ltr">
                      {p.id}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {isAdmin ? (
                      <Badge variant="amber">
                        <Shield size={12} /> مشرف النظام (Admin)
                      </Badge>
                    ) : (
                      <Badge variant="info">
                        <GraduationCap size={12} /> طالب (Student)
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-xs font-semibold text-fg">{p.university || '—'}</div>
                    <div className="text-[11px] text-fg-tertiary">{p.major || '—'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="neutral" className="font-mono tabular-nums bidi-plaintext" dir="ltr">
                      #{p.seat_number ?? '—'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-fg-tertiary whitespace-nowrap">
                    {formatDate(p.created_at)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Card>
  );
}
