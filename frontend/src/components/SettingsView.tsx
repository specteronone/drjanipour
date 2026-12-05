import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ClipboardCheck,
  HeartPulse,
  KeyRound,
  LogOut,
  Moon,
  Palette,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import { toPersianDigits } from '../lib/jalali';
import type {
  AccentPalette,
  ClinicTemplate,
  ClinicTemplateType,
  User,
} from '../types/clinic';
import {
  BackArrowButton,
  DeleteConfirmModal,
  GlassCard,
  IosSwitch,
  TableRowActions,
} from './IosUI';
import { UsersRolesWorkspace } from './UsersRolesWorkspace';

type SettingsSectionKey = 'checklist' | 'medical_history' | 'account' | 'users';

interface SettingsSectionItem {
  key: SettingsSectionKey;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  squircleBg: string;
  templateType?: ClinicTemplateType;
  doctorOnly?: boolean;
}

interface SettingsGroup {
  id: string;
  title: string;
  items: SettingsSectionItem[];
}

const ACCENT_OPTIONS: {
  key: AccentPalette;
  label: string;
  swatch: string;
}[] = [
  { key: 'blue', label: 'آبی اپل', swatch: '#0a84ff' },
  { key: 'gold', label: 'طلایی', swatch: '#c89128' },
  { key: 'neutral', label: 'خنثی', swatch: '#636366' },
  { key: 'indigo', label: 'نیلی', swatch: '#5e5ce6' },
  { key: 'teal', label: 'فیروزه‌ای', swatch: '#0099b8' },
  { key: 'rose', label: 'مرجانی', swatch: '#ff375f' },
];

const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    id: 'app',
    title: 'تنظیمات اپ و حساب کاربری',
    items: [
      {
        key: 'account',
        label: 'حساب کاربری و امنیت',
        subtitle: 'اطلاعات ورود و تغییر رمز عبور',
        icon: UserIcon,
        squircleBg: 'ds-accent-squircle',
      },
      {
        key: 'users',
        label: 'مدیریت کاربران و سطوح دسترسی',
        subtitle: 'تعریف کاربر جدید و تعیین نقش پزشک یا پرسنل',
        icon: Users,
        squircleBg: 'ds-accent-squircle',
        doctorOnly: true,
      },
    ],
  },
  {
    id: 'clinical',
    title: 'تنظیمات بالینی و فرم‌ها',
    items: [
      {
        key: 'checklist',
        label: 'چک‌لیست پیش‌فرض',
        subtitle: 'موارد کنترل پیش از عمل',
        icon: ClipboardCheck,
        squircleBg: 'ds-accent-squircle',
        templateType: 'checklist',
      },
      {
        key: 'medical_history',
        label: 'سوابق پزشکی پیش‌فرض',
        subtitle: 'سوالات فرم پذیرش بیمار',
        icon: HeartPulse,
        squircleBg: 'ds-accent-squircle',
        templateType: 'medical_history',
      },
    ],
  },
];

const ALL_SECTIONS = SETTINGS_GROUPS.flatMap((g) => g.items);

function TemplateWorkspace({
  type,
  inputPlaceholder,
  hintPlaceholder,
  templates,
  onChanged,
}: {
  type: ClinicTemplateType;
  inputPlaceholder: string;
  hintPlaceholder: string;
  templates: ClinicTemplate[];
  onChanged: () => Promise<void>;
}) {
  const items = templates.filter((t) => t.type === type);
  const [newTitle, setNewTitle] = useState('');
  const [newHint, setNewHint] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editHint, setEditHint] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClinicTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const notify = (text: string, typeKind: 'ok' | 'err' = 'ok') => {
    setStatusMsg({ type: typeKind, text });
    setTimeout(() => setStatusMsg(null), 2600);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAdding(true);
    try {
      await clinicApi.createTemplate({
        type,
        title: newTitle.trim(),
        hint: newHint.trim() || null,
        is_active: true,
      });
      setNewTitle('');
      setNewHint('');
      await onChanged();
      notify('مورد جدید به لیست پیش‌فرض اضافه شد');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در افزودن مورد', 'err');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (item: ClinicTemplate) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditHint(item.hint ?? '');
  };

  const saveEdit = async (id: number) => {
    if (!editTitle.trim()) return;
    setBusyId(id);
    try {
      await clinicApi.updateTemplate(id, {
        title: editTitle.trim(),
        hint: editHint.trim() || null,
      });
      setEditingId(null);
      await onChanged();
      notify('تغییرات ذخیره شد');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در ویرایش مورد', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (item: ClinicTemplate) => {
    setBusyId(item.id);
    try {
      await clinicApi.updateTemplate(item.id, { is_active: !item.is_active });
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await clinicApi.deleteTemplate(deleteTarget.id);
      setDeleteTarget(null);
      await onChanged();
      notify('مورد از لیست پیش‌فرض حذف شد');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در حذف مورد', 'err');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-[11px] font-bold text-[#98989d] px-1">افزودن مورد جدید</p>
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            required
            className="ios-input sm:col-span-5 text-xs"
            placeholder={inputPlaceholder}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <input
            className="ios-input sm:col-span-5 text-xs"
            placeholder={hintPlaceholder}
            value={newHint}
            onChange={(e) => setNewHint(e.target.value)}
          />
          <button
            type="submit"
            disabled={adding || !newTitle.trim()}
            className="clinic-btn-primary sm:col-span-2 !min-h-[42px]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{adding ? 'ثبت...' : 'افزودن'}</span>
          </button>
        </form>
      </div>

      {statusMsg && (
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-xs font-semibold ${
            statusMsg.type === 'ok'
              ? 'bg-[#0a84ff]/15 text-[#64b5ff] border border-[#0a84ff]/35'
              : 'bg-[#ff453a]/15 text-[#ff6961] border border-[#ff453a]/35'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <p className="text-[11px] font-bold text-[#98989d]">موارد تعریف‌شده</p>
          <span className="text-[11px] font-bold text-[#98989d] tabular-nums">
            {toPersianDigits(items.length)} مورد
          </span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] py-10 text-center text-xs text-[#98989d]">
            موردی تعریف نشده است.
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] divide-y divide-white/[0.08] overflow-hidden">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
              >
                {editingId === item.id ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                    <input
                      className="ios-input sm:col-span-5 !min-h-[36px] !py-1.5 text-xs"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                    />
                    <input
                      className="ios-input sm:col-span-5 !min-h-[36px] !py-1.5 text-xs"
                      placeholder="توضیحات راهنما..."
                      value={editHint}
                      onChange={(e) => setEditHint(e.target.value)}
                    />
                    <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => saveEdit(item.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full lux-active-pill cursor-pointer"
                        title="ذخیره"
                        aria-label="ذخیره"
                      >
                        <Check className="h-3.5 w-3.5 text-white" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-[#98989d] hover:text-[#f5f5f7] cursor-pointer"
                        title="انصراف"
                        aria-label="انصراف"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/[0.08] text-[11px] font-bold text-[#64b5ff] tabular-nums">
                        {toPersianDigits(idx + 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#f5f5f7] truncate">{item.title}</p>
                        {item.hint && (
                          <p className="text-[11px] text-[#98989d] mt-0.5 truncate">{item.hint}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 shrink-0">
                      <div className={busyId === item.id ? 'opacity-50 pointer-events-none' : ''}>
                        <IosSwitch
                          checked={item.is_active}
                          onChange={() => toggleActive(item)}
                          label={item.is_active ? 'فعال' : 'غیرفعال'}
                        />
                      </div>
                      <TableRowActions
                        editLabel="ویرایش مورد"
                        deleteLabel="حذف مورد"
                        onEdit={() => startEdit(item)}
                        onDelete={() => setDeleteTarget(item)}
                      />
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {deleteTarget && (
        <DeleteConfirmModal
          title="حذف مورد از لیست پیش‌فرض"
          description={`آیا از حذف «${deleteTarget.title}» مطمئن هستید؟ این تغییر روی پرونده‌های جدید اعمال می‌شود.`}
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}

export function SettingsView({
  user,
  templates,
  theme,
  onThemeChange,
  accent,
  onAccentChange,
  onTemplatesChanged,
  onLogout,
}: {
  user: User;
  templates: ClinicTemplate[];
  theme: 'dark' | 'light';
  onThemeChange: (next: 'dark' | 'light') => void;
  accent: AccentPalette;
  onAccentChange: (next: AccentPalette) => void;
  onTemplatesChanged: () => Promise<void>;
  onLogout: () => void;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawSection = searchParams.get('section');
  const activeKey: SettingsSectionKey | null =
    rawSection === 'medical_history' ||
    rawSection === 'account' ||
    rawSection === 'users' ||
    rawSection === 'checklist'
      ? rawSection
      : null;

  const [searchQuery, setSearchQuery] = useState('');

  const [pwForm, setPwForm] = useState({
    current_password: '',
    password: '',
    password_confirmation: '',
  });
  const [savingPw, setSavingPw] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectSection = (key: SettingsSectionKey) => {
    const next = new URLSearchParams(searchParams);
    next.set('section', key);
    setSearchParams(next, { replace: false });
  };

  const clearSection = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('section');
    setSearchParams(next, { replace: true });
  };

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SETTINGS_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((s) => {
        if (s.doctorOnly && user.role !== 'doctor') return false;
        if (!q) return true;
        return s.label.toLowerCase().includes(q) || s.subtitle.toLowerCase().includes(q);
      }),
    })).filter((g) => g.items.length > 0);
  }, [searchQuery, user.role]);

  const activeSection = activeKey
    ? ALL_SECTIONS.find((s) => s.key === activeKey) ?? null
    : null;

  const getCountForSection = (item: SettingsSectionItem) => {
    if (!item.templateType) return null;
    return templates.filter((t) => t.type === item.templateType).length;
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPw(true);
    setPwMessage(null);
    try {
      const res = await clinicApi.changePassword(pwForm);
      setPwMessage({ type: 'ok', text: res.message });
      setPwForm({ current_password: '', password: '', password_confirmation: '' });
    } catch (err) {
      setPwMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'خطا در تغییر رمز عبور',
      });
    } finally {
      setSavingPw(false);
    }
  };

  if (activeSection) {
    const ActiveIcon = activeSection.icon;
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <BackArrowButton onClick={clearSection} />
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${activeSection.squircleBg}`}
            >
              <ActiveIcon className="h-4.5 w-4.5" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#f5f5f7]">
                {activeSection.label}
              </h1>
              <p className="text-xs text-[#98989d]">{activeSection.subtitle}</p>
            </div>
          </div>
        </div>

        <GlassCard className="p-5 sm:p-6 space-y-5">
          {activeSection.key === 'checklist' && (
            <TemplateWorkspace
              type="checklist"
              inputPlaceholder="عنوان مورد چک‌لیست (مثال: تایید نهایی عکس آتلیه)..."
              hintPlaceholder="توضیح راهنما (اختیاری)"
              templates={templates}
              onChanged={onTemplatesChanged}
            />
          )}

          {activeSection.key === 'medical_history' && (
            <TemplateWorkspace
              type="medical_history"
              inputPlaceholder="عنوان سابقه پزشکی (مثال: سابقه جراحی قبلی بینی)..."
              hintPlaceholder="توضیح راهنما در صورت بله (اختیاری)"
              templates={templates}
              onChanged={onTemplatesChanged}
            />
          )}

          {activeSection.key === 'users' && <UsersRolesWorkspace currentUser={user} />}

          {activeSection.key === 'account' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] divide-y divide-white/[0.08] text-xs px-4">
                <div className="py-3.5 flex items-center justify-between gap-3">
                  <span className="text-[#98989d]">نام و عنوان</span>
                  <span className="font-bold text-[#f5f5f7]">
                    {user.name} — {user.title ?? (user.role === 'doctor' ? 'پزشک جراح' : 'پرسنل / منشی')}
                  </span>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-3">
                  <span className="text-[#98989d]">نام کاربری</span>
                  <span dir="ltr" className="font-semibold text-[#f5f5f7]">
                    {user.username ?? user.email}
                  </span>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-3">
                  <span className="text-[#98989d]">سطح دسترسی</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0a84ff]/15 border border-[#0a84ff]/35 px-2.5 py-0.5 font-bold text-[#64b5ff]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {user.role === 'doctor' ? 'پزشک (دسترسی کامل)' : 'پرسنل مطب'}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-4">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#0a84ff]" />
                  <h3 className="text-sm font-bold text-[#f5f5f7]">تغییر رمز عبور</h3>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#98989d] mb-1">
                      رمز عبور فعلی
                    </label>
                    <input
                      type="password"
                      dir="ltr"
                      required
                      className="ios-input text-left"
                      value={pwForm.current_password}
                      onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#98989d] mb-1">
                        رمز عبور جدید
                      </label>
                      <input
                        type="password"
                        dir="ltr"
                        required
                        minLength={8}
                        className="ios-input text-left"
                        value={pwForm.password}
                        onChange={(e) => setPwForm({ ...pwForm, password: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#98989d] mb-1">
                        تکرار رمز جدید
                      </label>
                      <input
                        type="password"
                        dir="ltr"
                        required
                        minLength={8}
                        className="ios-input text-left"
                        value={pwForm.password_confirmation}
                        onChange={(e) =>
                          setPwForm({ ...pwForm, password_confirmation: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  {pwMessage && (
                    <div
                      className={`rounded-2xl px-3.5 py-2 text-xs font-medium ${
                        pwMessage.type === 'ok'
                          ? 'bg-[#0a84ff]/15 text-[#64b5ff] border border-[#0a84ff]/35'
                          : 'bg-[#ff453a]/15 text-[#ff6961] border border-[#ff453a]/35'
                      }`}
                    >
                      {pwMessage.text}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onLogout}
                      className="inline-flex items-center gap-2 rounded-full bg-[#ff453a]/15 border border-[#ff453a]/35 px-4 py-2 text-xs font-bold text-[#ff6961] hover:bg-[#ff453a]/25 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>خروج از حساب</span>
                    </button>

                    <button type="submit" disabled={savingPw} className="clinic-btn-primary">
                      {savingPw ? 'در حال ثبت...' : 'به‌روزرسانی رمز عبور'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <h1 className="ds-page-title">
          تنظیمات
        </h1>
      </div>

      {/* Apple ID / Account Profile Banner */}
      <GlassCard className="p-4 flex items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full lux-active-pill text-base font-black">
            {user.name[0]}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-[#f5f5f7] truncate">{user.name}</p>
            <p className="text-[11px] text-[#98989d] truncate mt-0.5">
              {user.title ?? (user.role === 'doctor' ? 'پزشک جراح' : 'پرسنل مطب')} ·{' '}
              <span dir="ltr">{user.username ?? user.email}</span>
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#98989d]" />
        <input
          className="ios-input pr-10 !rounded-2xl !min-h-[42px] !py-2 text-xs"
          placeholder="جستجو در تنظیمات..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Grouped iOS Settings Sections */}
      <div className="space-y-5">
        {/* Appearance & Color Palette Section */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold text-[#98989d] px-2">ظاهر و رنگ‌بندی برنامه</p>
          <GlassCard className="overflow-hidden divide-y divide-white/[0.08]">
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ds-accent-squircle text-white shadow-xs">
                  {theme === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#f5f5f7]">حالت نمایش (روشن / تیره)</p>
                  <p className="text-[10px] text-[#98989d] mt-0.5">
                    {theme === 'dark' ? 'حالت تیره شیشه‌ای' : 'حالت روشن شیشه‌ای'}
                  </p>
                </div>
              </div>
              <div className="ios-segmented-track inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onThemeChange('light')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                    theme === 'light' ? 'lux-active-pill' : 'text-[#98989d] hover:text-[#f5f5f7]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>روشن</span>
                </button>
                <button
                  type="button"
                  onClick={() => onThemeChange('dark')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                    theme === 'dark' ? 'lux-active-pill' : 'text-[#98989d] hover:text-[#f5f5f7]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>تیره</span>
                </button>
              </div>
            </div>

            <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ds-accent-squircle text-white shadow-xs">
                  <Palette className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#f5f5f7]">رنگ‌بندی تم</p>
                  <p className="text-[10px] text-[#98989d] mt-0.5">
                    انتخاب رنگ اصلی دکمه‌ها و المان‌های فعال
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {ACCENT_OPTIONS.map((opt) => {
                  const selected = accent === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onAccentChange(opt.key)}
                      title={opt.label}
                      aria-label={opt.label}
                      className={`relative flex h-7 w-7 items-center justify-center rounded-full transition-transform cursor-pointer ${
                        selected ? 'scale-110 ring-2 ring-white/80 ring-offset-2 ring-offset-transparent' : 'hover:scale-105 opacity-85'
                      }`}
                      style={{ backgroundColor: opt.swatch }}
                    >
                      {selected && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </GlassCard>
        </div>

        {filteredGroups.map((group) => (
          <div key={group.id} className="space-y-2">
            <p className="text-[11px] font-bold text-[#98989d] px-2">{group.title}</p>
            <GlassCard className="overflow-hidden divide-y divide-white/[0.08]">
              {group.items.map((item) => {
                const Icon = item.icon;
                const count = getCountForSection(item);

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => selectSection(item.key)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-right text-[#f5f5f7] hover:bg-white/[0.05] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-white shadow-xs ${item.squircleBg}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{item.label}</p>
                        <p className="text-[10px] text-[#98989d] truncate mt-0.5">{item.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {count !== null && (
                        <span className="text-[11px] font-bold text-[#98989d] tabular-nums">
                          {toPersianDigits(count)}
                        </span>
                      )}
                      <ChevronLeft className="h-4 w-4 text-[#98989d]" />
                    </div>
                  </button>
                );
              })}
            </GlassCard>
          </div>
        ))}
      </div>
    </div>
  );
}
