import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowRight } from 'lucide-react';
import { Card } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
          <ShieldAlert size={30} />
        </div>
        <h1 className="text-xl font-bold text-fg mb-2">غير مصرح بالدخول (403 Forbidden)</h1>
        <p className="text-sm text-fg-secondary leading-relaxed mb-6">
          هذه الصفحة مخصصة لمشرفي منصة مِحْوَر فقط. ليس لدى حسابك الصلاحيات الكافية للوصول إليها.
        </p>
        <Link to="/dashboard">
          <Button variant="primary">
            <ArrowRight size={16} />
            <span>العودة إلى منصة الطالب</span>
          </Button>
        </Link>
      </Card>
    </div>
  );
}
