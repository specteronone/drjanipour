import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Moon,
  Pencil,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLINIC_STATUS_META,
  READINESS_META,
  STAGES_META,
  normalizeClinicStatus,
  type ClinicStatus,
  type JourneyStage,
  type Patient,
  type ReadinessStatus,
} from '../types/clinic';
import {
  JALALI_WEEKDAYS,
  PERSIAN_MONTHS,
  getJalaliDaysInMonth,
  getJalaliParts,
  gregorianToJalaliNumeric,
  jalaliToGregorianIso,
  toEnglishDigits,
  toPersianDigits,
} from '../lib/jalali';

export {
  toPersianDigits,
  toEnglishDigits,
  formatPersianDate,
  formatFullPersianDay,
  gregorianToJalaliNumeric,
  jalaliToGregorianIso,
  addDaysIso,
  getJalaliParts,
  getJalaliDaysInMonth,
  daysUntil,
  PERSIAN_MONTHS,
  JALALI_WEEKDAYS,
} from '../lib/jalali';

export function ShamsiDateInput({
  value,
  onChange,
  placeholder = '۱۴۰۵/۰۹/۱۵',
  className = '',
}: {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [text, setText] = useState(() => toPersianDigits(gregorianToJalaliNumeric(value)));
  const [open, setOpen] = useState(false);
  const initial = getJalaliParts(value || todayIso);
  const [viewYear, setViewYear] = useState(initial.jy);
  const [viewMonth, setViewMonth] = useState(initial.jm);
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number }>({
    top: 0,
    left: 0,
  });

  useEffect(() => {
    setText(toPersianDigits(gregorianToJalaliNumeric(value)));
    if (value) {
      const parts = getJalaliParts(value);
      setViewYear(parts.jy);
      setViewMonth(parts.jm);
    }
  }, [value]);

  const updatePosition = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 288;
    const estimatedHeight = 330;
    const margin = 8;

    let left = rect.right - popoverWidth;
    if (left < margin) left = margin;
    if (left + popoverWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - popoverWidth - margin);
    }

    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < estimatedHeight && rect.top > spaceBelow) {
      setCoords({ bottom: window.innerHeight - rect.top + 6, left });
    } else {
      setCoords({ top: rect.bottom + 6, left });
    }
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleBlur = () => {
    if (!text.trim()) {
      onChange('');
      return;
    }
    const iso = jalaliToGregorianIso(text);
    if (iso) {
      onChange(iso);
      setText(toPersianDigits(gregorianToJalaliNumeric(iso)));
    } else {
      setText(toPersianDigits(gregorianToJalaliNumeric(value)));
    }
  };

  const shiftMonth = (delta: number) => {
    let nextM = viewMonth + delta;
    let nextY = viewYear;
    if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    } else if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    }
    setViewYear(nextY);
    setViewMonth(nextM);
  };

  const daysInMonth = getJalaliDaysInMonth(viewYear, viewMonth);
  const firstIso = jalaliToGregorianIso(`${viewYear}/${viewMonth}/01`) ?? todayIso;
  const leadingEmpty = (new Date(`${firstIso}T12:00:00`).getDay() + 1) % 7;

  const yearOptions: number[] = [];
  for (let y = 1320; y <= 1420; y++) yearOptions.push(y);

  const selectDay = (day: number) => {
    const iso = jalaliToGregorianIso(`${viewYear}/${viewMonth}/${day}`);
    if (!iso) return;
    onChange(iso);
    setText(toPersianDigits(gregorianToJalaliNumeric(iso)));
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <Calendar
        onClick={() => setOpen((prev) => !prev)}
        className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#98989d] hover:text-[#0a84ff] cursor-pointer"
      />
      <input
        type="text"
        dir="ltr"
        value={text}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => setText(e.target.value)}
        onBlur={handleBlur}
        className="ios-input pl-9 text-right font-medium cursor-pointer"
      />

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
            }}
            className="z-[9999] w-72 ios26-liquid-glass rounded-3xl p-4 space-y-3 lg-popover-enter"
          >
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] hover:bg-white/15 text-[#f5f5f7] cursor-pointer"
                title="ماه قبل"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>

              <div className="flex items-center gap-1.5 flex-1 justify-center">
                <LuxurySelect
                  size="sm"
                  value={viewMonth}
                  onChange={(m) => setViewMonth(Number(m))}
                  options={PERSIAN_MONTHS.map((m, idx) => ({ value: idx + 1, label: m }))}
                  className="min-w-[88px]"
                />

                <LuxurySelect
                  size="sm"
                  value={viewYear}
                  onChange={(y) => setViewYear(Number(y))}
                  options={yearOptions.map((y) => ({ value: y, label: toPersianDigits(y) }))}
                  className="min-w-[74px]"
                />
              </div>

              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] hover:bg-white/15 text-[#f5f5f7] cursor-pointer"
                title="ماه بعد"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[#98989d]">
              {JALALI_WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: leadingEmpty }).map((_, i) => (
                <div key={`e-${i}`} className="h-7" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const iso = jalaliToGregorianIso(`${viewYear}/${viewMonth}/${day}`) ?? '';
                const isSelected = !!value && iso === value;
                const isToday = iso === todayIso;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => selectDay(day)}
                    className={`h-7 w-full rounded-full text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'lux-active-pill font-bold'
                        : isToday
                        ? 'bg-[#0a84ff]/20 text-[#64b5ff] border border-[#0a84ff]/45'
                        : 'text-[#f5f5f7] hover:bg-white/10'
                    }`}
                  >
                    {toPersianDigits(day)}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  onChange(todayIso);
                  setText(toPersianDigits(gregorianToJalaliNumeric(todayIso)));
                  setOpen(false);
                }}
                className="font-bold text-[#0a84ff] hover:underline cursor-pointer"
              >
                انتخاب امروز
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setText('');
                  setOpen(false);
                }}
                className="text-[#98989d] hover:text-[#f5f5f7] cursor-pointer"
              >
                پاک کردن
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export function DoctorLogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="10" y1="12" x2="54" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e2c05a" />
          <stop offset="50%" stopColor="#c99a2c" />
          <stop offset="100%" stopColor="#b08218" />
        </linearGradient>
      </defs>
      {/* Left M stem & diagonal */}
      <path
        d="M12 46V18H18.5L27.5 34.5L24 41L17.5 29V46H12Z"
        fill={`url(#${gradId})`}
      />
      {/* Facial profile / nasal bridge curve */}
      <path
        d="M35.5 14.5C36.8 19 36.2 22.8 33.8 25.8C31.2 29.1 28.8 32.8 28.8 37.8C28.8 42.3 31.3 46.2 35.6 48.2C32.7 45.2 31.9 41.4 33.2 37.9C34.4 34.8 37 32.5 39.2 31.5L40.6 30.8C41.8 30.2 42.4 28.9 41.7 27.9L39.6 25.1C39.2 24.5 39.2 23.7 39.6 23.1L40.4 21.8C40.9 21 40.6 19.9 39.7 19.5C38.4 18.8 37.1 16.9 35.5 14.5Z"
        fill={`url(#${gradId})`}
      />
      {/* Right J stem & hook */}
      <path
        d="M45.8 18H52V37.2C52 45.2 46.2 50 38.5 50C33.8 50 30.1 47.9 27.9 44.4C30.4 46.2 33.6 46.9 36.8 46.3C42.1 45.4 45.8 41.3 45.8 35.8V18Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

export function GlassCard({
  children,
  className = '',
  variant = 'default',
}: {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'obsidian' | 'gold';
}) {
  const cls =
    variant === 'obsidian'
      ? 'lux-obsidian-panel rounded-[28px]'
      : variant === 'gold'
      ? 'lux-gold-panel rounded-[28px]'
      : 'lux-card rounded-[26px]';
  return <div className={`${cls} ${className}`}>{children}</div>;
}

/** Apple Liquid Glass full-screen splash loader for initial boot / auth check. */
export function BrandSplashLoader({
  label = 'در حال آماده‌سازی میز کار...',
}: {
  label?: string;
}) {
  return (
    <div className="h-[100dvh] w-full flex items-center justify-center p-6 relative overflow-hidden">
      {/* Subtle ambient accent halos */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full bg-[#0a84ff]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 h-64 w-64 rounded-full bg-[#5e5ce6]/12 blur-3xl"
      />

      <div className="relative lux-liquid-glass rounded-[34px] px-8 py-9 sm:px-12 sm:py-11 flex flex-col items-center text-center gap-5 max-w-[320px] w-full">
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute -inset-2 rounded-[26px] bg-[#0a84ff]/20 blur-md animate-pulse"
          />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-[22px] mj-brand-squircle shadow-lg">
            <DoctorLogoMark className="h-12 w-12" />
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="text-base sm:text-lg font-black tracking-tight text-[#f5f5f7]">
            کلینیک دکتر جانی‌پور
          </h1>
          <p className="text-[11px] font-semibold text-[#64b5ff]">
            مدیریت تخصصی رینوپلاستی
          </p>
        </div>

        <div className="w-full space-y-2.5 pt-1">
          <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden relative">
            <div className="lg-shimmer-bar absolute inset-y-0 right-0 w-1/2 rounded-full lux-active-pill" />
          </div>
          <p className="text-[11px] font-medium text-[#98989d]">{label}</p>
        </div>
      </div>
    </div>
  );
}

/** Reserved-space Skeleton Loaders to prevent layout shift (CLS) while fetching data. */
export function DashboardSkeleton() {
  return (
    <div className="h-full flex flex-col gap-3 sm:gap-4 min-h-0 animate-pulse">
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="lux-card rounded-[24px] p-3.5 sm:p-5 h-[84px] sm:h-[104px] flex items-center justify-between">
            <div className="space-y-2.5 flex-1">
              <div className="h-3 w-20 rounded-full bg-white/[0.08]" />
              <div className="h-6 w-10 rounded-lg bg-white/[0.12]" />
            </div>
            <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-2xl bg-white/[0.08]" />
          </div>
        ))}
      </div>
      <div className="shrink-0 lux-card rounded-[24px] p-4 sm:p-5 space-y-3">
        <div className="h-4 w-36 rounded-full bg-white/[0.1]" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-28 rounded-full bg-white/[0.08]" />
              <div className="h-2.5 w-full rounded-full bg-white/[0.06]" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex-1 min-h-[160px] lux-card rounded-[24px] p-5 space-y-3">
        <div className="h-4 w-44 rounded-full bg-white/[0.1]" />
        <div className="space-y-2.5 pt-1">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 rounded-2xl bg-white/[0.05]" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-8 w-40 rounded-xl bg-white/[0.1]" />
        <div className="h-10 w-28 rounded-full bg-white/[0.1]" />
      </div>
      <div className="lux-card rounded-[22px] h-[68px]" />
      <div className="lux-card rounded-[24px] min-h-[458px] p-5 space-y-3">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-[48px] rounded-2xl bg-white/[0.05]" />
        ))}
      </div>
    </div>
  );
}

export function PatientDetailSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="space-y-3">
        <div className="lux-gold-panel rounded-[24px] h-[76px] sm:h-[88px] px-4 sm:px-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-white/[0.1]" />
            <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-white/[0.12]" />
            <div className="h-6 w-36 rounded-xl bg-white/[0.12]" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-24 rounded-full bg-white/[0.1]" />
            <div className="h-9 w-9 rounded-full bg-white/[0.1]" />
          </div>
        </div>
        <div className="lux-liquid-glass rounded-[22px] h-[54px]" />
      </div>
      <div className="lux-card rounded-[24px] min-h-[380px] p-6 space-y-4">
        <div className="h-5 w-48 rounded-lg bg-white/[0.1]" />
        <div className="h-28 rounded-2xl bg-white/[0.05]" />
        <div className="h-28 rounded-2xl bg-white/[0.05]" />
      </div>
    </div>
  );
}

export function ThemeDropletToggle({
  theme,
  onChange,
}: {
  theme: 'dark' | 'light';
  onChange: (next: 'dark' | 'light') => void;
}) {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'تغییر به حالت روشن' : 'تغییر به حالت تیره'}
      onClick={() => onChange(isDark ? 'light' : 'dark')}
      className="relative inline-flex items-center justify-between w-[112px] h-[34px] px-3 rounded-full lg-toggle-track !w-[112px] !h-[34px] cursor-pointer select-none"
      data-checked={isDark ? 'true' : 'false'}
    >
      <span
        className={`z-10 text-[11px] font-bold transition-opacity duration-200 ${
          isDark ? 'opacity-95 text-[#d1d1d6]' : 'opacity-0'
        }`}
      >
        تیره
      </span>
      <span
        className={`z-10 text-[11px] font-bold transition-opacity duration-200 ${
          !isDark ? 'opacity-95 text-[#1c1c1e]' : 'opacity-0'
        }`}
      >
        روشن
      </span>

      <span
        style={{ right: isDark ? '74px' : '-2px' }}
        className="lg-toggle-knob !w-[40px] !h-[40px] !-top-[3px] transition-all duration-300"
      >
        {isDark ? (
          <Moon className="h-4 w-4 text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.65)]" />
        ) : (
          <Sun className="h-4 w-4 text-[#1c1c1e] drop-shadow-[0_0_6px_rgba(255,255,255,0.9)]" />
        )}
      </span>
    </button>
  );
}

export function IosSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-3 cursor-pointer select-none group"
    >
      <span className="lg-toggle-track" data-checked={checked ? 'true' : 'false'}>
        <span className="lg-toggle-knob group-active:scale-95" />
      </span>
      {label && <span className="text-xs font-medium text-[#f5f5f7]">{label}</span>}
    </button>
  );
}

export function YesNoToggle({
  value,
  onChange,
  positiveTone = 'neutral',
}: {
  value: boolean | null;
  onChange: (val: boolean) => void;
  positiveTone?: 'neutral' | 'alert';
}) {
  const yesCls =
    value === true
      ? 'lg-segmented-pill-active font-bold'
      : 'text-[#98989d] hover:text-[#f5f5f7]';

  const noCls =
    value === false
      ? 'lg-segmented-pill-active font-bold'
      : 'text-[#98989d] hover:text-[#f5f5f7]';

  return (
    <div className="lg-segmented-toggle inline-flex shrink-0 gap-0.5">
      <button
        type="button"
        onClick={() => onChange(true)}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[30px] px-4 py-1 rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer text-center ${yesCls}`}
      >
        {value === true && positiveTone === 'alert' && (
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400/90 shrink-0" />
        )}
        <span>بله</span>
      </button>
      <button
        type="button"
        onClick={() => onChange(false)}
        className={`min-h-[30px] px-4 py-1 rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer text-center ${noCls}`}
      >
        خیر
      </button>
    </div>
  );
}

export function StageBadge({ stage }: { stage: JourneyStage }) {
  const meta = STAGES_META.find((s) => s.key === stage);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-[#e5e5ea]">
      {meta?.label ?? stage}
    </span>
  );
}

export function ClinicStatusBadge({ status }: { status?: ClinicStatus | string | null }) {
  const meta = CLINIC_STATUS_META[normalizeClinicStatus(status)];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.bg} ${meta.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function ReadinessBadge({ status }: { status: ReadinessStatus }) {
  const meta = READINESS_META[status] ?? READINESS_META.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.bg} ${meta.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

/** Circular luxury back button rendering only a directional arrow icon. */
export function BackArrowButton({
  onClick,
  className = '',
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="بازگشت"
      aria-label="بازگشت"
      className={`lux-liquid-glass inline-flex h-[38px] w-[38px] items-center justify-center rounded-full text-[#f5f5f7] hover:bg-white/20 transition-all cursor-pointer shrink-0 ${className}`}
    >
      <ArrowRight className="h-4 w-4 text-[#f5f5f7]" />
    </button>
  );
}

/** Icon-only Edit and Delete action pair centered in a single table column. */
export function TableRowActions({
  onEdit,
  onDelete,
  editLabel = 'ویرایش',
  deleteLabel = 'حذف',
}: {
  onEdit: () => void;
  onDelete: () => void;
  editLabel?: string;
  deleteLabel?: string;
}) {
  return (
    <div
      className="inline-flex items-center justify-center gap-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onEdit}
        title={editLabel}
        aria-label={editLabel}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-sky-500/30 bg-sky-500/12 hover:bg-sky-500/22 text-sky-500 cursor-pointer transition-all"
      >
        <Pencil className="h-3 w-3" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        title={deleteLabel}
        aria-label={deleteLabel}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/12 hover:bg-rose-500/22 text-rose-500 cursor-pointer transition-all"
      >
        <Trash2 className="h-3 w-3" />
      </button>
    </div>
  );
}

export function useAutoPageSize(
  containerEl: HTMLElement | null,
  rowHeight = 52,
  headerHeight = 42,
  fallback = 6,
): number {
  const [pageSize, setPageSize] = useState(fallback);

  useLayoutEffect(() => {
    if (!containerEl) return;

    const compute = () => {
      const theadEl = containerEl.querySelector('thead');
      const measuredHeader = theadEl ? Math.ceil(theadEl.getBoundingClientRect().height) : 0;
      const effectiveHeader = Math.max(headerHeight, measuredHeader);

      const firstRow = containerEl.querySelector('tbody tr');
      const measuredRow = firstRow ? Math.ceil(firstRow.getBoundingClientRect().height) : 0;
      const effectiveRow = Math.max(rowHeight, measuredRow);

      const available = containerEl.clientHeight - effectiveHeader;
      if (available <= 0) return;
      const next = Math.max(4, Math.floor(available / effectiveRow));
      setPageSize((prev) => (prev === next ? prev : next));
    };

    compute();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(compute);
    observer.observe(containerEl);
    return () => observer.disconnect();
  }, [containerEl, rowHeight, headerHeight]);

  return pageSize;
}

/**
 * Pointer-based drag-and-drop list reordering hook (works on both desktop mouse and iOS/mobile touch).
 * Persists per-day/per-list key order in localStorage.
 */
export function useDragReorder<T>(
  items: T[],
  getKey: (item: T) => string,
  storageKey: string,
) {
  const [savedOrder, setSavedOrder] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setSavedOrder(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setSavedOrder([]);
    }
  }, [storageKey]);

  const orderedItems = useMemo(() => {
    if (savedOrder.length === 0) return items;
    const rank = new Map<string, number>();
    savedOrder.forEach((k, idx) => rank.set(k, idx));
    return [...items].sort((a, b) => {
      const ra = rank.get(getKey(a));
      const rb = rank.get(getKey(b));
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return 0;
    });
  }, [items, savedOrder, getKey]);

  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const dragOverRef = useRef<string | null>(null);
  const justDraggedRef = useRef(false);

  const commitReorder = (fromKey: string, toKey: string) => {
    if (!fromKey || !toKey || fromKey === toKey) return;
    const keys = orderedItems.map(getKey);
    const fromIdx = keys.indexOf(fromKey);
    const toIdx = keys.indexOf(toKey);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...keys];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setSavedOrder(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const startDrag = (key: string) => (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    setDraggingKey(key);
    setDragOverKey(key);
    dragOverRef.current = key;
    justDraggedRef.current = true;

    const onMove = (ev: PointerEvent) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const row = el?.closest('tr[data-row-key]') as HTMLElement | null;
      const targetKey = row?.getAttribute('data-row-key');
      if (targetKey && targetKey !== dragOverRef.current) {
        dragOverRef.current = targetKey;
        setDragOverKey(targetKey);
      }
    };

    const onEnd = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      const targetKey = dragOverRef.current;
      if (targetKey && targetKey !== key) {
        commitReorder(key, targetKey);
      }
      setDraggingKey(null);
      setDragOverKey(null);
      dragOverRef.current = null;
      window.setTimeout(() => {
        justDraggedRef.current = false;
      }, 120);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  return {
    orderedItems,
    draggingKey,
    dragOverKey,
    startDrag,
    justDraggedRef,
  };
}

/** Compact Liquid Glass pagination bar for tables and directories. */
export function PaginationBar({
  page,
  totalItems,
  pageSize = 10,
  onPageChange,
}: {
  page: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (nextPage: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pages: number[] = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - safePage) <= 1) {
      pages.push(i);
    }
  }

  return (
    <div className="shrink-0 border-t border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-white/[0.02]">
      <span className="text-[11px] font-semibold text-[#98989d] tabular-nums">
        نمایش {toPersianDigits(start)} تا {toPersianDigits(end)} از {toPersianDigits(totalItems)} مورد
      </span>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="صفحه قبل"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-[#f5f5f7] hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        {pages.map((p, idx) => {
          const prev = pages[idx - 1];
          const showEllipsis = prev !== undefined && p - prev > 1;
          return (
            <React.Fragment key={p}>
              {showEllipsis && (
                <span className="px-1 text-[11px] text-[#98989d] select-none">…</span>
              )}
              <button
                type="button"
                onClick={() => onPageChange(p)}
                className={`inline-flex h-8 min-w-[32px] px-2 items-center justify-center rounded-full text-xs font-bold tabular-nums transition-all cursor-pointer ${
                  p === safePage
                    ? 'lux-active-pill'
                    : 'border border-white/10 bg-white/[0.04] text-[#98989d] hover:text-[#f5f5f7] hover:bg-white/10'
                }`}
              >
                {toPersianDigits(p)}
              </button>
            </React.Fragment>
          );
        })}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="صفحه بعد"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-[#f5f5f7] hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Confirmation modal used before destructive or schedule-clearing actions. */
export function DeleteConfirmModal({
  title,
  description,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  description: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4 lg-modal-backdrop"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md ios26-liquid-glass rounded-[28px] overflow-hidden lg-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-[#f5f5f7]">
            <Trash2 className="h-4 w-4 text-[#ff6961]" />
            <span>{title}</span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="بستن"
            className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-xs sm:text-[13px] leading-6 text-[#d1d1d6]">{description}</p>
          <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="clinic-btn-secondary !min-h-[38px] !px-4"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#ff453a]/20 hover:bg-[#ff453a]/30 border border-[#ff453a]/40 px-4 py-2 text-xs font-bold text-[#ff6961] cursor-pointer transition-all disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{busy ? 'در حال حذف...' : 'تایید و حذف'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface LuxurySelectOption<T extends string | number = string> {
  value: T;
  label: string;
  hint?: string;
}

/** Custom luxury portal-based dropdown replacing native OS select controls. */
export function LuxurySelect<T extends string | number>({
  value,
  onChange,
  options,
  placeholder = 'انتخاب کنید...',
  size = 'md',
  className = '',
  disabled = false,
  ariaLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: LuxurySelectOption<T>[];
  placeholder?: string;
  size?: 'md' | 'sm';
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
  }>({ top: 0, left: 0, width: 180 });

  const selectedOption = options.find((opt) => opt.value === value);

  const updatePos = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.max(rect.width, size === 'sm' ? 116 : 180);
    const margin = 8;
    const left = Math.max(margin, Math.min(rect.right - width, window.innerWidth - width - margin));
    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 240 && rect.top > spaceBelow) {
      setCoords({ bottom: window.innerHeight - rect.top + 6, left, width });
    } else {
      setCoords({ top: rect.bottom + 6, left, width });
    }
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePos();
    const onScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updatePos();
    };
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const triggerClasses =
    size === 'sm'
      ? 'inline-flex items-center justify-between gap-1.5 rounded-xl border border-white/15 bg-white/[0.08] px-2.5 py-1.5 text-xs font-bold text-[#f5f5f7] hover:bg-white/15 cursor-pointer transition-colors'
      : 'ios-input flex items-center justify-between gap-2 cursor-pointer';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`${triggerClasses} ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${className}`}
      >
        <span className={`truncate ${selectedOption ? 'text-[#f5f5f7]' : 'text-[#8e8e93]'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#98989d] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width,
              zIndex: 10000,
            }}
            className="lg-dropdown-menu p-1.5 max-h-64 overflow-y-auto space-y-0.5"
          >
            {options.map((opt) => {
              const selected = opt.value === value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`lg-dropdown-item rounded-xl ${
                    selected ? 'lg-dropdown-item-active' : ''
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#0a84ff]" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}

/** Searchable luxury patient picker supporting search by national code, name, or phone. */
export function PatientSearchSelect({
  patients,
  value,
  onChange,
  placeholder = 'انتخاب بیمار (جستجو با کد ملی یا نام)...',
}: {
  patients: Patient[];
  value: string;
  onChange: (patientId: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
  }>({ top: 0, left: 0, width: 320 });

  const selectedPatient = patients.find((p) => String(p.id) === String(value));

  const filteredPatients = useMemo(() => {
    const q = toEnglishDigits(query).trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((p) => {
      const fullName = `${p.first_name} ${p.last_name}`.toLowerCase();
      const nat = toEnglishDigits(p.national_code ?? '').toLowerCase();
      const phone = toEnglishDigits(p.phone ?? '').toLowerCase();
      return fullName.includes(q) || nat.includes(q) || phone.includes(q);
    });
  }, [patients, query]);

  const updatePos = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.max(rect.width, 300);
    const margin = 8;
    const left = Math.max(margin, Math.min(rect.right - width, window.innerWidth - width - margin));
    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 290 && rect.top > spaceBelow) {
      setCoords({ bottom: window.innerHeight - rect.top + 6, left, width });
    } else {
      setCoords({ top: rect.bottom + 6, left, width });
    }
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePos();
    const timer = setTimeout(() => searchInputRef.current?.focus(), 20);
    const onScroll = (e: Event) => {
      if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      updatePos();
    };
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="ios-input flex items-center justify-between gap-2 cursor-pointer"
      >
        {selectedPatient ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-[#f5f5f7] truncate">
              {selectedPatient.first_name} {selectedPatient.last_name}
            </span>
            {selectedPatient.national_code && (
              <span className="rounded-full bg-[#0a84ff]/20 border border-[#0a84ff]/40 px-2 py-0.5 text-[10px] font-bold text-[#64b5ff] shrink-0 tabular-nums">
                کد ملی: {toPersianDigits(selectedPatient.national_code)}
              </span>
            )}
          </div>
        ) : (
          <span className="text-[#8e8e93] truncate">{placeholder}</span>
        )}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#98989d] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width,
              zIndex: 10000,
            }}
            className="lg-dropdown-menu p-2 space-y-2"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#98989d]" />
              <input
                ref={searchInputRef}
                type="text"
                className="ios-input !min-h-[38px] !py-1.5 pr-8 pl-3 text-xs"
                placeholder="جستجو با کد ملی، نام یا شماره تماس..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-white/[0.08]">
              {filteredPatients.length === 0 ? (
                <p className="py-5 text-center text-xs text-[#98989d]">
                  بیماری با این مشخصات یافت نشد.
                </p>
              ) : (
                filteredPatients.map((p) => {
                  const selected = String(p.id) === String(value);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onChange(String(p.id));
                        setQuery('');
                        setOpen(false);
                      }}
                      className={`lg-dropdown-item rounded-xl ${
                        selected ? 'lg-dropdown-item-active' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">
                          {p.first_name} {p.last_name}
                        </p>
                        <p className="text-[10px] mt-0.5 tabular-nums truncate text-[#98989d]">
                          کد ملی: {p.national_code ? toPersianDigits(p.national_code) : 'ثبت نشده'} ·{' '}
                          {toPersianDigits(p.phone)}
                        </p>
                      </div>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#0a84ff]" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
