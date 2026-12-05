import React, { useState } from 'react';
import { X } from 'lucide-react';
import { clinicApi } from '../lib/api';
import type { Patient } from '../types/clinic';
import { LuxurySelect, ShamsiDateInput } from './IosUI';

export function NewPatientModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (patient: Patient) => void;
}) {
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    birth_date: '',
    national_code: '',
    city: 'تهران',
    phone: '',
    emergency_phone: '',
    gender: 'female' as 'female' | 'male',
    hospital_name: '',
    initial_chief_complaint: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await clinicApi.createPatient({
        ...form,
        birth_date: form.birth_date || null,
        national_code: form.national_code || null,
        emergency_phone: form.emergency_phone || null,
        hospital_name: form.hospital_name || null,
        current_stage: 'consultation',
        surgery_decision: 'undecided',
      });
      onCreated(res.patient);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ثبت پرونده');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-md p-4 lg-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl ios26-liquid-glass rounded-[28px] p-4 sm:p-7 max-h-[92vh] overflow-y-auto space-y-4 lg-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#f5f5f7]">پذیرش و تشکیل پرونده بیمار جدید</h2>
            <p className="text-[11px] sm:text-xs text-[#98989d] mt-0.5">
              سوابق پزشکی، مدارک و چک‌لیست بیمار به‌صورت خودکار ایجاد می‌شوند.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-full p-2 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#d1d1d6] mb-1">نام *</label>
              <input
                required
                className="ios-input"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#d1d1d6] mb-1">نام خانوادگی *</label>
              <input
                required
                className="ios-input"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#d1d1d6] mb-1">شماره تماس *</label>
              <input
                required
                dir="ltr"
                className="ios-input text-left"
                placeholder="0912..."
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#d1d1d6] mb-1">شماره تماس اضطراری</label>
              <input
                dir="ltr"
                className="ios-input text-left"
                placeholder="0912..."
                value={form.emergency_phone}
                onChange={(e) => setForm({ ...form, emergency_phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#d1d1d6] mb-1">کد ملی (۱۰ رقم)</label>
              <input
                dir="ltr"
                maxLength={10}
                className="ios-input text-left"
                value={form.national_code}
                onChange={(e) => setForm({ ...form, national_code: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#d1d1d6] mb-1">شهر</label>
              <input
                className="ios-input"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#d1d1d6] mb-1">جنسیت</label>
              <LuxurySelect
                value={form.gender}
                onChange={(val) => setForm({ ...form, gender: val as 'female' | 'male' })}
                options={[
                  { value: 'female', label: 'خانم' },
                  { value: 'male', label: 'آقا' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#d1d1d6] mb-1">تاریخ تولد</label>
              <ShamsiDateInput
                value={form.birth_date}
                onChange={(v) => setForm({ ...form, birth_date: v })}
                placeholder="۱۳۷۶/۰۲/۲۴"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#d1d1d6] mb-1">
              شرح اولیه ویزیت و خواسته بیمار
            </label>
            <textarea
              rows={2}
              className="ios-input"
              placeholder="مثال: اصلاح قوز بینی و انحراف تیغه، فرم طبیعی..."
              value={form.initial_chief_complaint}
              onChange={(e) => setForm({ ...form, initial_chief_complaint: e.target.value })}
            />
          </div>

          {error && (
            <div className="rounded-2xl bg-[#ff453a]/15 border border-[#ff453a]/35 px-4 py-2.5 text-xs font-medium text-[#ff6961]">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-white/10">
            <button type="button" onClick={onClose} className="clinic-btn-secondary">
              انصراف
            </button>
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              {saving ? 'در حال ثبت...' : 'ایجاد پرونده'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
