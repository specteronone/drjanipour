import React, { useState } from 'react';
import { clinicApi } from '../../lib/api';
import type { Patient } from '../../types/clinic';
import { LuxurySelect, ShamsiDateInput } from '../IosUI';

export function DemographicsTab({
  patient,
  onCancel,
  onRefresh,
  onNotify,
}: {
  patient: Patient;
  onCancel?: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}) {
  const [form, setForm] = useState({
    first_name: patient.first_name,
    last_name: patient.last_name,
    birth_date: patient.birth_date ?? '',
    national_code: patient.national_code ?? '',
    city: patient.city ?? '',
    phone: patient.phone,
    emergency_phone: patient.emergency_phone ?? '',
    gender: patient.gender,
  });
  const [saving, setSaving] = useState(false);

  const saveDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await clinicApi.updatePatient(patient.id, {
        ...form,
        birth_date: form.birth_date || null,
        national_code: form.national_code || null,
        emergency_phone: form.emergency_phone || null,
      });
      await onRefresh();
      onNotify('مشخصات فردی ذخیره شد');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره مشخصات', 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={saveDemo} className="space-y-3">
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

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
        {onCancel ? (
          <button type="button" onClick={onCancel} className="clinic-btn-secondary">
            انصراف
          </button>
        ) : (
          <span />
        )}
        <button type="submit" disabled={saving} className="clinic-btn-primary">
          {saving ? 'در حال ذخیره...' : 'ذخیره مشخصات'}
        </button>
      </div>
    </form>
  );
}
