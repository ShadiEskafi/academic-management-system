import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Zap,
  Calendar,
  Check,
  FolderTree,
  User,
  Menu,
  X,
  ChevronDown,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useForcedDarkTheme } from '../context/ThemeContext.jsx';
import { MihwarLogo } from '../components/ui/MihwarLogo.jsx';
import { WaitlistModal } from '../features/waitlist/WaitlistModal.jsx';
import { ActivationModal } from '../features/waitlist/ActivationModal.jsx';
import '../styles/landing.css';

const FAQ_ITEMS = [
  {
    code: 'سؤال 01',
    q: 'هل النظام يتعارض مع جدول محاضراتي بالجامعة؟',
    a: 'لا، النظام يقفل مواعيد محاضراتك أولاً ويوزع المذاكرة فقط في الفراغات الحقيقية مع فترات راحة كافية لدراسة بنشاط وبدون إرهاق.',
  },
  {
    code: 'سؤال 02',
    q: 'هل يتم حفظ إنجازي ومكان وقوفي سحابياً؟',
    a: 'نعم، كل درس وكل ثانية بالمؤقت تُحفظ لحظياً عبر السحابة وتقدر ترجع من أي جهاز بنقرة واحدة وبدون أي ضياع لوقتك.',
  },
  {
    code: 'سؤال 03',
    q: 'كيف يضمن النظام إني أخلّص المادة بدون زنقة الفاينل؟',
    a: 'بمجرد تسجيل موعد الاختبار، مِحْوَر يحسب الأيام المتبقية تلقائياً ويراقب أوزان المواد ويرفع ساعاتها تدريجياً لإنهاء المقرر ومراجعته قبل الامتحان بروقان.',
  },
  {
    code: 'سؤال 04',
    q: 'هل يحتاج مِحْوَر إلى تنزيل برامج أو تطبيقات خارجية؟',
    a: 'لا، يعمل مباشرة وسريعاً عبر أي متصفح على اللابتوب والموبايل والآيباد بدون تحميل أي برامج ثقيلة أو استهلاك لموارد جهازك.',
  },
];

function formatChrono(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function LandingPage() {
  useForcedDarkTheme();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [chronoSeconds, setChronoSeconds] = useState(42 * 60 + 18);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [activationOpen, setActivationOpen] = useState(false);
  const [modalEmail, setModalEmail] = useState('');

  const pageRef = useRef(null);
  const navbarRef = useRef(null);

  // Live ascending chronometer
  useEffect(() => {
    const id = setInterval(() => setChronoSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Scroll reveal via IntersectionObserver
  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const els = root.querySelectorAll('.landing-reveal');
    const obs = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  // Close mobile drawer on escape, outside click, or desktop resize
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    const onDocClick = (e) => {
      if (drawerOpen && navbarRef.current && !navbarRef.current.contains(e.target)) {
        setDrawerOpen(false);
      }
    };
    const onResize = () => {
      if (window.innerWidth > 860) setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onDocClick);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onDocClick);
      window.removeEventListener('resize', onResize);
    };
  }, [drawerOpen]);

  function handlePointerMove(e) {
    const el = pageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  }

  function scrollToSection(e, id) {
    e.preventDefault();
    setDrawerOpen(false);
    const target = pageRef.current?.querySelector(`#${id}`);
    if (target) target.scrollIntoView({ behavior: 'smooth' });
  }

  function openWaitlist() {
    setDrawerOpen(false);
    setActivationOpen(false);
    setWaitlistOpen(true);
  }

  function openActivation() {
    setDrawerOpen(false);
    setWaitlistOpen(false);
    setActivationOpen(true);
  }

  return (
    <div ref={pageRef} className="landing-page" onPointerMove={handlePointerMove}>
      <div className="landing-spotlight-layer" aria-hidden="true">
        <div className="spotlight-glow" />
        <div className="spotlight-dots" />
      </div>

      {/* Navbar */}
      <header ref={navbarRef} className="landing-navbar">
        <div className="landing-container landing-navbar-inner">
          <Link to="/" className="landing-brand" aria-label="مِحْوَر | Mihwar">
            <MihwarLogo size={28} />
          </Link>

          <nav className="landing-nav-links" aria-label="أقسام الصفحة">
            <a href="#capacity-section" className="landing-nav-link" onClick={(e) => scrollToSection(e, 'capacity-section')}>
              تنظيم الأسبوع
            </a>
            <a href="#checkpoint-section" className="landing-nav-link" onClick={(e) => scrollToSection(e, 'checkpoint-section')}>
              تقسيم المواد
            </a>
            <a href="#crunch-section" className="landing-nav-link" onClick={(e) => scrollToSection(e, 'crunch-section')}>
              ميزان الامتحانات
            </a>
            <a href="#audit-section" className="landing-nav-link" onClick={(e) => scrollToSection(e, 'audit-section')}>
              ليش مِحْوَر؟
            </a>
            <a href="#faq-section" className="landing-nav-link" onClick={(e) => scrollToSection(e, 'faq-section')}>
              الأسئلة الشائعة
            </a>
          </nav>

          <div className="landing-nav-actions">
            {user ? (
              <Link to={isAdmin ? '/admin' : '/dashboard'} className="landing-nav-pill-btn">
                <LayoutDashboard size={14} />
                <span>{isAdmin ? 'لوحة الإدارة' : 'لوحة التحكم'}</span>
              </Link>
            ) : (
              <>
                <Link to="/login" className="landing-nav-ghost-link">
                  <span className="nav-ghost-full">تسجيل الدخول</span>
                  <span className="nav-ghost-compact">دخول</span>
                </Link>
                <button type="button" className="landing-nav-secondary-btn" onClick={openActivation}>
                  <span className="nav-secondary-full">تفعيل مقعدك</span>
                  <span className="nav-secondary-compact">تفعيل</span>
                </button>
                <button type="button" className="landing-nav-pill-btn" onClick={openWaitlist}>
                  <span className="pill-sparkle"><Sparkles size={14} /></span>
                  <span className="nav-pill-full">احجز مقعدك</span>
                  <span className="nav-pill-compact">احجز</span>
                  <span className="pill-arrow" aria-hidden="true">&larr;</span>
                </button>
              </>
            )}

            <button
              type="button"
              className="landing-menu-toggle"
              aria-label="تبديل القائمة"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((v) => !v)}
            >
              {drawerOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <div className={`landing-mobile-drawer ${drawerOpen ? 'is-open' : ''}`} aria-hidden={!drawerOpen}>
          <nav className="landing-drawer-nav" aria-label="روابط الموبايل">
            <a href="#capacity-section" className="landing-drawer-link" onClick={(e) => scrollToSection(e, 'capacity-section')}>
              تنظيم الأسبوع
            </a>
            <a href="#checkpoint-section" className="landing-drawer-link" onClick={(e) => scrollToSection(e, 'checkpoint-section')}>
              تقسيم المواد
            </a>
            <a href="#crunch-section" className="landing-drawer-link" onClick={(e) => scrollToSection(e, 'crunch-section')}>
              ميزان الامتحانات
            </a>
            <a href="#audit-section" className="landing-drawer-link" onClick={(e) => scrollToSection(e, 'audit-section')}>
              ليش مِحْوَر؟
            </a>
            <a href="#faq-section" className="landing-drawer-link" onClick={(e) => scrollToSection(e, 'faq-section')}>
              الأسئلة الشائعة
            </a>
          </nav>
          <div className="landing-drawer-divider" />
          <div className="landing-drawer-actions">
            {user ? (
              <Link to={isAdmin ? '/admin' : '/dashboard'} className="landing-drawer-pill-btn" onClick={() => setDrawerOpen(false)}>
                <LayoutDashboard size={16} />
                <span>{isAdmin ? 'الانتقال للوحة الإدارة' : 'الانتقال للوحة التحكم'}</span>
              </Link>
            ) : (
              <>
                <Link to="/login" className="landing-drawer-ghost-link" onClick={() => setDrawerOpen(false)}>
                  <User size={16} />
                  <span>تسجيل الدخول</span>
                </Link>
                <button type="button" className="landing-drawer-secondary-btn" onClick={openActivation}>
                  <span>تفعيل مقعدك</span>
                </button>
                <button type="button" className="landing-drawer-pill-btn" onClick={openWaitlist}>
                  <span className="pill-sparkle"><Sparkles size={16} /></span>
                  <span>احجز مقعدك وابدأ مجاناً</span>
                  <span className="pill-arrow" aria-hidden="true">&larr;</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="landing-main">
        {/* Hero */}
        <section className="landing-hero">
          <div className="landing-container">
            <div className="hero-badge">
              <span className="pilot-lamp" aria-hidden="true" />
              <span>دفعة الفصل الأول · انضم للطلاب المنظمين الآن</span>
            </div>

            <h1 className="hero-title">
              ليكن لفصلك
              <span className="hero-title-gradient">مِحْوَر</span>
              <br />
              لا ألـــف اتجـــاه
            </h1>

            <p className="hero-desc">
              جدولك، سلايداتك، ومواعيدك في مساحة واحدة. بدل ما تضيع بين مئات الصفحات.. رتّب اللي عليك وابدأ كل يوم بخطوة واضحة بروقان.
            </p>

            <div className="hero-ctas">
              <button type="button" className="landing-waitlist-pill-btn" onClick={openWaitlist}>
                <span className="pill-sparkle"><Sparkles size={16} /></span>
                <span>ابدأ نظّم فصلك الآن (مجاناً)</span>
                <span className="pill-arrow" aria-hidden="true">&larr;</span>
              </button>
              <button type="button" className="saas-btn-secondary" onClick={openWaitlist}>
                <span>احجز مقعدك</span>
              </button>
              <div className="hero-cta-subnote bidi-plaintext" dir="ltr">
                مقاعد الدفعة الأولى محدودة &bull; انضمام مجاني وسريع
              </div>
            </div>

            {/* Floating HUD Card */}
            <div className="floating-hud-wrapper landing-reveal">
              <div className="floating-hud-card">
                <div className="hud-header-bar">
                  <div className="hud-dots" aria-hidden="true">
                    <span /><span /><span />
                  </div>
                  <div className="hud-title-text">جلسة تركيز جارية</div>
                </div>

                <div className="hud-body">
                  <div className="hud-session-panel">
                    <div className="hud-session-top">
                      <span className="hud-course-tag bidi-plaintext" dir="ltr">CS-301: DATA_STRUCTURES</span>
                      <span className="hud-crunch-badge">
                        <Zap size={13} />
                        <span>امتحان وشيك بعد 9 أيام (تركيز مضاعف)</span>
                      </span>
                    </div>

                    <div className="hud-session-main">
                      <div className="hud-topic-col">
                        <div className="hud-topic-breadcrumb">
                          الوحدة 3: الأشجار المتوازنة &larr; محاضرة 4: فحص اتزان الدوران (Rotation Check)
                        </div>
                        <div className="hud-progress-track">
                          <div className="hud-progress-fill" style={{ width: '68%' }} />
                        </div>
                        <div className="hud-progress-label">
                          <span>إنجاز الدرس: 68%</span> &bull; <span>المتبقي: 18 دقيقة</span>
                        </div>
                      </div>

                      <div className="hud-chrono-box">
                        <div className="mockup-timer-clock bidi-plaintext" dir="ltr">
                          {formatChrono(chronoSeconds)}
                        </div>
                        <div className="hud-chrono-status">
                          <span className="pilot-lamp" aria-hidden="true" />
                          <span>مؤقت تركيز فعّال</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="hud-footer-strip">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Calendar size={14} />
                      <span>الجلسة القادمة: أنظمة التشغيل (OS) - اليوم 06:30 م</span>
                    </div>
                    <div style={{ fontFamily: 'var(--saas-font-mono)', fontSize: 11, color: 'var(--saas-emerald)' }}>
                      مكان وقوفك محفوظ بالثانية
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Proof strip */}
        <section className="minimal-proof-strip landing-reveal" aria-label="مؤشرات أداء مِحْوَر للطلاب">
          <div className="landing-container">
            <div className="proof-strip-inner" style={{ justifyContent: 'space-around' }}>
              <div className="proof-item">
                <span className="pilot-lamp" aria-hidden="true" />
                <strong style={{ color: 'var(--saas-amber)', fontWeight: 700, marginInlineEnd: 4 }}>+8 ساعات</strong>
                <span>توفير من السهر العشوائي أسبوعياً</span>
              </div>
              <span className="proof-sep" aria-hidden="true">/</span>
              <div className="proof-item">
                <span style={{ color: 'var(--saas-cyan)' }} aria-hidden="true">&bull;</span>
                <strong style={{ color: 'var(--saas-cyan)', fontWeight: 700, marginInlineEnd: 4 }}>100%</strong>
                <span>مصمم للمواد الجامعية المضغوطة</span>
              </div>
              <span className="proof-sep" aria-hidden="true">/</span>
              <div className="proof-item">
                <span style={{ color: 'var(--saas-emerald)' }} aria-hidden="true">&bull;</span>
                <strong style={{ color: 'var(--saas-emerald)', fontWeight: 700, marginInlineEnd: 4 }}>Batch-01</strong>
                <span>تفعيل فوري لمقاعد الدفعة الأولى</span>
              </div>
            </div>
          </div>
        </section>

        {/* Capacity Section */}
        <section id="capacity-section" className="section-wrapper landing-reveal">
          <div className="landing-container">
            <div className="section-header">
              <span className="section-eyebrow">[توزيع متوازن]</span>
              <h2 className="section-title">رتّب أسبوعك بدون زنقة: ساعتين باليوم بتكفي</h2>
              <p className="section-subtext">
                من المحاضرة القادمة إلى أقرب تسليم: لوحة تجمع التفاصيل، وتترك لك مساحة لاتخاذ القرار. النظام يقرأ أوقات فراغك الحقيقية ويوزع ساعات دراستك فيها بروقان وبصفر تعارض.
              </p>
            </div>

            <div className="capacity-widget-card">
              <div className="capacity-grid">
                <div className="capacity-day-col">
                  <div className="capacity-day-header">الأحد (SUN)</div>
                  <div className="capacity-block capacity-block-locked">
                    <strong className="bidi-plaintext" dir="ltr">08:00 - 10:00</strong>
                    <span>محاضرة جامعية: فيزياء</span>
                    <span style={{ fontSize: 9, opacity: 0.7 }}>[محاضرة جامعية مقفلة]</span>
                  </div>
                  <div className="capacity-block capacity-block-buffer"><span>استراحة وتفريغ ذهني (30 دقيقة)</span></div>
                  <div className="capacity-block capacity-block-mihwar">
                    <strong className="bidi-plaintext" dir="ltr">10:30 - 12:30</strong>
                    <span>مِحْوَر: هياكل بيانات</span>
                    <span style={{ fontSize: 9, fontWeight: 700 }}>[موزعة تلقائياً بروقان]</span>
                  </div>
                  <div className="capacity-block capacity-block-buffer"><span>فراغ جامعي</span></div>
                </div>

                <div className="capacity-day-col">
                  <div className="capacity-day-header">الإثنين (MON)</div>
                  <div className="capacity-block capacity-block-mihwar">
                    <strong className="bidi-plaintext" dir="ltr">09:00 - 11:00</strong>
                    <span>مِحْوَر: نظم تشغيل</span>
                    <span style={{ fontSize: 9, fontWeight: 700 }}>[تركيز مكثف 2.5x]</span>
                  </div>
                  <div className="capacity-block capacity-block-locked">
                    <strong className="bidi-plaintext" dir="ltr">11:30 - 01:30</strong>
                    <span>مختبر برمجيات</span>
                    <span style={{ fontSize: 9, opacity: 0.7 }}>[مختبر مقفل]</span>
                  </div>
                  <div className="capacity-block capacity-block-buffer"><span>استراحة غداء</span></div>
                </div>

                <div className="capacity-day-col">
                  <div className="capacity-day-header">الثلاثاء (TUE)</div>
                  <div className="capacity-block capacity-block-locked">
                    <strong className="bidi-plaintext" dir="ltr">08:00 - 10:00</strong>
                    <span>محاضرة جامعية: فيزياء</span>
                    <span style={{ fontSize: 9, opacity: 0.7 }}>[محاضرة مقفلة]</span>
                  </div>
                  <div className="capacity-block capacity-block-mihwar">
                    <strong className="bidi-plaintext" dir="ltr">10:30 - 12:00</strong>
                    <span>مِحْوَر: هندسة برمجيات</span>
                    <span style={{ fontSize: 9, fontWeight: 700 }}>[توزيع متكافئ]</span>
                  </div>
                  <div className="capacity-block capacity-block-mihwar">
                    <strong className="bidi-plaintext" dir="ltr">02:00 - 03:30</strong>
                    <span>مِحْوَر: احتمالات وإحصاء</span>
                    <span style={{ fontSize: 9, fontWeight: 700 }}>[موزعة تلقائياً]</span>
                  </div>
                </div>

                <div className="capacity-day-col">
                  <div className="capacity-day-header">الأربعاء (WED)</div>
                  <div className="capacity-block capacity-block-buffer"><span>فترة فراغ صباحية</span></div>
                  <div className="capacity-block capacity-block-mihwar">
                    <strong className="bidi-plaintext" dir="ltr">10:00 - 12:30</strong>
                    <span>مِحْوَر: نظم تشغيل مكثف</span>
                    <span style={{ fontSize: 9, fontWeight: 700 }}>[أولوية امتحان]</span>
                  </div>
                  <div className="capacity-block capacity-block-locked">
                    <strong className="bidi-plaintext" dir="ltr">01:00 - 03:00</strong>
                    <span>مشروع تخرج / تدريب</span>
                    <span style={{ fontSize: 9, opacity: 0.7 }}>[التزام مقفل]</span>
                  </div>
                </div>

                <div className="capacity-day-col">
                  <div className="capacity-day-header">الخميس (THU)</div>
                  <div className="capacity-block capacity-block-mihwar">
                    <strong className="bidi-plaintext" dir="ltr">09:00 - 11:30</strong>
                    <span>مِحْوَر: مراجعة أسبوعية</span>
                    <span style={{ fontSize: 9, fontWeight: 700 }}>[تثبيت وإنجاز]</span>
                  </div>
                  <div className="capacity-block capacity-block-buffer"><span>نهاية الأسبوع الأكاديمي بروقان</span></div>
                </div>
              </div>

              <div className="capacity-footer-bar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="pilot-lamp" aria-hidden="true" />
                  <span>ساعات التفرغ المخصصة للدراسة: <strong>16.5 ساعة أسبوعياً</strong> موزعة بهدوء ومرونة.</span>
                </div>
                <div style={{ fontFamily: 'var(--saas-font-mono)', fontSize: 11, color: 'var(--saas-emerald)' }}>
                  توزيع ذكي بدون أي تصادم مع محاضراتك الجامعية
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Course Breakdown Tree Section */}
        <section id="checkpoint-section" className="section-wrapper landing-reveal">
          <div className="landing-container">
            <div className="section-header">
              <span className="section-eyebrow">[تقسيم مريح]</span>
              <h2 className="section-title">المادة مش جبل مسكّر.. قسّمها لمحطات صغيرة وخلّصها بروقان.</h2>
              <p className="section-subtext">
                بدل ما تنصدم بملف 400 صفحة يسد نفسك وتأجل للدقيقة 90.. مِحْوَر يفكك لك المقرر لدروس واضحة: تخلّص درسك، تشطبه، وتشوف نسبة إنجازك تكبر أمامك خطوة بخطوة.
              </p>
            </div>

            <div className="tree-widget-card">
              <div className="tree-course-header">
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: 16, color: 'var(--saas-text)' }}>
                    خوارزميات وهياكل بيانات (CS-202)
                  </h3>
                  <span style={{ fontSize: 12, color: 'var(--saas-text-muted)' }}>
                    الفصل الدراسي الحالي &bull; 4 ساعات معتمدة
                  </span>
                </div>
                <div style={{ fontFamily: 'var(--saas-font-mono)', fontSize: 12, color: 'var(--saas-emerald)', background: 'var(--saas-emerald-soft)', padding: '4px 10px', borderRadius: 'var(--saas-radius-sm)', border: '1px solid var(--saas-border-emerald)' }}>
                  نسبة الإنجاز: 74%
                </div>
              </div>

              <div className="tree-branch-group">
                <div className="tree-unit-row is-completed">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Check size={15} style={{ color: 'var(--saas-emerald)' }} />
                    <span>الوحدة 1: تحليل تعقيد الخوارزميات (Asymptotic Notation)</span>
                  </div>
                  <span style={{ fontSize: 11, fontFamily: 'var(--saas-font-mono)' }}>[تم إنجاز 4/4 محاضرات]</span>
                </div>

                <div className="tree-unit-row is-completed">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Check size={15} style={{ color: 'var(--saas-emerald)' }} />
                    <span>الوحدة 2: هياكل البيانات المترابطة والقوائم والمكدسات (Stacks &amp; Queues)</span>
                  </div>
                  <span style={{ fontSize: 11, fontFamily: 'var(--saas-font-mono)' }}>[تم إنجاز 6/6 محاضرات]</span>
                </div>

                <div className="tree-unit-row" style={{ borderColor: 'var(--saas-border-emerald)', color: 'var(--saas-text)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FolderTree size={15} style={{ color: 'var(--saas-emerald)' }} />
                    <strong>الوحدة 3: الأشجار المتوازنة وأشجار البحث الثنائية (Balanced Trees)</strong>
                  </div>
                  <span style={{ fontSize: 11, fontFamily: 'var(--saas-font-mono)', color: 'var(--saas-emerald)' }}>
                    [المحطة الحالية &bull; 3 من 5]
                  </span>
                </div>

                <div className="tree-sub-items">
                  <div className="tree-lecture-node">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Check size={14} style={{ color: 'var(--saas-emerald)' }} />
                      <span>محاضرة 1: خصائص Binary Search Trees والمطابقة الخطية</span>
                    </div>
                    <span style={{ color: 'var(--saas-emerald)' }}>مكتملة</span>
                  </div>

                  <div className="tree-lecture-node">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Check size={14} style={{ color: 'var(--saas-emerald)' }} />
                      <span>محاضرة 2: شجرة AVL وحساب معامل التوازن (Balance Factor)</span>
                    </div>
                    <span style={{ color: 'var(--saas-emerald)' }}>مكتملة</span>
                  </div>

                  <div className="tree-lecture-node is-active-checkpoint">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="pilot-lamp" aria-hidden="true" />
                      <div>
                        <strong style={{ color: '#ffffff' }}>محاضرة 3: الدوران الأحادي والمزدوج (Left/Right Rotations)</strong>
                        <div style={{ fontSize: 11, color: 'var(--saas-emerald)', marginTop: 2 }}>
                          آخر نقطة توقف محفوظة: الدقيقة 18:40 من أصل 35:00
                        </div>
                      </div>
                    </div>
                    <span className="tree-resume-pill">مكان وقوفك محفوظ &bull; 18:40</span>
                  </div>

                  <div className="tree-lecture-node">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ color: 'var(--saas-text-dim)' }}>&bull;</span>
                      <span>محاضرة 4: أشجار Red-Black Trees ومقارنة التعقيد الزمني</span>
                    </div>
                    <span style={{ opacity: 0.5 }}>المحطة القادمة</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Crunch Section */}
        <section id="crunch-section" className="section-wrapper landing-reveal">
          <div className="landing-container">
            <div className="section-header">
              <span className="section-eyebrow">[دراسة بذكاء]</span>
              <h2 className="section-title">اعرف وزن كل درس بالامتحان.. ولا تضيّع ليلتك ع الفاضي!</h2>
              <p className="section-subtext">
                مش شطارة تسهر ليلة كاملة ع أصعب شابتر، وتتفاجأ بنص الامتحان ع الدرس اللي طنشته! مِحْوَر يحسب لك وزن كل درس بدرجات الفاينل والميدتيرم لتركز جهدك ع اللي بجيب معدل.
              </p>
            </div>

            <div className="crunch-grid">
              <div className="crunch-card">
                <div>
                  <div className="crunch-card-top">
                    <span className="bidi-plaintext" dir="ltr" style={{ fontFamily: 'var(--saas-font-mono)', fontSize: 12, color: 'var(--saas-amber)', fontWeight: 700 }}>
                      CS-311: OPERATING_SYSTEMS
                    </span>
                    <span className="crunch-status-badge crunch-high">باقي 9 أيام [تركيز مكثف 2.5x]</span>
                  </div>
                  <h4 style={{ margin: '0 0 8px', fontSize: 16, color: 'var(--saas-text)' }}>
                    نظم التشغيل والعمليات المتزامنة (OS)
                  </h4>
                  <p style={{ fontSize: 13, color: 'var(--saas-text-secondary)', lineHeight: 1.6, margin: 0 }}>
                    موعد الاختبار النهائي بعد 9 أيام فقط. مِحْوَر ضاعف الساعات المقترحة أسبوعياً تلقائياً من 4 ساعات إلى 10 ساعات وحجز حصص تركيز عالية لتراجع مادتك بدون سهر رعب.
                  </p>
                  <div className="crunch-scale-meter">
                    <div className="crunch-scale-fill fill-high" style={{ width: '82%' }} />
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--saas-text-muted)', borderTop: '1px solid var(--saas-border-subtle)', paddingTop: 12, marginTop: 16 }}>
                  <span>الحصص المقترحة: <strong>5 جلسات / أسبوع</strong></span>
                  <span style={{ color: 'var(--saas-amber)', fontWeight: 700 }}>وزن الامتحان: 2.50x</span>
                </div>
              </div>

              <div className="crunch-card">
                <div>
                  <div className="crunch-card-top">
                    <span className="bidi-plaintext" dir="ltr" style={{ fontFamily: 'var(--saas-font-mono)', fontSize: 12, color: 'var(--saas-cyan)', fontWeight: 700 }}>
                      SWE-201: SOFTWARE_ENGINEERING
                    </span>
                    <span className="crunch-status-badge crunch-normal">باقي 34 يوماً [وتيرة مستقرة 1.0x]</span>
                  </div>
                  <h4 style={{ margin: '0 0 8px', fontSize: 16, color: 'var(--saas-text)' }}>
                    هندسة البرمجيات ودورة حياة النظم (SWE)
                  </h4>
                  <p style={{ fontSize: 13, color: 'var(--saas-text-secondary)', lineHeight: 1.6, margin: 0 }}>
                    موعد الاختبار بعد شهر تقريباً. وتيرة دراسة تراكمية هادئة بمعدل جلستين أسبوعياً لمنع تراكم المحاضرات براحة بال ودون استنزاف طاقتك الذهنية.
                  </p>
                  <div className="crunch-scale-meter">
                    <div className="crunch-scale-fill fill-normal" style={{ width: '35%' }} />
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--saas-text-muted)', borderTop: '1px solid var(--saas-border-subtle)', paddingTop: 12, marginTop: 16 }}>
                  <span>الحصص المقترحة: <strong>جلستان / أسبوع</strong></span>
                  <span style={{ color: 'var(--saas-cyan)', fontWeight: 700 }}>وزن الامتحان: 1.00x</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Audit Ledger Section */}
        <section id="audit-section" className="section-wrapper landing-reveal">
          <div className="landing-container">
            <div className="section-header">
              <span className="section-eyebrow">[مقارنة حقيقية]</span>
              <h2 className="section-title">الجامعة مليانة تفاصيل.. وعقلك مش مخزن سلايدات.</h2>
              <p className="section-subtext">
                شوف الفرق بين فوضى السلايدات اللي تعيشها كل فصل، وبين النظام اللي يريّح راسك ويرفع معدلك.
              </p>
            </div>

            <div className="audit-ledger-box">
              <div className="audit-row audit-row-chaos">
                <span className="audit-tag">[ بدون مِحْوَر ]</span>
                <div className="audit-text">
                  <strong>بقرأ كثير.. بس هل فاهم؟</strong> المذاكرة مش بعدد السلايدات والـ 400 صفحة. تسهر ليلة كاملة ع أصعب شابتر ما عليه غير علامتين، وتتفاجأ بنص الامتحان ع الدرس اللي طنشته!
                </div>
              </div>
              <div className="audit-row audit-row-calibrated">
                <span className="audit-tag">[ مع مِحْوَر ]</span>
                <div className="audit-text">
                  <strong>من قراءة صامتة إلى فهم حقيقي:</strong> توزيع وقتك حسب ثقل علامات الامتحان وموعده، عشان تضمن أعلى معدل بأقل مجهود وتوتر وتضمن استرجاعه بالامتحان.
                </div>
              </div>
              <div className="audit-row audit-row-chaos">
                <span className="audit-tag">[ بدون مِحْوَر ]</span>
                <div className="audit-text">
                  <strong>شو أدرس الآن؟</strong> لما تتراكم الواجبات والكويزات، تبدأ قعدتك ع المكتب بسؤال يضيّع نص ساعة: &quot;وين كنت واصل ومن وين أبلش؟&quot; وتتشتت بالتلفون وتأجل.
                </div>
              </div>
              <div className="audit-row audit-row-calibrated">
                <span className="audit-tag">[ مع مِحْوَر ]</span>
                <div className="audit-text">
                  <strong>مكان وقوفك محفوظ:</strong> كبسة زر وحدة ترجعك فوراً للدرس والدقيقة اللي وقفت عندها بآخر جلسة، وتدخل بصلب الموضوع فوراً بيوم مرتب حول أولوياتك.
                </div>
              </div>
              <div className="audit-row audit-row-chaos">
                <span className="audit-tag">[ بدون مِحْوَر ]</span>
                <div className="audit-text">
                  <strong>ملفات ومحاضرات بكل مكان:</strong> بين قروبات الواتساب والتيلجرام وسلايدات المودل، تضيع التواريخ والمواعيد المهمة، وتحدد أوقات دراسة عشوائية تتعارض مع محاضراتك.
                </div>
              </div>
              <div className="audit-row audit-row-calibrated">
                <span className="audit-tag">[ مع مِحْوَر ]</span>
                <div className="audit-text">
                  <strong>مكان واحد يلم شتات فصلك:</strong> قفل مواعيد محاضراتك الجامعية وتوزيع دراستك فقط في أوقات فراغك الحقيقية بروقان وبدون أي تعارض أو تشتيت.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ & Final CTA */}
        <section id="faq-section" className="section-wrapper landing-reveal" style={{ borderBottom: 'none' }}>
          <div className="landing-container">
            <div className="section-header">
              <span className="section-eyebrow">[الأسئلة الشائعة]</span>
              <h2 className="section-title">كل اللي ببالك عن مِحْوَر وكيف يفيدك</h2>
              <p className="section-subtext">
                إجابات سريعة وواضحة على أهم استفسارات الطلبة عن النظام والتجربة الأولى.
              </p>
            </div>

            <div className="faq-accordion">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.code} className={`faq-card ${isOpen ? 'is-open' : ''}`}>
                    <button
                      type="button"
                      className="faq-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                    >
                      <div className="faq-code-wrap">
                        <span className="faq-code-tag">[{item.code}]</span>
                        <strong>{item.q}</strong>
                      </div>
                      <ChevronDown size={18} className="faq-chevron" />
                    </button>
                    {isOpen && <div className="faq-content-pane">{item.a}</div>}
                  </div>
                );
              })}
            </div>

            <div className="final-cta-card">
              <div style={{ fontFamily: 'var(--saas-font-mono)', fontSize: 11, color: 'var(--saas-emerald)', marginBottom: 12 }}>
                [ انضم للدفعة الأولى ]
              </div>
              <h3 style={{ fontSize: 'clamp(24px, 3.5vw, 36px)', fontWeight: 800, color: 'var(--saas-text)', margin: '0 0 12px' }}>
                الفصل يمر بسرعة..
                <br />
                ليكن لفصلك مِحْوَر.
              </h3>
              <p style={{ fontSize: 15, color: 'var(--saas-text-secondary)', maxWidth: 580, margin: '0 auto', lineHeight: 1.7 }}>
                انضم لطلاب الدفعة الأولى وخلّص موادك أول بأول بصفاء ذهن وراحة بال.
              </p>
              <div className="final-cta-actions">
                <button type="button" className="landing-waitlist-pill-btn" onClick={openWaitlist}>
                  <span className="pill-sparkle"><Sparkles size={16} /></span>
                  <span>احجز مقعدك وابدأ مجاناً</span>
                  <span className="pill-arrow" aria-hidden="true">&larr;</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div className="landing-footer-telemetry">
            مِحْوَر — مساحة تجمع دراستك، وتترك لك مجالًا للحياة.
          </div>
          <div className="landing-footer-links">
            <button type="button" className="landing-footer-waitlist-link" onClick={openWaitlist}>
              احجز مقعدك
            </button>
            <span style={{ color: 'var(--saas-border-strong)' }}>&bull;</span>
            <a href="#faq-section" className="landing-footer-link" onClick={(e) => scrollToSection(e, 'faq-section')}>
              الأسئلة الشائعة
            </a>
            <span style={{ color: 'var(--saas-border-strong)' }}>&bull;</span>
            <span className="landing-footer-link" style={{ cursor: 'default' }}>مِحْوَر &copy; 2026</span>
          </div>
        </div>
      </footer>

      <WaitlistModal
        open={waitlistOpen}
        onOpenChange={setWaitlistOpen}
        initialEmail={modalEmail}
        onSwitchToActivation={(eVal) => {
          setModalEmail(eVal);
          setActivationOpen(true);
        }}
        onSwitchToLogin={() => navigate('/login')}
      />

      <ActivationModal
        open={activationOpen}
        onOpenChange={setActivationOpen}
        initialEmail={modalEmail}
        onSwitchToWaitlist={(eVal) => {
          setModalEmail(eVal);
          setWaitlistOpen(true);
        }}
        onSwitchToLogin={(dest) => navigate(dest || '/login')}
      />
    </div>
  );
}
