import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  FileArchive,
  FileText,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { clinicApi } from '../../lib/api';
import { formatPersianDate } from '../../lib/jalali';
import type {
  CustomDocumentRecord,
  LabStatus,
  Patient,
  PatientDocument,
  StudioPhotoRecord,
} from '../../types/clinic';
import { GlassCard, LuxurySelect } from '../IosUI';

function isSafeHref(url?: string | null): boolean {
  if (!url) return false;
  return /^(https?:\/\/|\/(api|storage)\/)/i.test(url.trim());
}

function isImageUrl(url?: string | null): boolean {
  if (!url) return false;
  return /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(url) || url.startsWith('data:image/');
}

function isZipUrl(url?: string | null, mime?: string): boolean {
  if (!url) return false;
  return /\.zip(\?.*)?$/i.test(url) || (mime ?? '').includes('zip');
}

function isPdfUrl(url?: string | null, mime?: string): boolean {
  if (!url) return false;
  return /\.pdf(\?.*)?$/i.test(url) || (mime ?? '').includes('pdf');
}

const LAB_STATUS_LABELS: Record<LabStatus, { label: string; cls: string }> = {
  pending: { label: 'در انتظار جواب', cls: 'bg-white/[0.08] text-[#98989d]' },
  normal: { label: 'نرمال', cls: 'bg-[#0a84ff]/15 text-[#64b5ff] border border-white/15' },
  abnormal: { label: 'بالا یا پایین داشته', cls: 'bg-amber-50 text-amber-800 border border-amber-200' },
  needs_doctor_review: { label: 'نیازمند بررسی پزشک', cls: 'bg-rose-50 text-rose-700 border border-rose-200' },
};

export function DocumentsTab({
  patient,
  onRefresh,
  onNotify,
}: {
  patient: Patient;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}) {
  const d = patient.documents;
  const [form, setForm] = useState<Partial<PatientDocument>>({
    ct_scan_done: d?.ct_scan_done ?? false,
    ct_scan_type: d?.ct_scan_type ?? '',
    ct_scan_url: d?.ct_scan_url ?? '',
    ct_scan_history: d?.ct_scan_history ?? [],
    studio_photo_done: d?.studio_photo_done ?? false,
    studio_photo_url: d?.studio_photo_url ?? '',
    studio_photos: d?.studio_photos ?? [],
    lab_done: d?.lab_done ?? false,
    lab_items: d?.lab_items ?? '',
    lab_status: d?.lab_status ?? 'pending',
    lab_url: d?.lab_url ?? '',
    lab_history: d?.lab_history ?? [],
    custom_documents: d?.custom_documents ?? [],
  });
  const [savingSection, setSavingSection] = useState<'ct' | 'studio' | 'lab' | 'custom' | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showCtModal, setShowCtModal] = useState(false);
  const [showLabModal, setShowLabModal] = useState(false);

  // Optional custom document composer state
  const [showCustomComposer, setShowCustomComposer] = useState(false);
  const [customDoc, setCustomDoc] = useState({
    title: '',
    url: '',
    file_name: '',
    mime_type: '',
    notes: '',
  });
  const [uploadingCustomFile, setUploadingCustomFile] = useState(false);

  const persistDocs = async (
    patch: Partial<PatientDocument>,
    section: 'ct' | 'studio' | 'lab' | 'custom',
    successMsg: string
  ) => {
    setSavingSection(section);
    try {
      await clinicApi.updateDocuments(patient.id, patch);
      await onRefresh();
      onNotify(successMsg);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره مدارک', 'err');
    } finally {
      setSavingSection(null);
    }
  };

  const saveCtScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const todayIso = new Date().toISOString().slice(0, 10);
    const nextHistory = [
      {
        id: `ct-${Date.now()}`,
        type: form.ct_scan_type || 'سی‌تی‌اسکن',
        url: form.ct_scan_url || '',
        verified: false,
        recorded_at: todayIso,
      },
      ...(form.ct_scan_history ?? []),
    ];
    setForm((prev) => ({ ...prev, ct_scan_history: nextHistory }));
    await persistDocs(
      {
        ct_scan_done: true,
        ct_scan_type: form.ct_scan_type || null,
        ct_scan_url: form.ct_scan_url || null,
        ct_scan_history: nextHistory,
      },
      'ct',
      'سی‌تی‌اسکن ثبت و به سوابق اضافه شد'
    );
    setShowCtModal(false);
  };

  const saveLab = async (e: React.FormEvent) => {
    e.preventDefault();
    const todayIso = new Date().toISOString().slice(0, 10);
    const nextHistory = [
      {
        id: `lab-${Date.now()}`,
        status: (form.lab_status ?? 'pending') as LabStatus,
        items: form.lab_items || 'آزمایش خون',
        url: form.lab_url || '',
        recorded_at: todayIso,
      },
      ...(form.lab_history ?? []),
    ];
    setForm((prev) => ({ ...prev, lab_history: nextHistory }));
    await persistDocs(
      {
        lab_done: true,
        lab_status: form.lab_status ?? 'pending',
        lab_items: form.lab_items || null,
        lab_url: form.lab_url || null,
        lab_history: nextHistory,
      },
      'lab',
      'آزمایش خون ثبت و به سوابق اضافه شد'
    );
    setShowLabModal(false);
  };

  const uploadFile = async (type: 'studio_photo' | 'lab' | 'custom', file?: File | null) => {
    if (!file) return;
    if (type === 'custom') setUploadingCustomFile(true);
    try {
      const res = await clinicApi.uploadDocumentFile(patient.id, type, file);
      if (type === 'studio_photo') {
        setForm((p) => ({
          ...p,
          studio_photo_url: res.url,
          studio_photo_done: true,
          studio_photos: res.documents.studio_photos ?? p.studio_photos,
        }));
      } else if (type === 'lab') {
        setForm((p) => ({ ...p, lab_url: res.url, lab_done: true }));
      } else {
        setCustomDoc((prev) => ({
          ...prev,
          title: prev.title || res.name?.replace(/\.[^.]+$/, '') || 'مدرک تکمیلی',
          url: res.url,
          file_name: res.name ?? file.name,
          mime_type: res.mime_type ?? file.type,
        }));
      }
      if (type !== 'custom') {
        await onRefresh();
      }
      onNotify('فایل با موفقیت آپلود شد');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در آپلود فایل', 'err');
    } finally {
      if (type === 'custom') setUploadingCustomFile(false);
    }
  };

  const saveCustomDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDoc.title.trim()) return;
    const todayIso = new Date().toISOString().slice(0, 10);
    const nextItem: CustomDocumentRecord = {
      id: `doc-${Date.now()}`,
      title: customDoc.title.trim(),
      url: customDoc.url.trim(),
      file_name: customDoc.file_name || undefined,
      mime_type: customDoc.mime_type || undefined,
      notes: customDoc.notes.trim() || undefined,
      recorded_at: todayIso,
    };
    const nextList = [nextItem, ...(form.custom_documents ?? [])];
    setForm((prev) => ({ ...prev, custom_documents: nextList }));
    setCustomDoc({ title: '', url: '', file_name: '', mime_type: '', notes: '' });
    setShowCustomComposer(false);
    await persistDocs(
      { custom_documents: nextList },
      'custom',
      'مدرک انتخابی بیمار ثبت شد'
    );
  };

  const galleryItems: StudioPhotoRecord[] =
    (form.studio_photos && form.studio_photos.length > 0
      ? form.studio_photos
      : form.studio_photo_url
      ? [{ id: 'primary', url: form.studio_photo_url, uploaded_at: '' }]
      : []) ?? [];

  return (
    <div className="space-y-5">
      {/* Section 1: CT Scan */}
      <GlassCard className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <h2 className="ds-card-title">۱. سی‌تی‌اسکن</h2>
          <button
            type="button"
            onClick={() => setShowCtModal(true)}
            className="clinic-btn-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ثبت</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {(form.ct_scan_history ?? []).length === 0 ? (
            <p className="py-6 text-center text-xs text-[#98989d]">هنوز سابقه‌ای ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/10 bg-white/[0.04]">
              {(form.ct_scan_history ?? []).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-bold text-[#f5f5f7]">{item.type}</span>
                    <span className="text-[#98989d]">{formatPersianDate(item.recorded_at)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isSafeHref(item.url) && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#64b5ff] hover:bg-[#0a84ff]/20"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>مشاهده</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const updated = (form.ct_scan_history ?? []).filter((x) => x.id !== item.id);
                        setForm((prev) => ({ ...prev, ct_scan_history: updated }));
                        persistDocs({ ct_scan_history: updated }, 'ct', 'سابقه حذف شد');
                      }}
                      className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </GlassCard>

      {/* Section 2: Studio Photos */}
      <GlassCard className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <h2 className="text-sm font-extrabold text-[#f5f5f7]">۲. عکس و فایل آتلیه</h2>
          <label className="clinic-btn-primary">
            <Upload className="h-3.5 w-3.5" />
            <span>آپلود</span>
            <input
              type="file"
              accept="image/*,.pdf,.zip,application/pdf,application/zip,application/x-zip-compressed"
              className="hidden"
              onChange={(e) => {
                uploadFile('studio_photo', e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {galleryItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] py-8 text-center text-xs text-[#98989d]">
            هنوز عکس یا فایل آتلیه‌ای بارگذاری نشده است — تصاویر، PDF یا فایل ZIP در این بخش نمایش داده می‌شوند.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {galleryItems.map((item) => {
              const zipFile = isZipUrl(item.url, item.mime_type);
              const pdfFile = isPdfUrl(item.url, item.mime_type);
              const imgFile = isImageUrl(item.url) && !zipFile && !pdfFile;

              return (
                <div
                  key={item.id}
                  className="group relative rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden flex flex-col justify-between"
                >
                  {imgFile ? (
                    <img
                      src={item.url}
                      alt={item.name || 'عکس آتلیه بیمار'}
                      onClick={() => setLightboxUrl(item.url)}
                      className="h-40 w-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                    />
                  ) : (
                    <div className="p-4 flex flex-col items-center justify-center text-center gap-2.5 min-h-40">
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                          zipFile
                            ? 'lux-active-pill'
                            : 'bg-[#0a84ff]/15 border border-[#0a84ff]/35 text-[#64b5ff]'
                        }`}
                      >
                        {zipFile ? <FileArchive className="h-6 w-6" /> : <FileText className="h-6 w-6" />}
                      </span>
                      <div className="min-w-0 w-full">
                        <p className="text-xs font-bold text-[#f5f5f7] truncate px-2">
                          {item.name || (zipFile ? 'بسته عکس آتلیه (ZIP)' : 'فایل آتلیه (PDF)')}
                        </p>
                        {item.uploaded_at && (
                          <p className="text-[10px] text-[#98989d] mt-0.5">
                            {formatPersianDate(item.uploaded_at)}
                          </p>
                        )}
                      </div>
                      {isSafeHref(item.url) && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          download={zipFile ? item.name || true : undefined}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#64b5ff] hover:bg-[#0a84ff]/15"
                        >
                          {zipFile ? <Download className="h-3 w-3" /> : <ExternalLink className="h-3 w-3" />}
                          <span>{zipFile ? 'دانلود ZIP' : 'مشاهده PDF'}</span>
                        </a>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const updated = (form.studio_photos ?? []).filter((p) => p.id !== item.id);
                      setForm((prev) => ({
                        ...prev,
                        studio_photos: updated,
                        studio_photo_url: updated[0]?.url ?? '',
                      }));
                      persistDocs(
                        {
                          studio_photos: updated,
                          studio_photo_url: updated[0]?.url ?? null,
                        },
                        'studio',
                        'فایل حذف شد'
                      );
                    }}
                    className="absolute top-2 left-2 rounded-full bg-white/[0.08] p-1.5 text-rose-600 shadow-xs hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                    title="حذف فایل"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* Section 3: Blood Test / Lab Results */}
      <GlassCard className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <h2 className="ds-card-title">۳. آزمایش خون</h2>
          <button
            type="button"
            onClick={() => setShowLabModal(true)}
            className="clinic-btn-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ثبت</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {(form.lab_history ?? []).length === 0 ? (
            <p className="py-6 text-center text-xs text-[#98989d]">هنوز سابقه‌ای ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/10 bg-white/[0.03]">
              {(form.lab_history ?? []).map((item) => {
                const st = LAB_STATUS_LABELS[item.status] ?? LAB_STATUS_LABELS.pending;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.cls}`}>
                        {st.label}
                      </span>
                      <span className="font-bold text-[#f5f5f7]">{item.items}</span>
                      <span className="text-[#98989d]">{formatPersianDate(item.recorded_at)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {isSafeHref(item.url) &&
                        (isImageUrl(item.url) ? (
                          <button
                            type="button"
                            onClick={() => setLightboxUrl(item.url)}
                            className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#64b5ff] hover:bg-[#0a84ff]/15 cursor-pointer"
                          >
                            <span>نمایش تصویر</span>
                          </button>
                        ) : (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#64b5ff] hover:bg-[#0a84ff]/15"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>مشاهده</span>
                          </a>
                        ))}
                      <button
                        type="button"
                        onClick={() => {
                          const updated = (form.lab_history ?? []).filter((x) => x.id !== item.id);
                          setForm((prev) => ({ ...prev, lab_history: updated }));
                          persistDocs({ lab_history: updated }, 'lab', 'سابقه حذف شد');
                        }}
                        className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </GlassCard>

      {/* Section 4: Optional Custom Documents for Specific Patient */}
      <GlassCard className="p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <h2 className="text-sm font-extrabold text-[#f5f5f7]">۴. مدارک انتخابی بیمار (اختیاری)</h2>
          <button
            type="button"
            onClick={() => setShowCustomComposer(true)}
            className="clinic-btn-primary shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>افزودن</span>
          </button>
        </div>

        {(form.custom_documents ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] py-8 text-center text-xs text-[#98989d]">
            مدرک انتخابی جداگانه‌ای برای این بیمار ثبت نشده است.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/10 bg-white/[0.03]">
            {(form.custom_documents ?? []).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#f5f5f7]">{item.title}</span>
                    <span className="text-[#98989d]">{formatPersianDate(item.recorded_at)}</span>
                  </div>
                  {item.notes && <p className="text-[11px] text-[#98989d] mt-0.5">{item.notes}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {isSafeHref(item.url) &&
                    (isImageUrl(item.url) ? (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(item.url)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#0a84ff]/15 border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#64b5ff] cursor-pointer"
                      >
                        <span>نمایش تصویر</span>
                      </button>
                    ) : (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        download={isZipUrl(item.url, item.mime_type) ? item.file_name || true : undefined}
                        className="inline-flex items-center gap-1 rounded-full bg-[#0a84ff]/15 border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#64b5ff]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>مشاهده / دانلود</span>
                      </a>
                    ))}
                  <button
                    type="button"
                    onClick={() => {
                      const updated = (form.custom_documents ?? []).filter((x) => x.id !== item.id);
                      setForm((prev) => ({ ...prev, custom_documents: updated }));
                      persistDocs({ custom_documents: updated }, 'custom', 'مدرک انتخابی حذف شد');
                    }}
                    className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {showCtModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowCtModal(false)}
        >
          <div
            className="w-full max-w-lg ios26-liquid-glass rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.04]">
              <h3 className="text-sm font-bold text-[#f5f5f7]">ثبت سی‌تی‌اسکن</h3>
              <button
                type="button"
                onClick={() => setShowCtModal(false)}
                className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={saveCtScan} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">نوع سی‌تی‌اسکن</label>
                <input
                  className="ios-input"
                  placeholder="مثال: PNS / سه‌بعدی"
                  value={form.ct_scan_type ?? ''}
                  onChange={(e) => setForm({ ...form, ct_scan_type: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">لینک تصاویر PACS</label>
                <div className="flex gap-2">
                  <input
                    dir="ltr"
                    className="ios-input text-right"
                    placeholder="https://..."
                    value={form.ct_scan_url ?? ''}
                    onChange={(e) => setForm({ ...form, ct_scan_url: e.target.value })}
                  />
                  {isSafeHref(form.ct_scan_url) && (
                    <a
                      href={form.ct_scan_url!}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center justify-center rounded-2xl lux-active-pill px-3.5"
                      title="باز کردن لینک"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-white" />
                    </a>
                  )}
                </div>
              </div>
              <div className="flex justify-between gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowCtModal(false)}
                  className="clinic-btn-secondary"
                >
                  انصراف
                </button>
                <button type="submit" disabled={savingSection === 'ct'} className="clinic-btn-primary">
                  <Save className="h-3.5 w-3.5" />
                  <span>{savingSection === 'ct' ? 'در حال ثبت...' : 'ثبت'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showLabModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowLabModal(false)}
        >
          <div
            className="w-full max-w-lg ios26-liquid-glass rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.04]">
              <h3 className="text-sm font-bold text-[#f5f5f7]">ثبت آزمایش خون</h3>
              <button
                type="button"
                onClick={() => setShowLabModal(false)}
                className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={saveLab} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">نتیجه آزمایش</label>
                  <LuxurySelect
                    value={form.lab_status ?? 'pending'}
                    onChange={(val) => setForm({ ...form, lab_status: val as LabStatus })}
                    options={[
                      { value: 'pending', label: 'در انتظار جواب' },
                      { value: 'normal', label: 'نرمال' },
                      { value: 'abnormal', label: 'بالا یا پایین داشته' },
                      { value: 'needs_doctor_review', label: 'نیازمند بررسی پزشک' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#98989d] mb-1.5">موارد آزمایش</label>
                  <input
                    className="ios-input"
                    placeholder="مثال: CBC, PT, PTT, TSH..."
                    value={form.lab_items ?? ''}
                    onChange={(e) => setForm({ ...form, lab_items: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">لینک جواب آزمایش</label>
                <div className="flex gap-2">
                  <input
                    dir="ltr"
                    className="ios-input text-right"
                    placeholder="https://..."
                    value={form.lab_url ?? ''}
                    onChange={(e) => setForm({ ...form, lab_url: e.target.value })}
                  />
                  {isSafeHref(form.lab_url) && (
                    <a
                      href={form.lab_url!}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center justify-center rounded-2xl lux-active-pill px-3.5"
                      title="مشاهده جواب"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-white" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">فایل جواب آزمایش</label>
                <label className="clinic-btn-secondary w-full">
                  <Upload className="h-3.5 w-3.5 text-[#0a84ff]" />
                  <span>آپلود جواب آزمایش</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      uploadFile('lab', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <div className="flex justify-between gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowLabModal(false)}
                  className="clinic-btn-secondary"
                >
                  انصراف
                </button>
                <button type="submit" disabled={savingSection === 'lab'} className="clinic-btn-primary">
                  <Save className="h-3.5 w-3.5" />
                  <span>{savingSection === 'lab' ? 'در حال ثبت...' : 'ثبت'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCustomComposer && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowCustomComposer(false)}
        >
          <div
            className="w-full max-w-lg ios26-liquid-glass rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.04]">
              <h3 className="text-sm font-bold text-[#f5f5f7]">افزودن مدرک انتخابی</h3>
              <button
                type="button"
                onClick={() => setShowCustomComposer(false)}
                className="rounded-full p-1 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={saveCustomDocument} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">عنوان مدرک *</label>
                <input
                  required
                  className="ios-input"
                  placeholder="مثال: مشاوره قلب / نوار قلب / رضایت‌نامه ویژه..."
                  value={customDoc.title}
                  onChange={(e) => setCustomDoc({ ...customDoc, title: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">لینک مدرک (یا آپلود فایل پایین)</label>
                <input
                  dir="ltr"
                  className="ios-input text-right"
                  placeholder="https://... یا آپلود فایل"
                  value={customDoc.url}
                  onChange={(e) => setCustomDoc({ ...customDoc, url: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#98989d] mb-1.5">توضیحات تکمیلی (اختیاری)</label>
                <input
                  className="ios-input"
                  placeholder="یادداشت مرتبط با این مدرک..."
                  value={customDoc.notes}
                  onChange={(e) => setCustomDoc({ ...customDoc, notes: e.target.value })}
                />
              </div>
              <div>
                <label className="clinic-btn-secondary w-full">
                  <Upload className="h-3.5 w-3.5 text-[#0a84ff]" />
                  <span>
                    {uploadingCustomFile
                      ? 'در حال آپلود...'
                      : customDoc.file_name
                      ? `فایل پیوست‌شده: ${customDoc.file_name}`
                      : 'آپلود'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf,.zip,application/pdf,application/zip,application/x-zip-compressed"
                    className="hidden"
                    onChange={(e) => {
                      uploadFile('custom', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <div className="flex justify-between gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowCustomComposer(false)}
                  className="clinic-btn-secondary"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={savingSection === 'custom' || !customDoc.title.trim()}
                  className="clinic-btn-primary"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{savingSection === 'custom' ? 'در حال ثبت...' : 'ثبت'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <img
            src={lightboxUrl}
            alt="پیش‌نمایش بزرگ"
            className="max-h-[90vh] max-w-[90vw] rounded-3xl shadow-2xl object-contain bg-white"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
