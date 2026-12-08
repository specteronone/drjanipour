import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  List,
  Plus,
  RotateCcw,
  Stethoscope,
  X,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import {
  JALALI_WEEKDAYS_FULL,
  PERSIAN_MONTHS,
  addDaysIso,
  daysUntil,
  formatPersianWeekday,
  formatToman,
  getJalaliDaysInMonth,
  getJalaliParts,
  jalaliToGregorianIso,
  toPersianDigits,
} from '../lib/jalali';
import { SURGERY_TYPE_LABELS, type Patient, type SurgeryType } from '../types/clinic';
import {
  DeleteConfirmModal,
  GlassCard,
  LuxurySelect,
  PaginationBar,
  PatientSearchSelect,
  ShamsiDateInput,
  TableRowActions,
  useAutoPageSize,
  useDragReorder,
} from './IosUI';

interface CalendarDayItem {
  key: string;
  label: string;
  patient: Patient;
}

function ScheduleHeaderAndControls({
  title,
  actionLabel,
  onOpenModal,
  viewMode,
  onChangeViewMode,
  selectedDate,
  onChangeDate,
  todayIso,
  itemsByDate,
  onSelectPatient,
}: {
  title: string;
  actionLabel: string;
  onOpenModal: () => void;
  viewMode: 'day' | 'calendar';
  onChangeViewMode: (mode: 'day' | 'calendar') => void;
  selectedDate: string;
  onChangeDate: (iso: string) => void;
  todayIso: string;
  itemsByDate: Record<string, CalendarDayItem[]>;
  onSelectPatient: (patient: Patient) => void;
}) {
  const { jy, jm } = getJalaliParts(selectedDate);
  const [calYear, setCalYear] = useState(jy);
  const [calMonth, setCalMonth] = useState(jm);

  const shiftMonth = (delta: number) => {
    let nextM = calMonth + delta;
    let nextY = calYear;
    if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    } else if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    }
    setCalYear(nextY);
    setCalMonth(nextM);
  };

  const calendarCells = useMemo(() => {
    const daysCount = getJalaliDaysInMonth(calYear, calMonth);
    const firstIso = jalaliToGregorianIso(`${calYear}/${calMonth}/01`) ?? todayIso;
    const jsDay = new Date(`${firstIso}T12:00:00`).getDay();
    const leadingEmpty = (jsDay + 1) % 7;

    const cells: ({ day: number; iso: string } | null)[] = [];
    for (let i = 0; i < leadingEmpty; i++) cells.push(null);
    for (let d = 1; d <= daysCount; d++) {
      const iso = jalaliToGregorianIso(`${calYear}/${calMonth}/${d}`) ?? '';
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calYear, calMonth, todayIso]);

  return (
    <>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 justify-self-start">
          <h1 className="text-base sm:text-2xl font-black tracking-tight text-[#f5f5f7] truncate">{title}</h1>
        </div>

        <div className="ios-segmented-track inline-flex !p-0.5 sm:!p-1 justify-self-center">
          <button
            type="button"
            onClick={() => onChangeViewMode('day')}
            className={`inline-flex min-h-[30px] sm:min-h-[34px] items-center gap-1 rounded-full px-2.5 sm:px-4 py-1 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'day' ? 'lux-active-pill' : 'text-[#98989d] hover:text-[#f5f5f7]'
            }`}
          >
            <List className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${viewMode === 'day' ? 'text-white' : ''}`} />
            <span>روزانه</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const parts = getJalaliParts(selectedDate);
              setCalYear(parts.jy);
              setCalMonth(parts.jm);
              onChangeViewMode('calendar');
            }}
            className={`inline-flex min-h-[30px] sm:min-h-[34px] items-center gap-1 rounded-full px-2.5 sm:px-4 py-1 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'calendar' ? 'lux-active-pill' : 'text-[#98989d] hover:text-[#f5f5f7]'
            }`}
          >
            <Calendar className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${viewMode === 'calendar' ? 'text-white' : ''}`} />
            <span>تقویم</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenModal}
          className="clinic-btn-primary !h-9 !min-h-[36px] sm:!h-[42px] min-w-[104px] sm:min-w-[132px] justify-center !px-3 sm:!px-5 !text-[11px] sm:!text-xs shrink-0 justify-self-end"
        >
          <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>{actionLabel}</span>
        </button>
      </div>

      {viewMode === 'day' && (
        <GlassCard className="p-3 sm:px-5 rounded-[22px] grid grid-cols-3 items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeDate(addDaysIso(selectedDate, -1))}
            className="justify-self-start inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3.5 py-1.5 text-xs font-bold text-[#f5f5f7] cursor-pointer shrink-0 transition-all"
          >
            <ChevronRight className="h-3.5 w-3.5 text-[#0a84ff]" />
            <span>{formatPersianWeekday(addDaysIso(selectedDate, -1))}</span>
          </button>

          <div className="justify-self-center flex flex-col items-center justify-center text-center leading-tight">
            <span className="text-[15px] sm:text-base font-black text-[#f5f5f7]">
              {selectedDate === todayIso
                ? `امروز ${formatPersianWeekday(selectedDate)}`
                : formatPersianWeekday(selectedDate)}
            </span>
            {selectedDate !== todayIso && (
              <button
                type="button"
                onClick={() => onChangeDate(todayIso)}
                className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#64b5ff] hover:underline cursor-pointer transition-colors"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                <span>بازگشت به امروز</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onChangeDate(addDaysIso(selectedDate, 1))}
            className="justify-self-end inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3.5 py-1.5 text-xs font-bold text-[#f5f5f7] cursor-pointer shrink-0 transition-all"
          >
            <span>{formatPersianWeekday(addDaysIso(selectedDate, 1))}</span>
            <ChevronLeft className="h-3.5 w-3.5 text-[#0a84ff]" />
          </button>
        </GlassCard>
      )}

      {viewMode === 'calendar' && (
        <GlassCard className="p-3 sm:p-5 rounded-[22px] sm:rounded-[24px] space-y-2.5 sm:space-y-4">
          <div className="grid grid-cols-3 items-center gap-2 sm:gap-3">
            <div />

            <div className="justify-self-center flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-[#f5f5f7] cursor-pointer"
                title="ماه قبل"
              >
                <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              <span className="text-xs sm:text-sm font-extrabold text-[#f5f5f7] min-w-[82px] sm:min-w-[100px] text-center whitespace-nowrap">
                {PERSIAN_MONTHS[calMonth - 1]} {toPersianDigits(calYear)}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-[#f5f5f7] cursor-pointer"
                title="ماه بعد"
              >
                <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const parts = getJalaliParts(todayIso);
                setCalYear(parts.jy);
                setCalMonth(parts.jm);
                onChangeDate(todayIso);
              }}
              className="justify-self-end rounded-full bg-[#0a84ff]/15 hover:bg-[#0a84ff]/25 border border-[#0a84ff]/35 px-3 py-1 text-[11px] sm:text-xs font-semibold text-[#64b5ff] cursor-pointer"
            >
              امروز
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[10px] sm:text-[11px] font-semibold text-[#98989d]">
            {JALALI_WEEKDAYS_FULL.map((w) => (
              <div key={w} className="py-1 sm:py-1.5 truncate">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-[52px] sm:h-[92px] rounded-xl sm:rounded-2xl bg-white/[0.02]" />;
              }
              const dayItems = itemsByDate[cell.iso] ?? [];
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;
              return (
                <div
                  key={cell.iso}
                  onClick={() => {
                    onChangeDate(cell.iso);
                    onChangeViewMode('day');
                  }}
                  className={`h-[52px] sm:h-[92px] overflow-hidden rounded-xl sm:rounded-2xl border p-1 sm:p-2 text-right transition-colors cursor-pointer flex flex-col justify-between gap-0.5 sm:gap-1 ${
                    isSelected
                      ? 'border-[#0a84ff] bg-[#0a84ff]/15'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between shrink-0">
                    <span
                      className={`inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-full text-[11px] sm:text-xs font-bold ${
                        isToday
                          ? 'lux-active-pill'
                          : isSelected
                          ? 'text-[#64b5ff]'
                          : 'text-[#f5f5f7]'
                      }`}
                    >
                      {toPersianDigits(cell.day)}
                    </span>
                    {dayItems.length > 0 && (
                      <span className="rounded-full bg-[#0a84ff]/20 border border-[#0a84ff]/40 px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-[#64b5ff]">
                        {toPersianDigits(dayItems.length)}
                      </span>
                    )}
                  </div>

                  {/* Desktop: show patient pill; Mobile: compact dot/count indicator only */}
                  <div className="hidden sm:block space-y-0.5 min-h-0 overflow-hidden">
                    {dayItems.slice(0, 1).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPatient(item.patient);
                        }}
                        className="w-full truncate rounded-lg bg-[#0a84ff]/15 hover:bg-[#0a84ff]/25 px-1.5 py-0.5 text-[10px] font-semibold text-[#64b5ff] transition-colors text-right cursor-pointer block"
                        title={item.label}
                      >
                        {item.label}
                      </button>
                    ))}
                    {dayItems.length > 1 && (
                      <div className="text-[10px] font-medium text-[#98989d] px-1 truncate">
                        +{toPersianDigits(dayItems.length - 1)} مورد دیگر
                      </div>
                    )}
                  </div>

                  {dayItems.length > 0 && (
                    <div className="sm:hidden flex items-center justify-center">
                      <span className="text-[9px] font-bold text-[#64b5ff] truncate">
                        {toPersianDigits(dayItems.length)} نوبت
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}
    </>
  );
}

export function VisitsSectionView({
  patients,
  onSelectPatient,
  onRefresh,
}: {
  patients: Patient[];
  onSelectPatient: (patient: Patient) => void;
  onRefresh: () => Promise<void>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [viewMode, setViewMode] = useState<'day' | 'calendar'>('day');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  interface VisitEntry {
    key: string;
    consultationId?: number;
    isFirstVisit?: boolean;
    patient: Patient;
    visit_date: string;
    visit_number?: number;
    chief_complaint?: string | null;
    doctor_notes?: string | null;
    decision_status?: string;
    next_visit_date?: string | null;
    notes?: string | null;
  }

  const [editingVisit, setEditingVisit] = useState<VisitEntry | null>(null);
  const [deleteConfirmVisit, setDeleteConfirmVisit] = useState<VisitEntry | null>(null);

  const [form, setForm] = useState({
    patient_id: patients[0]?.id ? String(patients[0].id) : '',
    visit_date: today,
    chief_complaint: '',
    doctor_notes: '',
    decision_status: 'undecided' as 'undecided' | 'decided' | 'needs_more_consult' | 'cancelled',
    next_visit_date: '',
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const visitEntries = useMemo(() => {
    const list: VisitEntry[] = [];

    for (const p of patients) {
      const consultations = p.consultations ?? [];
      for (const c of consultations) {
        list.push({
          key: `c-${c.id}`,
          consultationId: c.id,
          patient: p,
          visit_date: c.visit_date,
          visit_number: c.visit_number,
          chief_complaint: c.chief_complaint,
          doctor_notes: c.doctor_notes,
          decision_status: c.decision_status,
          next_visit_date: c.next_visit_date,
          notes: c.doctor_notes ?? c.chief_complaint,
        });
      }
      if (p.first_visit_date && !consultations.some((c) => c.visit_date === p.first_visit_date)) {
        list.push({
          key: `fv-${p.id}`,
          isFirstVisit: true,
          patient: p,
          visit_date: p.first_visit_date,
          notes: 'نوبت ویزیت اولیه',
        });
      }
    }
    return list;
  }, [patients]);

  const itemsByDate = useMemo(() => {
    const map: Record<string, CalendarDayItem[]> = {};
    for (const entry of visitEntries) {
      (map[entry.visit_date] ??= []).push({
        key: entry.key,
        label: `${entry.patient.first_name} ${entry.patient.last_name}`,
        patient: entry.patient,
      });
    }
    return map;
  }, [visitEntries]);

  const dayEntries = useMemo(
    () => visitEntries.filter((entry) => entry.visit_date === selectedDate),
    [visitEntries, selectedDate]
  );
  const getVisitKey = useCallback((entry: VisitEntry) => entry.key, []);
  const {
    orderedItems: orderedEntries,
    draggingKey: visitDraggingKey,
    dragOverKey: visitDragOverKey,
    startDrag: startVisitDrag,
    justDraggedRef: visitJustDraggedRef,
  } = useDragReorder(dayEntries, getVisitKey, `clinic_visit_order:${selectedDate}`);

  const [visitPage, setVisitPage] = useState(1);
  const [visitTableEl, setVisitTableEl] = useState<HTMLDivElement | null>(null);
  const visitPageSize = useAutoPageSize(visitTableEl, 52, 42, 6);

  useEffect(() => {
    setVisitPage(1);
  }, [selectedDate, viewMode]);

  const visitTotalPages = Math.max(1, Math.ceil(orderedEntries.length / visitPageSize));
  const safeVisitPage = Math.min(visitPage, visitTotalPages);
  const pagedEntries = orderedEntries.slice(
    (safeVisitPage - 1) * visitPageSize,
    safeVisitPage * visitPageSize
  );

  const openModal = () => {
    setEditingVisit(null);
    setForm({
      patient_id: patients[0]?.id ? String(patients[0].id) : '',
      visit_date: selectedDate,
      chief_complaint: '',
      doctor_notes: '',
      decision_status: 'undecided',
      next_visit_date: '',
    });
    setShowModal(true);
  };

  const openEditVisitModal = (entry: VisitEntry) => {
    setEditingVisit(entry);
    setForm({
      patient_id: String(entry.patient.id),
      visit_date: entry.visit_date,
      chief_complaint: entry.chief_complaint ?? '',
      doctor_notes: entry.doctor_notes ?? '',
      decision_status:
        (entry.decision_status as 'undecided' | 'decided' | 'needs_more_consult' | 'cancelled') ??
        'undecided',
      next_visit_date: entry.next_visit_date ?? '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pid = Number(form.patient_id);
    if (!pid) return;
    setSaving(true);
    try {
      const payload = {
        visit_date: form.visit_date,
        chief_complaint: form.chief_complaint || null,
        doctor_notes: form.doctor_notes || null,
        decision_status: form.decision_status,
        next_visit_date: form.next_visit_date || null,
      };
      if (editingVisit?.consultationId) {
        await clinicApi.updateConsultation(pid, editingVisit.consultationId, payload);
      } else if (editingVisit?.isFirstVisit) {
        await clinicApi.addConsultation(pid, payload);
        if (form.visit_date !== editingVisit.visit_date) {
          await clinicApi.updatePatient(pid, { first_visit_date: form.visit_date });
        }
      } else {
        await clinicApi.addConsultation(pid, payload);
      }
      setForm({
        ...form,
        chief_complaint: '',
        doctor_notes: '',
        next_visit_date: '',
      });
      setEditingVisit(null);
      setShowModal(false);
      setSelectedDate(form.visit_date);
      await onRefresh();
      notify(editingVisit ? 'نوبت ویزیت با موفقیت ویرایش شد' : 'ویزیت با موفقیت در پرونده بیمار ثبت شد');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteVisit = async () => {
    if (!deleteConfirmVisit) return;
    setDeleting(true);
    try {
      if (deleteConfirmVisit.consultationId) {
        await clinicApi.deleteConsultation(
          deleteConfirmVisit.patient.id,
          deleteConfirmVisit.consultationId
        );
      } else if (deleteConfirmVisit.isFirstVisit) {
        await clinicApi.updatePatient(deleteConfirmVisit.patient.id, { first_visit_date: null });
      }
      setDeleteConfirmVisit(null);
      await onRefresh();
      notify('نوبت ویزیت حذف شد');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={viewMode === 'day' ? 'h-full flex flex-col gap-3 sm:gap-4 min-h-0' : 'space-y-5'}>
      {toast && (
        <div className="fixed bottom-6 left-6 z-50 rounded-full lux-liquid-glass border border-[#0a84ff]/40 px-5 py-2.5 text-xs font-bold text-[#f5f5f7] shadow-xl">
          {toast}
        </div>
      )}

      <div className="shrink-0 flex flex-col gap-3 sm:gap-4">
        <ScheduleHeaderAndControls
          title="بخش ویزیت"
          actionLabel="ثبت ویزیت"
          onOpenModal={openModal}
          viewMode={viewMode}
          onChangeViewMode={setViewMode}
          selectedDate={selectedDate}
          onChangeDate={setSelectedDate}
          todayIso={today}
          itemsByDate={itemsByDate}
          onSelectPatient={onSelectPatient}
        />
      </div>

      {viewMode === 'day' && (
        <GlassCard className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {dayEntries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
              <p className="text-xs text-[#98989d]">در این تاریخ ویزیتی ثبت نشده است.</p>
              <button
                type="button"
                onClick={openModal}
                className="clinic-btn-secondary inline-flex items-center gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ثبت ویزیت برای این روز</span>
              </button>
            </div>
          ) : (
            <div ref={setVisitTableEl} className="flex-1 min-h-0 overflow-auto">
              <table className="w-full min-w-[640px] lg:min-w-0 table-fixed text-center border-collapse">
                <colgroup>
                  <col className="w-[7%]" />
                  <col className="w-[22%]" />
                  <col className="w-[17%]" />
                  <col className="w-[14%]" />
                  <col className="w-[28%]" />
                  <col className="w-[12%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.04] text-[11px] font-bold text-[#98989d]">
                    <th className="py-3 px-2 text-center whitespace-nowrap">ردیف</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">بیمار</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">شماره تماس</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">جلسه</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">یادداشت</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08] text-[13px]">
                  {pagedEntries.map((entry, idx) => (
                    <tr
                      key={entry.key}
                      data-row-key={entry.key}
                      onClick={() => {
                        if (!visitJustDraggedRef.current) onSelectPatient(entry.patient);
                      }}
                      className={`h-[52px] transition-colors cursor-pointer ${
                        visitDraggingKey === entry.key
                          ? 'bg-[#0a84ff]/15 opacity-90'
                          : visitDragOverKey === entry.key && visitDraggingKey
                          ? 'border-t-2 border-t-[#0a84ff] bg-[#0a84ff]/10'
                          : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <td
                        className="py-2 px-1.5 text-center align-middle font-bold text-[#98989d] tabular-nums select-none"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          onPointerDown={startVisitDrag(entry.key)}
                          title="کشیدن برای جابه‌جایی ترتیب"
                          className="inline-flex items-center justify-center gap-0.5 touch-none cursor-grab active:cursor-grabbing rounded-lg px-1 py-1 hover:bg-white/10 transition-colors"
                        >
                          <GripVertical className="h-3.5 w-3.5 opacity-55 shrink-0" />
                          <span>{toPersianDigits((safeVisitPage - 1) * visitPageSize + idx + 1)}</span>
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center align-middle font-bold text-[#f5f5f7]">
                        <div className="truncate">
                          {entry.patient.first_name} {entry.patient.last_name}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-center align-middle text-[#d1d1d6] font-medium tabular-nums whitespace-nowrap">
                        <span dir="ltr" className="inline-block">
                          {entry.patient.phone ? toPersianDigits(entry.patient.phone) : '—'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center align-middle text-[#f5f5f7] font-semibold whitespace-nowrap">
                        {entry.visit_number ? `ویزیت ${toPersianDigits(entry.visit_number)}` : 'ویزیت اول'}
                      </td>
                      <td className="py-2 px-3 text-center align-middle text-[#98989d]">
                        <div className="truncate">{entry.notes ?? '—'}</div>
                      </td>
                      <td className="py-2 px-2 text-center align-middle whitespace-nowrap">
                        <TableRowActions
                          editLabel="ویرایش ویزیت"
                          deleteLabel="حذف ویزیت"
                          onEdit={() => openEditVisitModal(entry)}
                          onDelete={() => setDeleteConfirmVisit(entry)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar
            page={safeVisitPage}
            totalItems={dayEntries.length}
            pageSize={visitPageSize}
            onPageChange={setVisitPage}
          />
        </GlassCard>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-lg ios26-liquid-glass rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.04]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#f5f5f7]">
                <Stethoscope className="h-4 w-4 text-[#0a84ff]" />
                <span>{editingVisit ? 'ویرایش نوبت ویزیت' : 'ثبت ویزیت جدید'}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">انتخاب بیمار</label>
                {editingVisit ? (
                  <div className="ios-input flex items-center justify-between font-bold text-[#f5f5f7]">
                    <span>
                      {editingVisit.patient.first_name} {editingVisit.patient.last_name}
                    </span>
                  </div>
                ) : (
                  <PatientSearchSelect
                    patients={patients}
                    value={form.patient_id}
                    onChange={(pid) => setForm({ ...form, patient_id: pid })}
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">تاریخ ویزیت</label>
                <ShamsiDateInput
                  value={form.visit_date}
                  onChange={(v) => setForm({ ...form, visit_date: v })}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">یادداشت پزشک</label>
                <textarea
                  rows={3}
                  className="ios-input"
                  placeholder="توضیحات مشاوره و معاینه..."
                  value={form.doctor_notes}
                  onChange={(e) => setForm({ ...form, doctor_notes: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="clinic-btn-secondary"
                >
                  انصراف
                </button>
                <button type="submit" disabled={saving} className="clinic-btn-primary">
                  {saving ? 'در حال ذخیره...' : editingVisit ? 'ذخیره تغییرات' : 'ذخیره ویزیت'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirmVisit && (
        <DeleteConfirmModal
          title="حذف نوبت ویزیت"
          description={`آیا از حذف نوبت ویزیت ${deleteConfirmVisit.patient.first_name} ${deleteConfirmVisit.patient.last_name} اطمینان دارید؟ پرونده بیمار حفظ می‌شود و تنها این نوبت ویزیت حذف خواهد شد.`}
          busy={deleting}
          onCancel={() => setDeleteConfirmVisit(null)}
          onConfirm={handleConfirmDeleteVisit}
        />
      )}
    </div>
  );
}

export function SurgeriesSectionView({
  patients,
  onSelectPatient,
  onRefresh,
}: {
  patients: Patient[];
  onSelectPatient: (patient: Patient) => void;
  onRefresh: () => Promise<void>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [viewMode, setViewMode] = useState<'day' | 'calendar'>('day');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [deleteConfirmPatient, setDeleteConfirmPatient] = useState<Patient | null>(null);

  const [form, setForm] = useState({
    patient_id: patients[0]?.id ? String(patients[0].id) : '',
    surgery_date: today,
    surgery_time: '',
    hospital_name: '',
    surgery_type: '' as '' | SurgeryType,
    surgery_cost: '',
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const itemsByDate = useMemo(() => {
    const map: Record<string, CalendarDayItem[]> = {};
    for (const p of patients) {
      if (!p.surgery_date) continue;
      (map[p.surgery_date] ??= []).push({
        key: `s-${p.id}`,
        label: `${p.first_name} ${p.last_name}${p.surgery_time ? ` (${toPersianDigits(p.surgery_time)})` : ''}`,
        patient: p,
      });
    }
    return map;
  }, [patients]);

  const daySurgeries = useMemo(
    () =>
      patients
        .filter((p) => p.surgery_date === selectedDate)
        .sort((a, b) => (a.surgery_time ?? '').localeCompare(b.surgery_time ?? '')),
    [patients, selectedDate]
  );
  const getSurgeryKey = useCallback((p: Patient) => String(p.id), []);
  const {
    orderedItems: orderedSurgeries,
    draggingKey: surgeryDraggingKey,
    dragOverKey: surgeryDragOverKey,
    startDrag: startSurgeryDrag,
    justDraggedRef: surgeryJustDraggedRef,
  } = useDragReorder(daySurgeries, getSurgeryKey, `clinic_surgery_order:${selectedDate}`);

  const [surgeryPage, setSurgeryPage] = useState(1);
  const [surgeryTableEl, setSurgeryTableEl] = useState<HTMLDivElement | null>(null);
  const surgeryPageSize = useAutoPageSize(surgeryTableEl, 52, 42, 6);

  useEffect(() => {
    setSurgeryPage(1);
  }, [selectedDate, viewMode]);

  const surgeryTotalPages = Math.max(1, Math.ceil(orderedSurgeries.length / surgeryPageSize));
  const safeSurgeryPage = Math.min(surgeryPage, surgeryTotalPages);
  const pagedSurgeries = orderedSurgeries.slice(
    (safeSurgeryPage - 1) * surgeryPageSize,
    safeSurgeryPage * surgeryPageSize
  );

  const openModal = () => {
    setEditingPatient(null);
    setForm({
      patient_id: patients[0]?.id ? String(patients[0].id) : '',
      surgery_date: selectedDate,
      surgery_time: '',
      hospital_name: '',
      surgery_type: '',
      surgery_cost: '',
    });
    setShowModal(true);
  };

  const openEditModal = (patient: Patient) => {
    setEditingPatient(patient);
    setForm({
      patient_id: String(patient.id),
      surgery_date: patient.surgery_date ?? selectedDate,
      surgery_time: patient.surgery_time ?? '',
      hospital_name: patient.hospital_name ?? '',
      surgery_type: (patient.surgery_type ?? '') as '' | SurgeryType,
      surgery_cost: patient.surgery_cost != null ? String(patient.surgery_cost) : '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pid = Number(form.patient_id);
    if (!pid || !form.surgery_date) return;
    setSaving(true);
    try {
      const parsedCost = form.surgery_cost.trim()
        ? Number(form.surgery_cost.replace(/[^0-9]/g, ''))
        : null;
      await clinicApi.updatePatient(pid, {
        surgery_date: form.surgery_date,
        surgery_time: form.surgery_time || null,
        hospital_name: form.hospital_name || null,
        surgery_type: form.surgery_type || null,
        surgery_cost: parsedCost && !Number.isNaN(parsedCost) ? parsedCost : null,
        clinic_status: 'surgery',
      });
      const wasEditing = Boolean(editingPatient);
      setEditingPatient(null);
      setShowModal(false);
      setSelectedDate(form.surgery_date);
      await onRefresh();
      notify(wasEditing ? 'نوبت عمل با موفقیت ویرایش شد' : 'نوبت عمل در پرونده بیمار ثبت شد');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteSurgery = async () => {
    if (!deleteConfirmPatient) return;
    setDeleting(true);
    try {
      await clinicApi.updatePatient(deleteConfirmPatient.id, {
        surgery_date: null,
        surgery_time: null,
        hospital_name: null,
        ...(deleteConfirmPatient.clinic_status === 'surgery' ? { clinic_status: 'visit' as const } : {}),
      });
      setDeleteConfirmPatient(null);
      await onRefresh();
      notify('نوبت عمل حذف شد');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={viewMode === 'day' ? 'h-full flex flex-col gap-3 sm:gap-4 min-h-0' : 'space-y-5'}>
      {toast && (
        <div className="fixed bottom-6 left-6 z-50 rounded-full lux-liquid-glass border border-[#0a84ff]/40 px-5 py-2.5 text-xs font-bold text-[#f5f5f7] shadow-xl">
          {toast}
        </div>
      )}

      <div className="shrink-0 flex flex-col gap-3 sm:gap-4">
        <ScheduleHeaderAndControls
          title="بخش عمل"
          actionLabel="ثبت عمل"
          onOpenModal={openModal}
          viewMode={viewMode}
          onChangeViewMode={setViewMode}
          selectedDate={selectedDate}
          onChangeDate={setSelectedDate}
          todayIso={today}
          itemsByDate={itemsByDate}
          onSelectPatient={onSelectPatient}
        />
      </div>

      {viewMode === 'day' && (
        <GlassCard className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {daySurgeries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
              <p className="text-xs text-[#98989d]">در این تاریخ عملی ثبت نشده است.</p>
              <button
                type="button"
                onClick={openModal}
                className="clinic-btn-secondary inline-flex items-center gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ثبت نوبت عمل برای این روز</span>
              </button>
            </div>
          ) : (
            <div ref={setSurgeryTableEl} className="flex-1 min-h-0 overflow-auto">
              <table className="w-full min-w-[760px] lg:min-w-0 table-fixed text-center border-collapse">
                <colgroup>
                  <col className="w-[6%]" />
                  <col className="w-[15%]" />
                  <col className="w-[13%]" />
                  <col className="w-[8%]" />
                  <col className="w-[12%]" />
                  <col className="w-[13%]" />
                  <col className="w-[13%]" />
                  <col className="w-[10%]" />
                  <col className="w-[10%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.04] text-[11px] font-bold text-[#98989d]">
                    <th className="py-3 px-2 text-center whitespace-nowrap">ردیف</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">بیمار</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">شماره تماس</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">ساعت</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">کد ملی</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">نوع عمل</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">هزینه عمل</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">وضعیت</th>
                    <th className="py-3 px-2 text-center whitespace-nowrap">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08] text-[13px]">
                  {pagedSurgeries.map((patient, idx) => {
                    const days = daysUntil(patient.surgery_date);
                    const rowKey = String(patient.id);
                    return (
                      <tr
                        key={patient.id}
                        data-row-key={rowKey}
                        onClick={() => {
                          if (!surgeryJustDraggedRef.current) onSelectPatient(patient);
                        }}
                        className={`h-[52px] transition-colors cursor-pointer ${
                          surgeryDraggingKey === rowKey
                            ? 'bg-[#0a84ff]/15 opacity-90'
                            : surgeryDragOverKey === rowKey && surgeryDraggingKey
                            ? 'border-t-2 border-t-[#0a84ff] bg-[#0a84ff]/10'
                            : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <td
                          className="py-2 px-1.5 text-center align-middle font-bold text-[#98989d] tabular-nums select-none"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span
                            onPointerDown={startSurgeryDrag(rowKey)}
                            title="کشیدن برای جابه‌جایی ترتیب"
                            className="inline-flex items-center justify-center gap-0.5 touch-none cursor-grab active:cursor-grabbing rounded-lg px-1 py-1 hover:bg-white/10 transition-colors"
                          >
                            <GripVertical className="h-3.5 w-3.5 opacity-55 shrink-0" />
                            <span>{toPersianDigits((safeSurgeryPage - 1) * surgeryPageSize + idx + 1)}</span>
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center align-middle font-bold text-[#f5f5f7]">
                          <div className="truncate">
                            {patient.first_name} {patient.last_name}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center align-middle text-[#d1d1d6] font-medium tabular-nums whitespace-nowrap">
                          <span dir="ltr" className="inline-block">
                            {patient.phone ? toPersianDigits(patient.phone) : '—'}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center align-middle font-bold text-[#f5f5f7] tabular-nums whitespace-nowrap">
                          {patient.surgery_time ? toPersianDigits(patient.surgery_time) : '—'}
                        </td>
                        <td className="py-2 px-2 text-center align-middle text-[#d1d1d6] font-medium tabular-nums whitespace-nowrap">
                          <span dir="ltr" className="inline-block">
                            {patient.national_code ? toPersianDigits(patient.national_code) : '—'}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center align-middle text-[#d1d1d6] whitespace-nowrap">
                          <div className="truncate">
                            {patient.surgery_type ? SURGERY_TYPE_LABELS[patient.surgery_type] : '—'}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center align-middle text-[#64b5ff] font-semibold tabular-nums whitespace-nowrap">
                          <div className="truncate">{formatToman(patient.surgery_cost)}</div>
                        </td>
                        <td className="py-2 px-2 text-center align-middle whitespace-nowrap">
                          {days !== null ? (
                            <span
                              className={`inline-flex items-center justify-center rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                days === 0
                                  ? 'lux-active-pill'
                                  : days > 0
                                  ? 'bg-[#0a84ff]/15 text-[#64b5ff] border border-[#0a84ff]/35'
                                  : 'bg-white/[0.08] text-[#98989d] border border-white/15'
                              }`}
                            >
                              {days > 0
                                ? `${toPersianDigits(days)} روز مانده`
                                : days === 0
                                ? 'امروز'
                                : `${toPersianDigits(Math.abs(days))} روز گذشته`}
                            </span>
                          ) : (
                            <span className="text-[#98989d]">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-center align-middle whitespace-nowrap">
                          <TableRowActions
                            editLabel="ویرایش نوبت عمل"
                            deleteLabel="حذف نوبت عمل"
                            onEdit={() => openEditModal(patient)}
                            onDelete={() => setDeleteConfirmPatient(patient)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar
            page={safeSurgeryPage}
            totalItems={daySurgeries.length}
            pageSize={surgeryPageSize}
            onPageChange={setSurgeryPage}
          />
        </GlassCard>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-lg ios26-liquid-glass rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.04]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#f5f5f7]">
                <CalendarClock className="h-4 w-4 text-[#0a84ff]" />
                <span>{editingPatient ? 'ویرایش نوبت عمل' : 'ثبت نوبت عمل جدید'}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">انتخاب بیمار</label>
                {editingPatient ? (
                  <div className="ios-input flex items-center justify-between font-bold text-[#f5f5f7]">
                    <span>
                      {editingPatient.first_name} {editingPatient.last_name}
                    </span>
                  </div>
                ) : (
                  <PatientSearchSelect
                    patients={patients}
                    value={form.patient_id}
                    onChange={(pid) => setForm({ ...form, patient_id: pid })}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">تاریخ عمل</label>
                  <ShamsiDateInput
                    value={form.surgery_date}
                    onChange={(v) => setForm({ ...form, surgery_date: v })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">ساعت عمل</label>
                  <input
                    dir="ltr"
                    className="ios-input text-left"
                    placeholder="08:30"
                    value={form.surgery_time}
                    onChange={(e) => setForm({ ...form, surgery_time: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">نوع عمل</label>
                  <LuxurySelect
                    value={form.surgery_type}
                    onChange={(val) => setForm({ ...form, surgery_type: val as '' | SurgeryType })}
                    options={[
                      { value: '', label: 'انتخاب نوع عمل' },
                      { value: 'primary_simple', label: SURGERY_TYPE_LABELS.primary_simple },
                      { value: 'primary_cartilage', label: SURGERY_TYPE_LABELS.primary_cartilage },
                      { value: 'revision', label: SURGERY_TYPE_LABELS.revision },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">هزینه عمل (تومان)</label>
                  <input
                    dir="ltr"
                    inputMode="numeric"
                    className="ios-input text-left"
                    placeholder="145000000"
                    value={form.surgery_cost}
                    onChange={(e) =>
                      setForm({ ...form, surgery_cost: e.target.value.replace(/[^0-9]/g, '') })
                    }
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">بیمارستان</label>
                <input
                  className="ios-input"
                  placeholder="نام بیمارستان یا مرکز جراحی"
                  value={form.hospital_name}
                  onChange={(e) => setForm({ ...form, hospital_name: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="clinic-btn-secondary"
                >
                  انصراف
                </button>
                <button type="submit" disabled={saving} className="clinic-btn-primary">
                  {saving ? 'در حال ذخیره...' : editingPatient ? 'ذخیره تغییرات' : 'ذخیره نوبت عمل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirmPatient && (
        <DeleteConfirmModal
          title="حذف نوبت عمل"
          description={`آیا از حذف نوبت عمل ${deleteConfirmPatient.first_name} ${deleteConfirmPatient.last_name} اطمینان دارید؟ پرونده بیمار حفظ می‌شود و تنها اطلاعات نوبت عمل پاک خواهد شد.`}
          busy={deleting}
          onCancel={() => setDeleteConfirmPatient(null)}
          onConfirm={handleConfirmDeleteSurgery}
        />
      )}
    </div>
  );
}
