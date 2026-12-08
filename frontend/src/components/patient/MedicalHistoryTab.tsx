import React, { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { clinicApi } from '../../lib/api';
import { useSyncedDynamicItems } from '../../lib/useSyncedDynamicItems';
import type {
  ClinicTemplate,
  DynamicToggleItem,
  Patient,
  PatientMedicalHistory,
  User,
} from '../../types/clinic';
import { GlassCard, YesNoToggle } from '../IosUI';

function buildInitialHistoryItems(
  activeTemplates: ClinicTemplate[],
  history?: PatientMedicalHistory | null
): DynamicToggleItem[] {
  const savedItems = history?.items ?? [];

  const legacyBooleanMap: Record<string, boolean> = {
    has_thyroid: Boolean(history?.has_thyroid ?? false),
    has_other_disease: Boolean(history?.has_other_disease ?? false),
    takes_medication: Boolean(history?.takes_medication ?? false),
    has_allergy: Boolean(history?.has_allergy ?? false),
    takes_hormonal_ocp: Boolean(history?.takes_hormonal_ocp ?? false),
    takes_blood_thinners: Boolean(history?.takes_blood_thinners ?? false),
  };

  const legacyNotesMap: Record<string, string> = {
    has_other_disease: history?.other_disease_details ?? '',
    takes_medication: history?.medication_details ?? '',
    has_allergy: history?.allergy_details ?? '',
    takes_hormonal_ocp: history?.hormonal_ocp_last_use ?? '',
  };

  const merged: DynamicToggleItem[] = activeTemplates.map((tpl) => {
    const existing = savedItems.find(
      (s) =>
        (s.template_id && s.template_id === tpl.id) ||
        (tpl.code && s.code === tpl.code) ||
        s.title === tpl.title
    );

    const legacyVal = tpl.code ? (legacyBooleanMap[tpl.code] ?? false) : false;
    const legacyNote = tpl.code ? (legacyNotesMap[tpl.code] ?? '') : '';

    return {
      id: existing?.id ?? `tpl-${tpl.id}`,
      template_id: tpl.id,
      code: tpl.code,
      title: tpl.title,
      hint: tpl.hint,
      answer: existing ? Boolean(existing.answer) : legacyVal,
      notes: existing ? (existing.notes ?? '') : legacyNote,
      is_custom: false,
    };
  });

  for (const s of savedItems) {
    if (s.is_custom) {
      merged.push({
        id: s.id,
        title: s.title,
        hint: s.hint ?? null,
        answer: Boolean(s.answer),
        notes: s.notes ?? '',
        is_custom: true,
      });
    }
  }

  return merged;
}

export function MedicalHistoryTab({
  patient,
  currentUser,
  templates,
  onRefresh,
  onNotify,
}: {
  patient: Patient;
  currentUser: User;
  templates: ClinicTemplate[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}) {
  const h = patient.medical_history;
  const buildItems = useCallback(
    (activeTemplates: ClinicTemplate[]) => buildInitialHistoryItems(activeTemplates, h),
    [h]
  );

  const { items, updateItem, addCustomItem, removeCustomItem, resetLocalDraft } =
    useSyncedDynamicItems(templates, 'medical_history', buildItems);

  const [specialFields, setSpecialFields] = useState({
    thyroid_type: h?.thyroid_type ?? '',
    thyroid_medication: h?.thyroid_medication ?? '',
    thyroid_last_lab: h?.thyroid_last_lab ?? '',
    blood_thinner_name: h?.blood_thinner_name ?? '',
    blood_thinner_last_use: h?.blood_thinner_last_use ?? '',
    patient_notes: h?.patient_notes ?? '',
    educator_name: h?.educator_name ?? currentUser.name,
  });

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customHint, setCustomHint] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddCustom = () => {
    if (!addCustomItem(customTitle, customHint)) return;
    setCustomTitle('');
    setCustomHint('');
    setShowCustomForm(false);
    onNotify('مورد جدید با پیش‌فرض «خیر» به این پرونده اضافه شد');
  };

  const saveHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const byCode = new Map(items.filter((i) => i.code).map((i) => [i.code!, i]));
      await clinicApi.updateMedicalHistory(patient.id, {
        has_thyroid: Boolean(byCode.get('has_thyroid')?.answer),
        thyroid_type: specialFields.thyroid_type || null,
        thyroid_medication: specialFields.thyroid_medication || null,
        thyroid_last_lab: specialFields.thyroid_last_lab || null,
        has_other_disease: Boolean(byCode.get('has_other_disease')?.answer),
        other_disease_details: byCode.get('has_other_disease')?.notes || null,
        takes_medication: Boolean(byCode.get('takes_medication')?.answer),
        medication_details: byCode.get('takes_medication')?.notes || null,
        has_allergy: Boolean(byCode.get('has_allergy')?.answer),
        allergy_details: byCode.get('has_allergy')?.notes || null,
        takes_hormonal_ocp: Boolean(byCode.get('takes_hormonal_ocp')?.answer),
        hormonal_ocp_last_use: byCode.get('takes_hormonal_ocp')?.notes || null,
        takes_blood_thinners: Boolean(byCode.get('takes_blood_thinners')?.answer),
        blood_thinner_name: specialFields.blood_thinner_name || null,
        blood_thinner_last_use: specialFields.blood_thinner_last_use || null,
        items,
        patient_notes: specialFields.patient_notes || null,
        educator_name: specialFields.educator_name || currentUser.name,
      });
      await onRefresh();
      resetLocalDraft();
      onNotify('سوابق پزشکی ذخیره شد');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره سوابق', 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassCard className="overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-white/10 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-extrabold text-[#f5f5f7] truncate">
            سوابق پزشکی و داروها
          </h2>

          <button
            type="button"
            onClick={() => setShowCustomForm(true)}
            className="clinic-btn-primary shrink-0 !min-h-[38px] !px-3.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>افزودن</span>
          </button>
        </div>
        <p className="text-[11px] sm:text-xs text-[#98989d]">
          تذکر مهم: قطع یا تغییر هر دارو، به‌ویژه آسپرین و پلاویکس، فقط با تأیید جراح و پزشک تجویزکننده انجام شود.
        </p>
      </div>

      {showCustomForm &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowCustomForm(false)}
          >
            <div
              className="w-full max-w-lg ios26-liquid-glass rounded-3xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.04]">
                <h3 className="text-sm font-bold text-[#f5f5f7]">افزودن سابقه پزشکی اختصاصی</h3>
                <button
                  type="button"
                  onClick={() => setShowCustomForm(false)}
                  className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">عنوان سابقه پزشکی *</label>
                  <input
                    className="ios-input"
                    placeholder="مثال: سابقه فشارخون یا بیهوشی قبلی..."
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">توضیح راهنما در صورت بله (اختیاری)</label>
                  <input
                    className="ios-input"
                    placeholder="یادداشت راهنما..."
                    value={customHint}
                    onChange={(e) => setCustomHint(e.target.value)}
                  />
                </div>
                <div className="flex justify-between gap-2 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setShowCustomForm(false)}
                    className="clinic-btn-secondary"
                  >
                    انصراف
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCustom}
                    disabled={!customTitle.trim()}
                    className="clinic-btn-primary"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>افزودن</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      <form onSubmit={saveHistory}>
        <div className="divide-y divide-white/[0.08]">
          {items.map((item) => (
            <div key={item.id} className="px-4 sm:px-6 py-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex flex-1 items-center gap-2 min-w-0">
                  <span className="text-xs font-bold text-[#f5f5f7] leading-snug">{item.title}</span>
                  {item.is_custom && (
                    <span className="rounded-full bg-[#0a84ff]/15 border border-[#0a84ff]/25 px-2 py-0.5 text-[10px] font-semibold text-[#64b5ff] shrink-0">
                      اختصاصی پرونده
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <YesNoToggle
                    positiveTone="alert"
                    value={item.answer}
                    onChange={(v) => updateItem(item.id, { answer: v })}
                  />
                  {item.is_custom && (
                    <button
                      type="button"
                      onClick={() => removeCustomItem(item.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="حذف مورد اختصاصی"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {item.answer && (
                item.code === 'has_thyroid' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      className="ios-input text-xs"
                      placeholder="نوع بیماری"
                      value={specialFields.thyroid_type}
                      onChange={(e) =>
                        setSpecialFields((s) => ({ ...s, thyroid_type: e.target.value }))
                      }
                    />
                    <input
                      className="ios-input text-xs"
                      placeholder="دارو و دوز"
                      value={specialFields.thyroid_medication}
                      onChange={(e) =>
                        setSpecialFields((s) => ({ ...s, thyroid_medication: e.target.value }))
                      }
                    />
                    <input
                      className="ios-input text-xs"
                      placeholder="آخرین آزمایش"
                      value={specialFields.thyroid_last_lab}
                      onChange={(e) =>
                        setSpecialFields((s) => ({ ...s, thyroid_last_lab: e.target.value }))
                      }
                    />
                  </div>
                ) : item.code === 'takes_blood_thinners' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      className="ios-input text-xs"
                      placeholder="نام دارو"
                      value={specialFields.blood_thinner_name}
                      onChange={(e) =>
                        setSpecialFields((s) => ({ ...s, blood_thinner_name: e.target.value }))
                      }
                    />
                    <input
                      className="ios-input text-xs"
                      placeholder="آخرین زمان مصرف"
                      value={specialFields.blood_thinner_last_use}
                      onChange={(e) =>
                        setSpecialFields((s) => ({ ...s, blood_thinner_last_use: e.target.value }))
                      }
                    />
                  </div>
                ) : (
                  <input
                    className="ios-input text-xs"
                    placeholder={item.hint || 'توضیحات تکمیلی...'}
                    value={item.notes}
                    onChange={(e) => updateItem(item.id, { notes: e.target.value })}
                  />
                )
              )}
            </div>
          ))}
        </div>

        <div className="p-6 border-t border-white/10 space-y-4">
          <input
            className="ios-input text-xs"
            placeholder="توضیحات تکمیلی بیمار..."
            value={specialFields.patient_notes}
            onChange={(e) =>
              setSpecialFields((s) => ({ ...s, patient_notes: e.target.value }))
            }
          />

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'در حال ذخیره...' : 'ذخیره سوابق پزشکی'}</span>
            </button>
          </div>
        </div>
      </form>
    </GlassCard>
  );
}
