import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  LayoutDashboard,
  Moon,
  Settings,
  Sparkles,
  Stethoscope,
  Sun,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { LiquidGlassTabBar, type LiquidGlassTabItem } from './LiquidGlassTabBar';

const DEMO_ITEMS: LiquidGlassTabItem[] = [
  { id: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { id: 'patients', label: 'بیماران', icon: Users },
  { id: 'visits', label: 'ویزیت', icon: Stethoscope },
  { id: 'surgeries', label: 'عمل', icon: CalendarClock },
  { id: 'settings', label: 'تنظیمات', icon: Settings },
];

const DEMO_TILES = [
  { title: 'نوبت‌دهی هوشمند', tag: 'ویزیت', bg: 'from-amber-400 via-yellow-300 to-orange-400' },
  { title: 'آرشیو تصاویر آتلیه', tag: 'آلبوم', bg: 'from-sky-400 via-cyan-300 to-blue-500' },
  { title: 'چک‌لیست اتاق عمل', tag: 'جراحی', bg: 'from-rose-400 via-pink-300 to-fuchsia-500' },
  { title: 'گزارش رضایت بیماران', tag: 'تحلیل', bg: 'from-emerald-400 via-teal-300 to-cyan-500' },
  { title: 'کنترل مدارک بالینی', tag: 'مدارک', bg: 'from-violet-400 via-purple-300 to-indigo-500' },
  { title: 'تنظیمات نقش‌های کلینیک', tag: 'دسترسی', bg: 'from-orange-400 via-amber-300 to-yellow-400' },
];

/**
 * Standalone interactive showcase for verifying optical refraction, drag velocity jelly,
 * spring snapping, RTL/LTR accessibility, and dark/light adaptation at /liquid-glass-demo.
 */
export function LiquidGlassDemoView() {
  const [activeId, setActiveId] = useState('dashboard');
  const [demoTheme, setDemoTheme] = useState<'dark' | 'light'>('light');
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const prev = document.documentElement.getAttribute('data-theme');
    document.documentElement.setAttribute('data-theme', demoTheme);
    return () => {
      if (prev) document.documentElement.setAttribute('data-theme', prev);
    };
  }, [demoTheme]);

  const activeItem = DEMO_ITEMS.find((i) => i.id === activeId) ?? DEMO_ITEMS[0];

  return (
    <div className="min-h-[100dvh] w-full flex flex-col justify-between p-4 sm:p-8 relative overflow-hidden">
      {/* Top Controls Header */}
      <header className="mx-auto w-full max-w-2xl lux-liquid-glass rounded-[26px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl mj-brand-squircle">
            <Sparkles className="h-4.5 w-4.5" />
          </span>
          <div>
            <h1 className="text-sm sm:text-base font-black text-[#f5f5f7]">
              آزمایشگاه نوار ناوبری Liquid Glass
            </h1>
            <p className="text-[11px] text-[#98989d]">
              حباب را بکشید (Drag) یا روی تب‌ها کلیک کنید و شکست نور را روی کاشی‌های رنگی ببینید
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDemoTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="clinic-btn-secondary !px-3 !py-1.5 text-xs"
          >
            {demoTheme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{demoTheme === 'dark' ? 'حالت روشن' : 'حالت تیره'}</span>
          </button>

          <button
            type="button"
            onClick={() => setReducedMotion((v) => !v)}
            className={`clinic-btn-secondary !px-3 !py-1.5 text-xs ${
              reducedMotion ? 'ring-1 ring-[#0a84ff]' : ''
            }`}
          >
            <span>{reducedMotion ? 'حرکت محدود: روشن' : 'حرکت فنری کامل'}</span>
          </button>

          <Link to="/dashboard" className="clinic-btn-primary !px-3 !py-1.5 text-xs">
            <ArrowRight className="h-3.5 w-3.5" />
            <span>بازگشت به اپ</span>
          </Link>
        </div>
      </header>

      {/* High-Contrast Patterned Stage behind the tab bar so optical lens displacement is visible */}
      <main className="mx-auto w-full max-w-2xl my-6 flex-1 flex flex-col justify-center gap-5 relative">
        <div className="lux-card rounded-[28px] p-5 text-center space-y-2 z-10">
          <p className="text-xs font-semibold text-[#98989d]">آیتم فعال انتخاب‌شده</p>
          <p className="text-xl sm:text-2xl font-black text-[#f5f5f7]">{activeItem.label}</p>
          <p className="text-[11px] text-[#64b5ff]">
            با کشیدن افقی حباب، کشش ژله‌ای وابسته به سرعت و اسنپ فنری را تست کنید
          </p>
        </div>

        {/* Rich Colorful Refraction Test Strip positioned directly under the bar */}
        <div className="relative rounded-[30px] overflow-hidden p-4 border border-white/20">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {DEMO_TILES.map((tile, idx) => (
              <div
                key={tile.title}
                className={`rounded-2xl p-4 bg-gradient-to-br ${tile.bg} text-slate-950 shadow-md`}
              >
                <span className="inline-block rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-black">
                  #{idx + 1} · {tile.tag}
                </span>
                <p className="mt-2 text-xs font-extrabold">{tile.title}</p>
                <p className="text-[10px] opacity-80 font-mono">SDF REFRACTION · {idx * 15}°</p>
              </div>
            ))}
          </div>

          {/* Floating Demo Liquid Glass Tab Bar overlapping high-contrast tiles so refraction is visible */}
          <div className="-mt-10 pb-2 relative z-20 flex justify-center">
            <LiquidGlassTabBar
              items={DEMO_ITEMS}
              activeId={activeId}
              onSelect={setActiveId}
              reducedMotionOverride={reducedMotion}
              className="w-full max-w-md shadow-2xl"
              ariaLabel="دموی نوار پیمایش شیشه‌ای"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
