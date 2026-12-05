import React, { useState } from 'react';
import { CalendarClock, Check, Clock, Plus, Save } from 'lucide-react';
import { clinicApi } from '../../lib/api';
import { daysUntil, formatPersianDate, formatToman, toPersianDigits } from '../../lib/jalali';
import {
  normalizeClinicStatus,
  SURGERY_TYPE_LABELS,
  type Patient,
  type SurgeryType,
} from '../../types/clinic';
import { GlassCard, LuxurySelect, ShamsiDateInput } from '../IosUI';

export function SurgeryScheduleTab({
  patient,
  onRefresh,
  onNotify,
}: {
  patient: Patient;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}) {
  const [form, setForm] = useState({
    surgery_date: patient.surgery_date ?? '',
    surgery_time: patient.surgery_time ?? '',
    hospital_name: patient.hospital_name ?? '',
    surgery_type: (patient.surgery_type ?? '') as '' | SurgeryType,
    surgery_cost: patient.surgery_cost != null ? String(patient.surgery_cost) : '',
  });
  const [saving, setSaving] = useState(false);

  const days = daysUntil(form.surgery_date || null);
  const isCompletedStatus = normalizeClinicStatus(patient.clinic_status) === 'completed';

  const parsedCost = form.surgery_cost.trim()
    ? Number(form.surgery_cost.replace(/[^0-9]/g, ''))
    : null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await clinicApi.updatePatient(patient.id, {
        surgery_date: form.surgery_date || null,
        surgery_time: form.surgery_time || null,
        hospital_name: form.hospital_name || null,
        surgery_type: form.surgery_type || null,
        surgery_cost: parsedCost && !Number.isNaN(parsedCost) ? parsedCost : null,
      });
      await onRefresh();
      onNotify('نوبت عمل ذخیره شد');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره نوبت عمل', 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <GlassCard className="lg:col-span-4 p-6 flex flex-col justify-between gap-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl lux-active-pill">
            <CalendarClock className="h-5 w-5 text-white" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#f5f5f7]">روزشمار تا عمل</h2>
            <p className="text-xs text-[#98989d]">محاسبه خودکار از تاریخ عمل</p>
          </div>
        </div>

        <div className="py-4 text-center space-y-1">
          {days === null ? (
            <p className="text-sm font-semibold text-[#98989d]">تاریخ عمل تعیین نشده است</p>
          ) : days > 0 ? (
            <>
              <p className="text-4xl font-extrabold text-[#f5f5f7] tabular-nums">{toPersianDigits(days)}</p>
              <p className="text-xs font-semibold text-[#98989d]">روز باقی‌مانده تا عمل</p>
            </>
          ) : days === 0 ? (
            <p className="text-lg font-extrabold text-[#64b5ff]">عمل جراحی امروز است</p>
          ) : (
            <>
              <p
                className={`text-4xl font-extrabold tabular-nums ${
                  isCompletedStatus ? 'text-[#64b5ff]' : 'text-[#f5f5f7]'
                }`}
              >
                {toPersianDigits(Math.abs(days))}
              </p>
              <p className="text-xs font-semibold text-[#98989d]">روز از تاریخ عمل گذشته است</p>
            </>
          )}
        </div>

        <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-[#98989d]">
          <div className="flex items-center justify-between">
            <span>تاریخ ثبت‌شده</span>
            <strong className="text-[#f5f5f7]">{formatPersianDate(form.surgery_date || null)}</strong>
          </div>
          <div className="flex items-center justify-between">
            <span>نوع عمل</span>
            <strong className="text-[#f5f5f7]">
              {form.surgery_type ? SURGERY_TYPE_LABELS[form.surgery_type] : '—'}
            </strong>
          </div>
          <div className="flex items-center justify-between">
            <span>هزینه عمل</span>
            <strong className="text-[#64b5ff]">
              {parsedCost ? formatToman(parsedCost) : '—'}
            </strong>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="lg:col-span-8 p-6">
        <h2 className="text-base font-bold text-[#f5f5f7] mb-4">تنظیم و ویرایش نوبت عمل</h2>
        <form onSubmit={handleSave} className="space-y-5">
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
              <div className="relative">
                <Clock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#98989d]" />
                <input
                  dir="ltr"
                  placeholder="08:30"
                  className="ios-input pl-9 text-right"
                  value={form.surgery_time}
                  onChange={(e) => setForm({ ...form, surgery_time: e.target.value })}
                />
              </div>
            </div>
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
                placeholder="مثال: 145000000"
                value={form.surgery_cost}
                onChange={(e) =>
                  setForm({ ...form, surgery_cost: e.target.value.replace(/[^0-9]/g, '') })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#98989d] mb-1.5">بیمارستان / مرکز جراحی</label>
              <input
                className="ios-input"
                placeholder="مثال: بیمارستان جم"
                value={form.hospital_name}
                onChange={(e) => setForm({ ...form, hospital_name: e.target.value })}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex justify-end">
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'در حال ذخیره...' : 'ذخیره نوبت عمل'}</span>
            </button>
          </div>
        </form>
      </GlassCard>
    </div>
  );
}

export function VisitsTab({
  patient,
  onRefresh,
  onNotify,
}: {
  patient: Patient;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}) {
  const [visit, setVisit] = useState({
    visit_date: new Date().toISOString().slice(0, 10),
    chief_complaint: '',
    doctor_notes: '',
    decision_status: 'needs_more_consult' as 'undecided' | 'decided' | 'needs_more_consult' | 'cancelled',
    next_visit_date: '',
  });
  const [saving, setSaving] = useState(false);

  const addVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await clinicApi.addConsultation(patient.id, {
        ...visit,
        next_visit_date: visit.next_visit_date || null,
      });
      setVisit({
        visit_date: new Date().toISOString().slice(0, 10),
        chief_complaint: '',
        doctor_notes: '',
        decision_status: 'needs_more_consult',
        next_visit_date: '',
      });
      await onRefresh();
      onNotify('جلسه ویزیت جدید ثبت شد');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت ویزیت', 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <GlassCard className="p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#f5f5f7]">ثبت ویزیت / مشاوره جدید</h2>
          <p className="text-xs text-[#98989d] mt-0.5">امکان ثبت جلسات متعدد مشاوره تا تصمیم نهایی بیمار</p>
        </div>

        <form onSubmit={addVisit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#98989d] mb-1.5">تاریخ ویزیت</label>
            <ShamsiDateInput value={visit.visit_date} onChange={(v) => setVisit({ ...visit, visit_date: v })} />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#98989d] mb-1.5">خواسته بیمار و نکات</label>
            <input
              className="ios-input"
              placeholder="مثال: اصلاح قوز و نوک بینی..."
              value={visit.chief_complaint}
              onChange={(e) => setVisit({ ...visit, chief_complaint: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#98989d] mb-1.5">یادداشت پزشک</label>
            <textarea
              rows={3}
              className="ios-input resize-none"
              placeholder="نتیجه معاینه و توضیحات دکتر جانی‌پور..."
              value={visit.doctor_notes}
              onChange={(e) => setVisit({ ...visit, doctor_notes: e.target.value })}
            />
          </div>

          <div className="pt-4 border-t border-white/10 flex justify-end">
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              <Plus className="h-4 w-4" />
              <span>{saving ? 'در حال ثبت...' : 'ثبت جلسه ویزیت'}</span>
            </button>
          </div>
        </form>
      </GlassCard>

      <GlassCard className="p-6 space-y-4">
        <h2 className="text-base font-bold text-[#f5f5f7]">تاریخچه ویزیت‌ها و مشاوره‌ها</h2>
        {(patient.consultations ?? []).length === 0 ? (
          <p className="py-12 text-center text-xs text-[#98989d]">هنوز جلسه ویزیتی ثبت نشده است</p>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {(patient.consultations ?? []).map((v) => (
              <div key={v.id} className="py-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-bold text-[#f5f5f7]">
                    <span>ویزیت شماره {toPersianDigits(v.visit_number)}</span>
                  </span>
                  <span className="font-medium text-[#98989d]">{formatPersianDate(v.visit_date)}</span>
                </div>
                {v.chief_complaint && <p className="text-xs font-medium text-[#f5f5f7]">{v.chief_complaint}</p>}
                {v.doctor_notes && <p className="text-xs text-[#98989d]">{v.doctor_notes}</p>}
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}

export function EducationTab({
  patient,
  onRefresh,
}: {
  patient: Patient;
  onRefresh: () => Promise<void>;
}) {
  const preOp = (patient.educations ?? []).filter((e) => e.phase === 'pre_op');
  const postOp = (patient.educations ?? []).filter((e) => e.phase === 'post_op');
  const postOpFirst = normalizeClinicStatus(patient.clinic_status) === 'completed';

  const preOpAllDone = preOp.length > 0 && preOp.every((i) => i.is_completed);
  const postOpAllDone = postOp.length > 0 && postOp.every((i) => i.is_completed);

  const toggleAllPhase = async (items: typeof preOp, targetDone: boolean) => {
    const toUpdate = items.filter((i) => i.is_completed !== targetDone);
    if (toUpdate.length === 0) return;
    await Promise.all(toUpdate.map((item) => clinicApi.toggleEducation(patient.id, item.id, targetDone)));
    await onRefresh();
  };

  const renderPhaseCard = (
    title: string,
    subtitle: string,
    items: typeof preOp,
    allDone: boolean,
    orderCls: string
  ) => (
    <GlassCard className={`p-6 space-y-3 ${orderCls}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#f5f5f7]">{title}</h2>
          <p className="text-xs text-[#98989d] mt-0.5">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleAllPhase(items, !allDone)}
            className="rounded-full bg-white/[0.08] hover:bg-white/[0.14] px-3 py-1 text-[11px] font-semibold text-[#f5f5f7] transition-colors cursor-pointer"
          >
            {allDone ? 'برداشتن همه' : 'تیک زدن همه'}
          </button>
          <span className="text-xs font-bold text-[#98989d] tabular-nums">
            {toPersianDigits(items.filter((i) => i.is_completed).length)}/{toPersianDigits(items.length)}
          </span>
        </div>
      </div>
      <div className="divide-y divide-white/[0.08]">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={async () => {
              await clinicApi.toggleEducation(patient.id, item.id, !item.is_completed);
              await onRefresh();
            }}
            className="w-full flex items-start justify-start gap-3 py-3 !text-right cursor-pointer"
          >
            <span
              className={`mt-0.5 inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border ${
                item.is_completed
                  ? 'bg-[#0a84ff] border-[#0a84ff] text-white'
                  : 'border-white/20 bg-white/[0.05]'
              }`}
            >
              {item.is_completed && <Check className="h-3 w-3" />}
            </span>
            <span className="flex-1 !text-right text-xs font-medium text-[#f5f5f7] leading-relaxed">
              {item.title}
            </span>
          </button>
        ))}
      </div>
    </GlassCard>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {renderPhaseCard(
        'آموزش‌های پیش از عمل',
        'موارد الزامی پیش از روز جراحی',
        preOp,
        preOpAllDone,
        postOpFirst ? 'lg:order-2' : 'lg:order-1'
      )}
      {renderPhaseCard(
        'آموزش‌های پس از عمل',
        'مراقبت‌های بعد از جراحی و علائم هشدار',
        postOp,
        postOpAllDone,
        postOpFirst ? 'lg:order-1' : 'lg:order-2'
      )}
    </div>
  );
}
