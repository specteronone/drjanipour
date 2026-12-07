import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Pencil, Plus, Search, X } from 'lucide-react';
import { clinicApi } from '../lib/api';
import { formatPersianDate, toPersianDigits } from '../lib/jalali';
import { normalizeClinicStatus, type ClinicStatus, type Patient } from '../types/clinic';
import {
  DeleteConfirmModal,
  GlassCard,
  LuxurySelect,
  PaginationBar,
  ShamsiDateInput,
  TableRowActions,
  useAutoPageSize,
} from './IosUI';

const STATUS_FILTERS: { key: '' | ClinicStatus; label: string; dot: string }[] = [
  { key: '', label: 'همه', dot: 'bg-[#8e8e93]' },
  { key: 'visit', label: 'ویزیت', dot: 'bg-[#8e8e93]' },
  { key: 'surgery', label: 'عمل', dot: 'bg-[#0a84ff]' },
  { key: 'completed', label: 'تکمیل', dot: 'bg-[#5e5ce6]' },
];

const STATUS_OPTIONS: { value: ClinicStatus; label: string; badgeClass: string }[] = [
  {
    value: 'visit',
    label: 'ویزیت',
    badgeClass: 'bg-white/[0.08] text-[#d1d1d6] border-white/15 hover:border-white/30',
  },
  {
    value: 'surgery',
    label: 'عمل',
    badgeClass: 'bg-white/[0.08] text-[#d1d1d6] border-white/15 hover:border-white/30',
  },
  {
    value: 'completed',
    label: 'تکمیل',
    badgeClass: 'bg-white/[0.08] text-[#d1d1d6] border-white/15 hover:border-white/30',
  },
];

function PatientStatusMenuPill({
  patient,
  onUpdated,
}: {
  patient: Patient;
  onUpdated: () => Promise<void>;
}) {
  const propStatus = normalizeClinicStatus(patient.clinic_status);
  const [optimisticStatus, setOptimisticStatus] = useState<ClinicStatus>(propStatus);
  useEffect(() => {
    setOptimisticStatus(propStatus);
  }, [propStatus]);

  const current = optimisticStatus;
  const currentOption = STATUS_OPTIONS.find((o) => o.value === current) ?? STATUS_OPTIONS[0];
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const updatePos = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = 120;
    const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 8));
    setCoords({ top: rect.bottom + 6, left });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePos();
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(t) &&
        (!menuRef.current || !menuRef.current.contains(t))
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`تغییر وضعیت ${patient.first_name} ${patient.last_name}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`inline-flex w-[86px] items-center justify-between gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap ${currentOption.badgeClass}`}
      >
        <span>{currentOption.label}</span>
        <ChevronDown className="h-3 w-3 shrink-0 opacity-80" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            onClick={(e) => e.stopPropagation()}
            style={{ position: 'fixed', top: coords.top, left: coords.left, width: 132, zIndex: 9999 }}
            className="lg-dropdown-menu p-1.5 space-y-0.5"
          >
            {STATUS_OPTIONS.map((opt) => {
              const selected = opt.value === current;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={async () => {
                    setOpen(false);
                    if (opt.value === current) return;
                    const previous = current;
                    setOptimisticStatus(opt.value);
                    try {
                      await clinicApi.updatePatient(patient.id, { clinic_status: opt.value });
                      void onUpdated();
                    } catch {
                      setOptimisticStatus(previous);
                    }
                  }}
                  className={`lg-dropdown-item rounded-xl ${
                    selected ? 'lg-dropdown-item-active' : ''
                  }`}
                >
                  <span>{opt.label}</span>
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

export function PatientsDirectoryView({
  patients,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onNewPatient,
  onSelectPatient,
  onRefresh,
}: {
  patients: Patient[];
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  onNewPatient: () => void;
  onSelectPatient: (patient: Patient) => void;
  onRefresh: () => Promise<void>;
}) {
  const [page, setPage] = useState(1);
  const [tableContainerEl, setTableContainerEl] = useState<HTMLDivElement | null>(null);
  const pageSize = useAutoPageSize(tableContainerEl, 52, 42, 6);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(patients.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedPatients = patients.slice((safePage - 1) * pageSize, safePage * pageSize);

  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [deleteConfirmPatient, setDeleteConfirmPatient] = useState<Patient | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    national_code: '',
    city: '',
    clinic_status: 'visit' as ClinicStatus,
    surgery_date: '',
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const openEditModal = (patient: Patient) => {
    setEditingPatient(patient);
    setForm({
      first_name: patient.first_name,
      last_name: patient.last_name,
      phone: patient.phone,
      national_code: patient.national_code ?? '',
      city: patient.city ?? '',
      clinic_status: normalizeClinicStatus(patient.clinic_status),
      surgery_date: patient.surgery_date ?? '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPatient) return;
    setSaving(true);
    try {
      await clinicApi.updatePatient(editingPatient.id, {
        first_name: form.first_name,
        last_name: form.last_name,
        phone: form.phone,
        national_code: form.national_code || null,
        city: form.city || null,
        clinic_status: form.clinic_status,
        surgery_date: form.surgery_date || null,
      });
      setEditingPatient(null);
      await onRefresh();
      notify('مشخصات بیمار با موفقیت ویرایش شد');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmPatient) return;
    setDeleting(true);
    try {
      await clinicApi.deletePatient(deleteConfirmPatient.id);
      setDeleteConfirmPatient(null);
      await onRefresh();
      notify('پرونده بیمار با موفقیت حذف شد');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="h-full flex flex-col gap-3 sm:gap-4 min-h-0">
      {toast && (
        <div className="fixed bottom-6 left-6 z-50 rounded-full lux-liquid-glass border border-[#0a84ff]/40 px-5 py-2.5 text-xs font-bold text-[#f5f5f7] shadow-xl">
          {toast}
        </div>
      )}

      {/* Unified Top Bar matching Visits & Surgeries */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="ds-page-title">
            پرونده بیماران
          </h1>
        </div>

        <button
          type="button"
          onClick={onNewPatient}
          className="clinic-btn-primary !h-9 !min-h-[36px] sm:!h-[42px] min-w-[104px] sm:min-w-[132px] justify-center !px-3 sm:!px-5 !text-[11px] sm:!text-xs shrink-0"
        >
          <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>بیمار جدید</span>
        </button>
      </div>

      {/* Search & Status Pills */}
      <GlassCard className="shrink-0 p-3 sm:px-5 rounded-[22px] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#98989d]" />
          <input
            className="ios-input pr-11 pl-10 !rounded-full"
            placeholder="جستجوی نام، کد ملی یا شماره تماس..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
              title="پاک کردن جستجو"
              aria-label="پاک کردن جستجو"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="ios-segmented-track grid grid-cols-4 md:inline-flex items-center justify-center gap-1 w-full md:w-auto shrink-0">
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => onStatusFilterChange(f.key)}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-full px-3 sm:px-4 py-1 text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'lux-active-pill'
                    : 'text-[#98989d] hover:text-[#f5f5f7]'
                }`}
              >
                {f.key !== '' && (
                  <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-white' : f.dot}`} />
                )}
                <span>{f.label}</span>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Centered Fixed-Width Patient Directory Table matching Visits & Surgeries */}
      <GlassCard className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {patients.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-3">
            <p className="text-xs text-[#98989d]">پرونده‌ای با این مشخصات یافت نشد.</p>
            <button
              type="button"
              onClick={onNewPatient}
              className="clinic-btn-secondary inline-flex items-center gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ثبت بیمار جدید</span>
            </button>
          </div>
        ) : (
          <div ref={setTableContainerEl} className="flex-1 min-h-0 overflow-auto">
            <table className="w-full min-w-[780px] table-fixed text-center border-collapse">
              <colgroup>
                <col className="w-[21%]" />
                <col className="w-[17%]" />
                <col className="w-[16%]" />
                <col className="w-[16%]" />
                <col className="w-[18%]" />
                <col className="w-[12%]" />
              </colgroup>
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.04] text-[11px] font-bold text-[#98989d]">
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">بیمار</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">شماره تماس</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">کد ملی</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">تاریخ عمل</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">وضعیت</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08] text-[13px]">
                {pagedPatients.map((patient) => (
                  <tr
                    key={patient.id}
                    onClick={() => onSelectPatient(patient)}
                    className="h-[52px] hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <td className="py-2 px-3 text-center align-middle font-bold text-[#f5f5f7]">
                      <div className="truncate">
                        {patient.first_name} {patient.last_name}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center align-middle text-[#d1d1d6] font-medium tabular-nums whitespace-nowrap">
                      <span dir="ltr" className="inline-block">
                        {patient.phone ? toPersianDigits(patient.phone) : '—'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-center align-middle text-[#d1d1d6] font-medium tabular-nums whitespace-nowrap">
                      <span dir="ltr" className="inline-block">
                        {patient.national_code ? toPersianDigits(patient.national_code) : '—'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-center align-middle text-[#f5f5f7] font-semibold tabular-nums whitespace-nowrap">
                      {patient.surgery_date ? formatPersianDate(patient.surgery_date) : '—'}
                    </td>
                    <td className="py-2 px-3 text-center align-middle whitespace-nowrap">
                      <PatientStatusMenuPill patient={patient} onUpdated={onRefresh} />
                    </td>
                    <td className="py-2 px-3 text-center align-middle whitespace-nowrap">
                      <TableRowActions
                        editLabel="ویرایش مشخصات بیمار"
                        deleteLabel="حذف پرونده بیمار"
                        onEdit={() => openEditModal(patient)}
                        onDelete={() => setDeleteConfirmPatient(patient)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar
          page={safePage}
          totalItems={patients.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </GlassCard>

      {editingPatient && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setEditingPatient(null)}
        >
          <div
            className="w-full max-w-lg ios26-liquid-glass rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.04]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#f5f5f7]">
                <Pencil className="h-4 w-4 text-[#0a84ff]" />
                <span>ویرایش مشخصات بیمار</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingPatient(null)}
                aria-label="بستن"
                className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">نام</label>
                  <input
                    required
                    className="ios-input"
                    value={form.first_name}
                    onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">نام خانوادگی</label>
                  <input
                    required
                    className="ios-input"
                    value={form.last_name}
                    onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">شماره تماس</label>
                  <input
                    required
                    dir="ltr"
                    className="ios-input text-left"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">کد ملی</label>
                  <input
                    dir="ltr"
                    maxLength={10}
                    className="ios-input text-left"
                    placeholder="مثلا ۰۰۱۲۳۴۵۶۷۸"
                    value={form.national_code}
                    onChange={(e) => setForm({ ...form, national_code: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">شهر</label>
                  <input
                    className="ios-input"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">وضعیت</label>
                  <LuxurySelect
                    value={form.clinic_status}
                    onChange={(val) => setForm({ ...form, clinic_status: val as ClinicStatus })}
                    options={[
                      { value: 'visit', label: 'ویزیت' },
                      { value: 'surgery', label: 'عمل' },
                      { value: 'completed', label: 'تکمیل' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">
                    تاریخ عمل (اختیاری)
                  </label>
                  <ShamsiDateInput
                    value={form.surgery_date}
                    onChange={(v) => setForm({ ...form, surgery_date: v })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingPatient(null)}
                  className="clinic-btn-secondary"
                >
                  انصراف
                </button>
                <button type="submit" disabled={saving} className="clinic-btn-primary">
                  {saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirmPatient && (
        <DeleteConfirmModal
          title="حذف پرونده بیمار"
          description={`آیا از حذف پرونده «${deleteConfirmPatient.first_name} ${deleteConfirmPatient.last_name}» مطمئن هستید؟`}
          busy={deleting}
          onCancel={() => setDeleteConfirmPatient(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
