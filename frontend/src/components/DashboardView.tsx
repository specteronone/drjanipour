import {
  CalendarClock,
  ChevronLeft,
  ClipboardCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { daysUntil, formatPersianWeekday, toPersianDigits } from '../lib/jalali';
import type { ClinicStatus, DashboardData, Patient } from '../types/clinic';
import { GlassCard } from './IosUI';

export function DashboardView({
  data,
  onSelectPatient,
  onNavigate,
  onStatusFilter,
}: {
  data: DashboardData;
  onSelectPatient: (patient: Patient, tab?: string) => void;
  onNavigate: (path: string) => void;
  onStatusFilter: (status: ClinicStatus | '') => void;
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const checklistCount = data.summary.ten_day_alerts_count;

  const checklistItems = data.ten_day_alerts.map((p) => {
    const days = daysUntil(p.surgery_date);
    return {
      key: `ten-${p.id}`,
      patient: p,
      badge:
        days === 0
          ? 'امروز'
          : days !== null
            ? `${toPersianDigits(days)} روز تا عمل`
            : 'سررسید نزدیک',
      subtitle: p.hospital_name
        ? `بیمارستان ${p.hospital_name} · چک‌لیست تکمیل نشده`
        : 'چک‌لیست پیش از عمل تکمیل نشده است',
      tab: 'ten-day-call',
    };
  });

  const totalPatients = Math.max(data.summary.total_patients, 1);

  const statusRows: {
    key: ClinicStatus;
    label: string;
    count: number;
    barClass: string;
    dotClass: string;
  }[] = [
    {
      key: 'visit',
      label: 'ویزیت و مشاوره',
      count: data.summary.visit_count,
      barClass: 'bg-gradient-to-l from-[#8e8e93] to-[#636366]',
      dotClass: 'bg-[#8e8e93]',
    },
    {
      key: 'surgery',
      label: 'در انتظار عمل',
      count: data.summary.surgery_count,
      barClass: 'bg-gradient-to-l from-[#389bff] to-[#0a84ff]',
      dotClass: 'bg-[#0a84ff]',
    },
    {
      key: 'completed',
      label: 'تکمیل / انجام‌شده',
      count: data.summary.completed_count,
      barClass: 'bg-gradient-to-l from-[#7d7aff] to-[#5e5ce6]',
      dotClass: 'bg-[#5e5ce6]',
    },
  ];

  return (
    <div className="h-full flex flex-col gap-3 sm:gap-4 min-h-0">
      {/* Clean Dashboard Header: Title on Right, Today Badge on Left */}
      <div className="shrink-0 flex items-center justify-between gap-3">
        <h1 className="ds-page-title">
          داشبورد
        </h1>
        <span className="lux-liquid-glass rounded-full px-3 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold text-[#64b5ff]">
          امروز {formatPersianWeekday(todayIso)}
        </span>
      </div>

      {/* 4 Apple Dark Liquid Glass KPI Cards */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onStatusFilter('')}
          className="lux-card rounded-[20px] sm:rounded-[24px] p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3 text-right hover:bg-white/[0.06] transition-all cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-[10.5px] sm:text-xs font-semibold text-[#98989d] truncate">کل پرونده‌ها</p>
            <p className="text-xl sm:text-3xl font-black text-[#f5f5f7] mt-0.5 sm:mt-1 tabular-nums">
              {toPersianDigits(data.summary.total_patients)}
            </p>
          </div>
          <span className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl lux-active-pill">
            <Users className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/visits')}
          className="lux-card rounded-[20px] sm:rounded-[24px] p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3 text-right hover:bg-white/[0.06] transition-all cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-[10.5px] sm:text-xs font-semibold text-[#98989d] truncate">ویزیت‌های امروز</p>
            <p className="text-xl sm:text-3xl font-black text-[#f5f5f7] mt-0.5 sm:mt-1 tabular-nums">
              {toPersianDigits(data.summary.today_visits_count)}
            </p>
          </div>
          <span className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-[#0a84ff]/15 border border-[#0a84ff]/35 text-[#64b5ff]">
            <Stethoscope className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/surgeries')}
          className="lux-card rounded-[20px] sm:rounded-[24px] p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3 text-right hover:bg-white/[0.06] transition-all cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-[10.5px] sm:text-xs font-semibold text-[#98989d] truncate">عمل‌های ۱۴ روزه</p>
            <p className="text-xl sm:text-3xl font-black text-[#f5f5f7] mt-0.5 sm:mt-1 tabular-nums">
              {toPersianDigits(data.summary.upcoming_surgeries_count)}
            </p>
          </div>
          <span className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-[#0a84ff]/15 border border-[#0a84ff]/35 text-[#64b5ff]">
            <CalendarClock className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (checklistItems[0]) {
              onSelectPatient(checklistItems[0].patient, checklistItems[0].tab);
            } else {
              onNavigate('/patients');
            }
          }}
          className="lux-card rounded-[20px] sm:rounded-[24px] p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3 text-right hover:bg-white/[0.06] transition-all cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-[10.5px] sm:text-xs font-semibold text-[#98989d] truncate">چک‌لیست ۱۰ روز</p>
            <p
              className={`text-xl sm:text-3xl font-black mt-0.5 sm:mt-1 tabular-nums ${
                checklistCount > 0 ? 'text-[#ff6961]' : 'text-[#f5f5f7]'
              }`}
            >
              {toPersianDigits(checklistCount)}
            </p>
          </div>
          <span
            className={`flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl ${
              checklistCount > 0
                ? 'bg-[#ff453a]/15 border border-[#ff453a]/35 text-[#ff6961]'
                : 'bg-[#0a84ff]/15 border border-[#0a84ff]/35 text-[#64b5ff]'
            }`}
          >
            <ClipboardCheck className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
        </button>
      </div>

      {/* Balanced 2-Column Summary Panels */}
      <div className="flex-1 min-h-0 grid grid-cols-1 grid-rows-[minmax(160px,1fr)_auto] lg:grid-cols-12 lg:grid-rows-1 gap-3 sm:gap-5">
        <GlassCard className="lg:col-span-6 h-full min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 sm:px-5 py-3 sm:py-4 border-b border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#0a84ff]" />
              <h2 className="text-xs sm:text-sm font-extrabold text-[#f5f5f7]">چک‌لیست پیش از عمل (۱۰ روز آینده)</h2>
            </div>
            {checklistItems.length > 0 && (
              <span className="rounded-full bg-[#ff453a]/15 border border-[#ff453a]/35 px-2.5 py-0.5 text-[11px] font-bold text-[#ff6961]">
                {toPersianDigits(checklistItems.length)} مورد
              </span>
            )}
          </div>

          {checklistItems.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-4 sm:p-8 text-center text-xs text-[#98989d]">
              چک‌لیست پیش از عمل برای ۱۰ روز آینده کامل است.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.08] flex-1 min-h-0 overflow-y-auto">
              {checklistItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectPatient(item.patient, item.tab)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-white/[0.05] text-right transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#f5f5f7] truncate">
                      {item.patient.first_name} {item.patient.last_name}
                    </p>
                    <p className="text-[11px] text-[#98989d] mt-0.5 truncate">{item.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-[#0a84ff]/15 border border-[#0a84ff]/35 text-[#64b5ff]">
                      {item.badge}
                    </span>
                    <ChevronLeft className="h-3.5 w-3.5 text-[#98989d]" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard className="lg:col-span-6 lg:h-full min-h-0 flex flex-col p-4 sm:p-5 space-y-3 sm:space-y-4 overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#f5f5f7]">توزیع وضعیت پرونده‌ها</h2>
            <button
              type="button"
              onClick={() => onStatusFilter('')}
              className="text-xs font-bold text-[#0a84ff] hover:text-[#64b5ff] transition-colors cursor-pointer"
            >
              همه پرونده‌ها
            </button>
          </div>

          <div className="space-y-3.5">
            {statusRows.map((row) => {
              const pct = Math.round((row.count / totalPatients) * 100);
              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => onStatusFilter(row.key)}
                  className="w-full text-right space-y-1.5 group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-bold text-[#f5f5f7] group-hover:text-[#64b5ff] transition-colors">
                      <span className={`h-2 w-2 rounded-full ${row.dotClass}`} />
                      {row.label}
                    </span>
                    <span className="font-bold text-[#98989d] tabular-nums">
                      {toPersianDigits(row.count)} پرونده ({toPersianDigits(pct)}٪)
                    </span>
                  </div>
                  <div className="ios-progress-track">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${row.barClass}`}
                      style={{ width: `${Math.max(row.count > 0 ? 6 : 0, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
