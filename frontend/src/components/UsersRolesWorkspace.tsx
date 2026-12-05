import React, { useEffect, useState } from 'react';
import { Check, Phone, Plus, Shield, Users, X } from 'lucide-react';
import { clinicApi } from '../lib/api';
import { toPersianDigits } from '../lib/jalali';
import {
  APP_SECTION_LIST,
  type AppSectionKey,
  type ClinicRole,
  type User,
} from '../types/clinic';
import { DeleteConfirmModal, LuxurySelect, TableRowActions } from './IosUI';

type ActiveSubTab = 'users' | 'roles';

export function UsersRolesWorkspace({ currentUser }: { currentUser: User }) {
  const [subTab, setSubTab] = useState<ActiveSubTab>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<ClinicRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // User modal state (create or edit)
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userSaving, setUserSaving] = useState(false);
  const [userForm, setUserForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    username: '',
    password: '',
    role_id: 0,
    title: '',
  });

  // Role modal state (create or edit)
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<ClinicRole | null>(null);
  const [roleSaving, setRoleSaving] = useState(false);
  const [roleForm, setRoleForm] = useState({
    name: '',
    description: '',
    permissions: ['dashboard', 'visits'] as AppSectionKey[],
  });

  // Delete modals
  const [deleteUserTarget, setDeleteUserTarget] = useState<User | null>(null);
  const [deleteRoleTarget, setDeleteRoleTarget] = useState<ClinicRole | null>(null);
  const [deleting, setDeleting] = useState(false);

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3500);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([clinicApi.getUsers(), clinicApi.getRoles()]);
      setUsers(uRes.users);
      setRoles(rRes.roles);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات کاربران و نقش‌ها', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const defaultStaffRoleId = () => {
    const nonSystem = roles.find((r) => !r.is_system);
    return nonSystem?.id ?? roles[0]?.id ?? 0;
  };

  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm({
      first_name: '',
      last_name: '',
      phone: '',
      username: '',
      password: '',
      role_id: defaultStaffRoleId(),
      title: '',
    });
    setUserModalOpen(true);
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    const parts = u.name.trim().split(/\s+/);
    setUserForm({
      first_name: u.first_name ?? parts[0] ?? '',
      last_name: u.last_name ?? parts.slice(1).join(' ') ?? '',
      phone: u.phone ?? '',
      username: u.username ?? '',
      password: '',
      role_id: u.role_id ?? defaultStaffRoleId(),
      title: u.title ?? '',
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm.role_id) {
      notify('لطفاً یک نقش برای کاربر انتخاب کنید.', 'err');
      return;
    }
    setUserSaving(true);
    try {
      if (editingUser) {
        const res = await clinicApi.updateUser(editingUser.id, {
          first_name: userForm.first_name.trim(),
          last_name: userForm.last_name.trim(),
          phone: userForm.phone.trim() || null,
          username: userForm.username.trim(),
          ...(userForm.password.trim() ? { password: userForm.password } : {}),
          role_id: userForm.role_id,
          title: userForm.title.trim() || null,
        });
        setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? res.user : u)));
        notify(res.message);
      } else {
        const res = await clinicApi.createUser({
          first_name: userForm.first_name.trim(),
          last_name: userForm.last_name.trim(),
          phone: userForm.phone.trim() || null,
          username: userForm.username.trim(),
          password: userForm.password,
          role_id: userForm.role_id,
          title: userForm.title.trim() || null,
        });
        setUsers((prev) => [...prev, res.user]);
        notify(res.message);
      }
      setUserModalOpen(false);
      // Refresh roles count silently
      clinicApi.getRoles().then((r) => setRoles(r.roles)).catch(() => {});
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات کاربر', 'err');
    } finally {
      setUserSaving(false);
    }
  };

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleForm({
      name: '',
      description: '',
      permissions: ['dashboard', 'visits'],
    });
    setRoleModalOpen(true);
  };

  const openEditRole = (r: ClinicRole) => {
    setEditingRole(r);
    setRoleForm({
      name: r.name,
      description: r.description ?? '',
      permissions: r.permissions.length > 0 ? [...r.permissions] : ['dashboard'],
    });
    setRoleModalOpen(true);
  };

  const togglePermission = (key: AppSectionKey) => {
    if (editingRole?.is_system && editingRole.slug === 'doctor') return;
    setRoleForm((prev) => {
      const exists = prev.permissions.includes(key);
      if (exists) {
        if (prev.permissions.length <= 1) return prev; // Keep at least 1 section
        return { ...prev, permissions: prev.permissions.filter((p) => p !== key) };
      }
      return { ...prev, permissions: [...prev.permissions, key] };
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleSaving(true);
    try {
      if (editingRole) {
        const res = await clinicApi.updateRole(editingRole.id, {
          name: roleForm.name.trim(),
          description: roleForm.description.trim() || null,
          permissions: roleForm.permissions,
        });
        setRoles((prev) => prev.map((r) => (r.id === editingRole.id ? res.role : r)));
        // Refresh users so updated role_name/permissions reflect
        clinicApi.getUsers().then((u) => setUsers(u.users)).catch(() => {});
        notify(res.message);
      } else {
        const res = await clinicApi.createRole({
          name: roleForm.name.trim(),
          description: roleForm.description.trim() || null,
          permissions: roleForm.permissions,
        });
        setRoles((prev) => [...prev, res.role]);
        notify(res.message);
      }
      setRoleModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در ذخیره نقش', 'err');
    } finally {
      setRoleSaving(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setDeleting(true);
    try {
      const res = await clinicApi.deleteUser(deleteUserTarget.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteUserTarget.id));
      setDeleteUserTarget(null);
      notify(res.message);
      clinicApi.getRoles().then((r) => setRoles(r.roles)).catch(() => {});
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در حذف کاربر', 'err');
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmDeleteRole = async () => {
    if (!deleteRoleTarget) return;
    setDeleting(true);
    try {
      const res = await clinicApi.deleteRole(deleteRoleTarget.id);
      setRoles((prev) => prev.filter((r) => r.id !== deleteRoleTarget.id));
      setDeleteRoleTarget(null);
      notify(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در حذف نقش', 'err');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Two-section segmented switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.05] p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              subTab === 'users'
                ? 'lux-active-pill text-white'
                : 'text-[#98989d] hover:text-[#f5f5f7]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>کاربران ({toPersianDigits(users.length)})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('roles')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              subTab === 'roles'
                ? 'lux-active-pill text-white'
                : 'text-[#98989d] hover:text-[#f5f5f7]'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>نقش‌ها و سطوح دسترسی ({toPersianDigits(roles.length)})</span>
          </button>
        </div>

        {subTab === 'users' ? (
          <button
            type="button"
            onClick={openCreateUser}
            className="clinic-btn-primary !min-h-[40px] !px-4"
          >
            <Plus className="h-4 w-4" />
            <span>تعریف کاربر جدید</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={openCreateRole}
            className="clinic-btn-primary !min-h-[40px] !px-4"
          >
            <Plus className="h-4 w-4" />
            <span>تعریف نقش جدید</span>
          </button>
        )}
      </div>

      {msg && (
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-xs font-semibold ${
            msg.type === 'ok'
              ? 'bg-[#0a84ff]/15 text-[#64b5ff] border border-[#0a84ff]/35'
              : 'bg-[#ff453a]/15 text-[#ff6961] border border-[#ff453a]/35'
          }`}
        >
          {msg.text}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] py-10 text-center text-xs text-[#98989d]">
          در حال بارگذاری اطلاعات...
        </div>
      ) : subTab === 'users' ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] divide-y divide-white/[0.08] overflow-hidden">
          {users.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#98989d]">کاربری تعریف نشده است.</div>
          ) : (
            users.map((u) => (
              <div
                key={u.id}
                className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full lux-active-pill text-xs font-black">
                    {(u.first_name || u.name)[0]}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-bold text-[#f5f5f7] truncate">{u.name}</p>
                      <span className="rounded-full bg-[#0a84ff]/15 border border-[#0a84ff]/35 px-2 py-0.5 text-[10px] font-bold text-[#64b5ff]">
                        {u.role_name ?? (u.role === 'doctor' ? 'پزشک' : 'پرسنل')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#98989d] mt-1">
                      <span>
                        نام کاربری:{' '}
                        <span dir="ltr" className="font-semibold text-[#d1d1d6]">
                          {u.username ?? u.email}
                        </span>
                      </span>
                      {u.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3 text-[#64b5ff]" />
                          <span dir="ltr" className="font-semibold text-[#d1d1d6] tabular-nums">
                            {toPersianDigits(u.phone)}
                          </span>
                        </span>
                      )}
                      {u.title && <span>· {u.title}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  <TableRowActions
                    editLabel="ویرایش کاربر"
                    deleteLabel="حذف کاربر"
                    onEdit={() => openEditUser(u)}
                    onDelete={() => {
                      if (u.id === currentUser.id) {
                        notify('امکان حذف حساب کاربری فعلی خودتان وجود ندارد.', 'err');
                        return;
                      }
                      setDeleteUserTarget(u);
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] divide-y divide-white/[0.08] overflow-hidden">
          {roles.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#98989d]">نقشی تعریف نشده است.</div>
          ) : (
            roles.map((r) => (
              <div
                key={r.id}
                className="px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-bold text-[#f5f5f7]">{r.name}</p>
                    {r.is_system && (
                      <span className="rounded-full bg-white/[0.08] border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#98989d]">
                        سیستمی
                      </span>
                    )}
                    <span className="text-[10px] font-semibold text-[#98989d] tabular-nums">
                      ({toPersianDigits(r.users_count ?? 0)} کاربر)
                    </span>
                  </div>
                  {r.description && <p className="text-[11px] text-[#98989d]">{r.description}</p>}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {APP_SECTION_LIST.map((sec) => {
                      const allowed = r.permissions.includes(sec.key);
                      if (!allowed) return null;
                      return (
                        <span
                          key={sec.key}
                          className="inline-flex items-center gap-1 rounded-full bg-[#0a84ff]/15 border border-[#0a84ff]/30 px-2.5 py-0.5 text-[10px] font-bold text-[#64b5ff]"
                        >
                          <Check className="h-3 w-3" />
                          <span>{sec.label}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  <TableRowActions
                    editLabel="ویرایش نقش"
                    deleteLabel="حذف نقش"
                    onEdit={() => openEditRole(r)}
                    onDelete={() => {
                      if (r.is_system) {
                        notify('امکان حذف نقش سیستمی وجود ندارد.', 'err');
                        return;
                      }
                      setDeleteRoleTarget(r);
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Create / Edit User Popup Modal */}
      {userModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-md p-4 lg-modal-backdrop"
          onClick={() => setUserModalOpen(false)}
        >
          <div
            className="w-full max-w-xl ios26-liquid-glass rounded-[28px] p-5 sm:p-7 max-h-[92vh] overflow-y-auto space-y-4 lg-modal-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#f5f5f7]">
                  {editingUser ? 'ویرایش اطلاعات کاربر' : 'تعریف کاربر جدید'}
                </h2>
                <p className="text-[11px] text-[#98989d] mt-0.5">
                  اطلاعات هویتی، شماره موبایل و نقش دسترسی کاربر را مشخص کنید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-[#98989d] hover:text-[#f5f5f7] cursor-pointer"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#98989d]">نام *</span>
                  <input
                    required
                    className="ios-input text-xs"
                    placeholder="مثلاً مریم"
                    value={userForm.first_name}
                    onChange={(e) => setUserForm({ ...userForm, first_name: e.target.value })}
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#98989d]">نام خانوادگی *</span>
                  <input
                    required
                    className="ios-input text-xs"
                    placeholder="مثلاً رضایی"
                    value={userForm.last_name}
                    onChange={(e) => setUserForm({ ...userForm, last_name: e.target.value })}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#98989d]">شماره موبایل</span>
                  <input
                    dir="ltr"
                    className="ios-input text-xs text-left tabular-nums"
                    placeholder="09123456789"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#98989d]">نام کاربری *</span>
                  <input
                    required
                    dir="ltr"
                    className="ios-input text-xs text-left"
                    placeholder="username"
                    value={userForm.username}
                    onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#98989d]">
                    {editingUser ? 'رمز عبور جدید (اختیاری)' : 'رمز عبور *'}
                  </span>
                  <input
                    required={!editingUser}
                    type="password"
                    dir="ltr"
                    minLength={6}
                    className="ios-input text-xs text-left"
                    placeholder={editingUser ? 'در صورت تغییر وارد کنید' : 'حداقل ۶ کاراکتر'}
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-[#98989d] block">نقش و سطح دسترسی *</span>
                  <LuxurySelect
                    value={String(userForm.role_id)}
                    onChange={(v) => setUserForm({ ...userForm, role_id: Number(v) })}
                    options={roles.map((r) => ({
                      value: String(r.id),
                      label: r.name,
                    }))}
                  />
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-[11px] font-bold text-[#98989d]">سمت / عنوان (اختیاری)</span>
                <input
                  className="ios-input text-xs"
                  placeholder="مثلاً منشی نوبت‌دهی و پذیرش"
                  value={userForm.title}
                  onChange={(e) => setUserForm({ ...userForm, title: e.target.value })}
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="clinic-btn-secondary !min-h-[42px] !px-5"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={userSaving}
                  className="clinic-btn-primary !min-h-[42px] !px-6"
                >
                  {userSaving ? 'در حال ذخیره...' : editingUser ? 'ذخیره تغییرات' : 'ایجاد کاربر'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Role Popup Modal */}
      {roleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-md p-4 lg-modal-backdrop"
          onClick={() => setRoleModalOpen(false)}
        >
          <div
            className="w-full max-w-lg ios26-liquid-glass rounded-[28px] p-5 sm:p-7 max-h-[92vh] overflow-y-auto space-y-4 lg-modal-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#f5f5f7]">
                  {editingRole ? 'ویرایش نقش و دسترسی‌ها' : 'تعریف نقش جدید'}
                </h2>
                <p className="text-[11px] text-[#98989d] mt-0.5">
                  بخش‌هایی که این نقش به آن‌ها دسترسی دارد را انتخاب کنید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-[#98989d] hover:text-[#f5f5f7] cursor-pointer"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-[11px] font-bold text-[#98989d]">نام نقش *</span>
                <input
                  required
                  className="ios-input text-xs"
                  placeholder="مثلاً منشی بخش ویزیت"
                  value={roleForm.name}
                  onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[11px] font-bold text-[#98989d]">توضیحات (اختیاری)</span>
                <input
                  className="ios-input text-xs"
                  placeholder="توضیح کوتاه درباره حدود وظایف این نقش"
                  value={roleForm.description}
                  onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                />
              </label>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-[#98989d] block">
                  دسترسی به بخش‌های برنامه *
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {APP_SECTION_LIST.map((sec) => {
                    const checked = roleForm.permissions.includes(sec.key);
                    const locked = Boolean(editingRole?.is_system && editingRole.slug === 'doctor');
                    return (
                      <button
                        key={sec.key}
                        type="button"
                        disabled={locked}
                        onClick={() => togglePermission(sec.key)}
                        className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                          checked
                            ? 'bg-[#0a84ff]/15 border-[#0a84ff]/45 text-[#64b5ff]'
                            : 'bg-white/[0.04] border-white/10 text-[#98989d] hover:text-[#f5f5f7]'
                        } ${locked ? 'opacity-70 cursor-not-allowed' : ''}`}
                      >
                        <span>{sec.label}</span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            checked
                              ? 'lux-active-pill border-transparent text-white'
                              : 'border-white/20 bg-white/[0.04]'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="clinic-btn-secondary !min-h-[42px] !px-5"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={roleSaving}
                  className="clinic-btn-primary !min-h-[42px] !px-6"
                >
                  {roleSaving ? 'در حال ذخیره...' : editingRole ? 'ذخیره نقش' : 'ایجاد نقش'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteUserTarget && (
        <DeleteConfirmModal
          title="حذف حساب کاربری"
          description={`آیا از حذف کاربر «${deleteUserTarget.name}» (${deleteUserTarget.username ?? deleteUserTarget.email}) مطمئن هستید؟`}
          busy={deleting}
          onCancel={() => setDeleteUserTarget(null)}
          onConfirm={handleConfirmDeleteUser}
        />
      )}

      {deleteRoleTarget && (
        <DeleteConfirmModal
          title="حذف نقش"
          description={`آیا از حذف نقش «${deleteRoleTarget.name}» مطمئن هستید؟`}
          busy={deleting}
          onCancel={() => setDeleteRoleTarget(null)}
          onConfirm={handleConfirmDeleteRole}
        />
      )}
    </div>
  );
}
