import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { History, Plus, Trash2, X } from 'lucide-react';
import { clinicApi } from '../../lib/api';
import { formatPersianDate, toPersianDigits } from '../../lib/jalali';
import { useSyncedDynamicItems } from '../../lib/useSyncedDynamicItems';
import type {
  ClinicTemplate,
  DynamicToggleItem,
  Patient,
  PreOpCallChecklist,
  ReadinessStatus,
  User,
} from '../../types/clinic';
import { GlassCard, YesNoToggle } from '../IosUI';

function buildInitialChecklistItems(
  activeTemplates: ClinicTemplate[],
  latest?: PreOpCallChecklist | null
): DynamicToggleItem[] {
  const savedItems = latest?.items ?? [];

  const legacyBooleanMap: Record<string, boolean> = {
    q1_ct_done: Boolean(latest?.q1_ct_done ?? false),
    q2_ct_link_sent: Boolean(latest?.q2_ct_link_sent ?? false),
    q3_lab_done: Boolean(latest?.q3_lab_done ?? false),
    q4_lab_normal: Boolean(latest?.q4_lab_normal ?? false),
    q5_studio_done: Boolean(latest?.q5_studio_done ?? false),
    q6_studio_file_received: Boolean(latest?.q6_studio_file_received ?? false),
    q7_history_rechecked: Boolean(latest?.q7_history_rechecked ?? false),
    q8_hospital_file_created: Boolean(latest?.q8_hospital_file_created ?? false),
    q9_anesthesia_visited: Boolean(latest?.q9_anesthesia_visited ?? false),
    q10_other_specialist_done: Boolean(latest?.q10_other_specialist_done ?? false),
  };

  const legacyNotesMap: Record<string, string> = {
    q1_ct_done: latest?.q1_ct_notes ?? '',
    q2_ct_link_sent: latest?.q2_ct_link_notes ?? '',
    q3_lab_done: latest?.q3_lab_notes ?? '',
    q4_lab_normal: latest?.q4_lab_notes ?? '',
    q5_studio_done: latest?.q5_studio_notes ?? '',
    q6_studio_file_received: latest?.q6_studio_file_notes ?? '',
    q7_history_rechecked: latest?.q7_history_notes ?? '',
    q8_hospital_file_created: latest?.q8_hospital_notes ?? '',
    q9_anesthesia_visited: latest?.q9_anesthesia_notes ?? '',
    q10_other_specialist_done: latest?.q10_other_specialist_notes ?? '',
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

export function PreOpCallTab({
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
  const latest = patient.pre_op_call_checklists?.[0];

  const buildItems = useCallback(
    (activeTemplates: ClinicTemplate[]) => buildInitialChecklistItems(activeTemplates, latest),
    [latest]
  );

  const { items, updateItem, addCustomItem, removeCustomItem, resetLocalDraft } =
    useSyncedDynamicItems(templates, 'checklist', buildItems);

  const [showCustomModal, setShowCustomModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customHint, setCustomHint] = useState('');
  const [saving, setSaving] = useState(false);
  const debounceTimer = useRef<number | null>(null);
  const editVersionRef = useRef(0);
  const inFlightCountRef = useRef(0);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
    };
  }, []);

  const yesCount = items.filter((i) => i.answer).length;
  const pct = items.length > 0 ? Math.round((yesCount / items.length) * 100) : 0;
  const isAllComplete = items.length > 0 && items.every((i) => i.answer === true);

  const persistChecklist = useCallback(
    async (nextItems: DynamicToggleItem[], changeDetail: string, version: number) => {
      inFlightCountRef.current += 1;
      setSaving(true);
      try {
        const byCode = new Map(nextItems.filter((i) => i.code).map((i) => [i.code!, i]));
        const q4Item = byCode.get('q4_lab_normal');
        const q10Item = byCode.get('q10_other_specialist_done');
        const todayIso = new Date().toISOString().slice(0, 10);
        const computedStatus: ReadinessStatus =
          nextItems.length > 0 && nextItems.every((i) => i.answer === true)
            ? 'complete_ready'
            : 'incomplete_pending';

        await clinicApi.savePreOpCallChecklist(patient.id, {
          call_date: todayIso,
          caller_name: currentUser.name,
          q1_ct_done: Boolean(byCode.get('q1_ct_done')?.answer),
          q1_ct_notes: byCode.get('q1_ct_done')?.notes || null,
          q2_ct_link_sent: Boolean(byCode.get('q2_ct_link_sent')?.answer),
          q2_ct_link_notes: byCode.get('q2_ct_link_sent')?.notes || null,
          q3_lab_done: Boolean(byCode.get('q3_lab_done')?.answer),
          q3_lab_notes: byCode.get('q3_lab_done')?.notes || null,
          q4_lab_normal: Boolean(q4Item?.answer),
          q4_lab_result_status: q4Item?.answer ? 'normal' : 'needs_doctor_review',
          q4_lab_notes: q4Item?.notes || null,
          q5_studio_done: Boolean(byCode.get('q5_studio_done')?.answer),
          q5_studio_notes: byCode.get('q5_studio_done')?.notes || null,
          q6_studio_file_received: Boolean(byCode.get('q6_studio_file_received')?.answer),
          q6_studio_file_notes: byCode.get('q6_studio_file_received')?.notes || null,
          q7_history_rechecked: Boolean(byCode.get('q7_history_rechecked')?.answer),
          q7_history_notes: byCode.get('q7_history_rechecked')?.notes || null,
          q8_hospital_file_created: Boolean(byCode.get('q8_hospital_file_created')?.answer),
          q8_hospital_notes: byCode.get('q8_hospital_file_created')?.notes || null,
          q9_anesthesia_visited: Boolean(byCode.get('q9_anesthesia_visited')?.answer),
          q9_anesthesia_notes: byCode.get('q9_anesthesia_visited')?.notes || null,
          q10_other_specialist_needed: Boolean(q10Item?.answer),
          q10_other_specialist_done: Boolean(q10Item?.answer),
          q10_other_specialist_notes: q10Item?.notes || null,
          items: nextItems,
          follow_up_notes: changeDetail,
          next_call_date: null,
          final_status: computedStatus,
        });
        await onRefresh();
        // Reset local draft only AFTER server refresh settles and only if no newer edits occurred
        if (editVersionRef.current === version) {
          resetLocalDraft();
        }
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'خطا در ذخیره خودکار چک‌لیست', 'err');
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
        if (inFlightCountRef.current === 0) {
          setSaving(false);
        }
      }
    },
    [currentUser.name, onNotify, onRefresh, patient.id, resetLocalDraft]
  );

  const scheduleAutoSave = (nextItems: DynamicToggleItem[], changeDetail: string, version: number) => {
    if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
    debounceTimer.current = window.setTimeout(() => {
      void persistChecklist(nextItems, changeDetail, version);
    }, 700);
  };

  const handleToggleAnswer = (item: DynamicToggleItem, answer: boolean) => {
    if (item.answer === answer) return;
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
    const version = ++editVersionRef.current;
    const nextItems = items.map((x) => (x.id === item.id ? { ...x, answer } : x));
    updateItem(item.id, { answer });
    const detail = `گزینه «${item.title}» به «${answer ? 'بله' : 'خیر'}» تغییر یافت`;
    void persistChecklist(nextItems, detail, version);
  };

  const handleNoteChange = (item: DynamicToggleItem, notes: string) => {
    const version = ++editVersionRef.current;
    const nextItems = items.map((x) => (x.id === item.id ? { ...x, notes } : x));
    updateItem(item.id, { notes });
    const detail = `توضیحات «${item.title}» ویرایش شد: ${notes || 'حذف شد'}`;
    scheduleAutoSave(nextItems, detail, version);
  };

  const handleAddCustom = () => {
    const trimmedTitle = customTitle.trim();
    if (!addCustomItem(trimmedTitle, customHint)) return;
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
    const version = ++editVersionRef.current;
    const nextCustom: DynamicToggleItem = {
      id: `custom-${Date.now()}`,
      title: trimmedTitle,
      hint: customHint.trim() || null,
      answer: false,
      notes: '',
      is_custom: true,
    };
    const nextItems = [...items, nextCustom];
    setCustomTitle('');
    setCustomHint('');
    setShowCustomModal(false);
    void persistChecklist(nextItems, `مورد اختصاصی «${trimmedTitle}» به چک‌لیست اضافه شد`, version);
    onNotify('مورد جدید به چک‌لیست بیمار اضافه و ذخیره شد');
  };

  const handleRemoveCustom = (item: DynamicToggleItem) => {
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
    const version = ++editVersionRef.current;
    const nextItems = items.filter((x) => x.id !== item.id);
    removeCustomItem(item.id);
    void persistChecklist(nextItems, `مورد اختصاصی «${item.title}» حذف شد`, version);
  };

  const historyList = patient.pre_op_call_checklists ?? [];

  return (
    <div className="space-y-5">
      {/* Checklist Readiness Header */}
      <GlassCard variant="gold" className="p-5 sm:p-6 space-y-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="ds-card-title truncate">چک‌لیست و پیگیری‌های بیمار</h2>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                  isAllComplete
                    ? 'bg-[#0a84ff]/15 border-[#0a84ff]/35 text-[#64b5ff]'
                    : 'bg-white/[0.08] border-white/15 text-[#98989d]'
                }`}
              >
                {isAllComplete ? 'تکمیل' : 'ناقص'}
              </span>
              {saving && (
                <span className="shrink-0 text-[11px] font-semibold text-[#64b5ff]">ذخیره...</span>
              )}
            </div>

            <span className="shrink-0 rounded-full bg-white/[0.08] border border-white/15 px-3 py-1 text-[11px] font-extrabold text-[#64b5ff] tabular-nums">
              {toPersianDigits(yesCount)} از {toPersianDigits(items.length)} ({toPersianDigits(pct)}٪)
            </span>
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] sm:text-xs text-[#98989d]">
              با تکمیل همه موارد وضعیت به‌صورت خودکار کامل و ذخیره می‌شود.
            </p>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(true)}
                className="clinic-btn-primary !h-8 !min-h-[32px] !px-3 text-[11px]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>افزودن</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHistoryModal(true)}
                className="clinic-btn-secondary !h-8 !min-h-[32px] !px-3 text-[11px]"
              >
                <History className="h-3.5 w-3.5 text-[#0a84ff]" />
                <span>سابقه تغییرات</span>
              </button>
            </div>
          </div>
        </div>

        <div dir="ltr" className="lux-gold-track">
          <div
            className="lux-gold-fill"
            style={{ width: `${items.length > 0 ? Math.max(yesCount > 0 ? 6 : 0, pct) : 0}%` }}
          >
            <span className="lux-gold-knob" />
          </div>
        </div>
      </GlassCard>

      {/* Checklist Rows */}
      <GlassCard className="overflow-hidden">
        <div className="divide-y divide-white/[0.08]">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="px-4 sm:px-6 py-3.5 space-y-2.5 hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex flex-1 items-start gap-2 min-w-0">
                  <span className="text-[11px] font-bold text-[#64b5ff] shrink-0 pt-0.5">
                    {toPersianDigits(idx + 1)}.
                  </span>
                  <span className="text-xs font-semibold text-[#f5f5f7] leading-snug">{item.title}</span>
                  {item.is_custom && (
                    <span className="rounded-full bg-[#0a84ff]/15 border border-[#0a84ff]/35 px-2 py-0.5 text-[10px] font-semibold text-[#64b5ff] shrink-0">
                      اختصاصی
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <YesNoToggle
                    value={item.answer}
                    onChange={(v) => handleToggleAnswer(item, v)}
                  />
                  {item.is_custom && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCustom(item)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/12 text-rose-500 hover:bg-rose-500/22 cursor-pointer"
                      title="حذف مورد اختصاصی"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {item.answer && (
                <div>
                  <input
                    className="ios-input text-xs !min-h-[38px] !py-1.5"
                    placeholder={item.hint || 'یادداشت / توضیحات (ذخیره خودکار)...'}
                    value={item.notes}
                    onChange={(e) => handleNoteChange(item, e.target.value)}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Add Custom Checklist Item Popup Modal */}
      {showCustomModal &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowCustomModal(false)}
          >
            <div
              className="w-full max-w-lg ios26-liquid-glass rounded-3xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.04]">
                <h3 className="text-sm font-bold text-[#f5f5f7]">افزودن مورد اختصاصی</h3>
                <button
                  type="button"
                  onClick={() => setShowCustomModal(false)}
                  className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">عنوان مورد چک‌لیست *</label>
                  <input
                    className="ios-input"
                    placeholder="مثال: دریافت تاییدیه متخصص ریه..."
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">توضیح / نکته پیگیری (اختیاری)</label>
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
                    onClick={() => setShowCustomModal(false)}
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

      {/* Checklist Detailed Change History Popup Modal */}
      {showHistoryModal &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowHistoryModal(false)}
          >
            <div
              className="w-full max-w-xl ios26-liquid-glass rounded-3xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.04]">
                <div className="flex items-center gap-2 text-sm font-bold text-[#f5f5f7]">
                  <History className="h-4 w-4 text-[#0a84ff]" />
                  <span>سابقه تغییرات چک‌لیست</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(false)}
                  className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-5 max-h-[70vh] overflow-y-auto">
                {historyList.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#98989d]">
                    هنوز تغییری در چک‌لیست ثبت نشده است.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.08]">
                    {historyList.map((item) => (
                      <div key={item.id} className="py-3 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#f5f5f7]">{item.caller_name}</span>
                          <span className="text-[#98989d] tabular-nums">{formatPersianDate(item.call_date)}</span>
                        </div>
                        <p className="text-[#d1d1d6]">
                          {item.follow_up_notes || 'به‌روزرسانی چک‌لیست پیش از عمل'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
