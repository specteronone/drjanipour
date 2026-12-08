import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Stethoscope,
  Sun,
  Users,
} from 'lucide-react';
import { SurgeriesSectionView, VisitsSectionView } from './components/ClinicScheduleViews';
import { DashboardView } from './components/DashboardView';
import {
  BackArrowButton,
  BrandSplashLoader,
  DashboardSkeleton,
  DoctorLogoMark,
  GlassCard,
  PageSkeleton,
} from './components/IosUI';
import { LoginView } from './components/LoginView';
import { NewPatientModal } from './components/NewPatientModal';
import { PatientsDirectoryView } from './components/PatientsDirectoryView';
import { clinicApi, getStoredToken, setStoredToken } from './lib/api';
import { toEnglishDigits } from './lib/jalali';
import {
  normalizeClinicStatus,
  type AccentPalette,
  type AppSectionKey,
  type ClinicTemplate,
  type DashboardData,
  type Patient,
  type User,
} from './types/clinic';

const PatientDetailView = lazy(() =>
  import('./components/PatientDetailView').then((m) => ({ default: m.PatientDetailView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function PatientRouteWrapper({
  user,
  templates,
  onBack,
  onUpdated,
}: {
  user: User;
  templates: ClinicTemplate[];
  onBack: () => void;
  onUpdated: () => Promise<void>;
}) {
  const { id } = useParams<{ id: string }>();
  const numericId = Number(id);
  if (!id || Number.isNaN(numericId)) {
    return <Navigate to="/patients" replace />;
  }
  return (
    <PatientDetailView
      patientId={numericId}
      currentUser={user}
      templates={templates}
      onBack={onBack}
      onUpdated={onUpdated}
    />
  );
}

const CLINIC_CACHE_KEYS = [
  'clinic_cached_user',
  'clinic_cached_dashboard',
  'clinic_cached_patients',
  'clinic_cached_templates',
] as const;

function readCachedJson<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCachedJson(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function clearClinicBootCache() {
  try {
    for (const k of CLINIC_CACHE_KEYS) {
      sessionStorage.removeItem(k);
      localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

// Scrub any legacy cached patient PII previously written to localStorage
try {
  for (const k of CLINIC_CACHE_KEYS) {
    localStorage.removeItem(k);
  }
} catch {
  // ignore
}

export function App() {
  const hasStoredToken = Boolean(getStoredToken());
  const [user, setUser] = useState<User | null>(() =>
    hasStoredToken ? readCachedJson<User>('clinic_cached_user') : null
  );
  const [authChecking, setAuthChecking] = useState(() =>
    hasStoredToken ? !readCachedJson<User>('clinic_cached_user') : false
  );
  const [bootSettled, setBootSettled] = useState(() =>
    Boolean(hasStoredToken && readCachedJson<User>('clinic_cached_user'))
  );
  const [dataLoading, setDataLoading] = useState(false);

  useEffect(() => {
    if (bootSettled) return;
    let cancelled = false;
    const minTimer = new Promise((r) => window.setTimeout(r, 420));
    const fontsReady = document.fonts?.ready?.catch(() => {}) ?? Promise.resolve();
    Promise.all([minTimer, fontsReady]).then(() => {
      if (!cancelled) setBootSettled(true);
    });
    return () => {
      cancelled = true;
    };
  }, [bootSettled]);

  const [showNewModal, setShowNewModal] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(() =>
    hasStoredToken ? readCachedJson<DashboardData>('clinic_cached_dashboard') : null
  );
  const [patients, setPatients] = useState<Patient[]>(() =>
    hasStoredToken ? readCachedJson<Patient[]>('clinic_cached_patients') ?? [] : []
  );
  const [templates, setTemplates] = useState<ClinicTemplate[]>(() =>
    hasStoredToken ? readCachedJson<ClinicTemplate[]>('clinic_cached_templates') ?? [] : []
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('clinic_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [accent, setAccent] = useState<AccentPalette>(() => {
    const saved = localStorage.getItem('clinic_accent');
    return saved === 'blue' ||
      saved === 'neutral' ||
      saved === 'indigo' ||
      saved === 'teal' ||
      saved === 'rose'
      ? saved
      : 'gold';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('clinic_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accent);
    localStorage.setItem('clinic_accent', accent);
  }, [accent]);

  const navigate = useNavigate();
  const location = useLocation();

  const loadInitial = useCallback(async () => {
    setDataLoading(true);
    try {
      const [dashRes, patRes, tplRes] = await Promise.all([
        clinicApi.getDashboard(),
        clinicApi.getPatients(),
        clinicApi.getTemplates(),
      ]);
      setDashboard(dashRes);
      setPatients(patRes.data);
      setTemplates(tplRes.templates);
      writeCachedJson('clinic_cached_dashboard', dashRes);
      writeCachedJson('clinic_cached_patients', patRes.data);
      writeCachedJson('clinic_cached_templates', tplRes.templates);
    } finally {
      setDataLoading(false);
    }
  }, []);

  const refreshClinicData = useCallback(async () => {
    const [dashRes, patRes] = await Promise.all([
      clinicApi.getDashboard(),
      clinicApi.getPatients(),
    ]);
    setDashboard(dashRes);
    setPatients(patRes.data);
    writeCachedJson('clinic_cached_dashboard', dashRes);
    writeCachedJson('clinic_cached_patients', patRes.data);
  }, []);

  const refreshTemplates = useCallback(async () => {
    const tplRes = await clinicApi.getTemplates();
    setTemplates(tplRes.templates);
    writeCachedJson('clinic_cached_templates', tplRes.templates);
  }, []);

  const applyUserSession = useCallback((u: User) => {
    setUser(u);
    writeCachedJson('clinic_cached_user', u);
    if (u.theme === 'light' || u.theme === 'dark') {
      setTheme(u.theme);
    }
    if (
      u.accent === 'blue' ||
      u.accent === 'gold' ||
      u.accent === 'neutral' ||
      u.accent === 'indigo' ||
      u.accent === 'teal' ||
      u.accent === 'rose'
    ) {
      setAccent(u.accent);
    }
  }, []);

  const handleThemeChange = useCallback((next: 'dark' | 'light') => {
    setTheme(next);
    clinicApi
      .updatePreferences({ theme: next })
      .then((res) => setUser(res.user))
      .catch(() => {});
  }, []);

  const handleAccentChange = useCallback((next: AccentPalette) => {
    setAccent(next);
    clinicApi
      .updatePreferences({ accent: next })
      .then((res) => setUser(res.user))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      clearClinicBootCache();
      setAuthChecking(false);
      return;
    }
    clinicApi
      .me()
      .then((res) => applyUserSession(res.user))
      .catch(() => {
        setStoredToken(null);
        clearClinicBootCache();
        setUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, [applyUserSession]);

  useEffect(() => {
    if (!user) return;
    loadInitial();
    // Preload secondary route chunks so switching to Settings or Patient Detail never flashes a skeleton
    void import('./components/PatientDetailView');
    void import('./components/SettingsView');
  }, [user, loadInitial]);

  // Instant in-memory search & status filtering eliminates request lag on keystrokes
  const filteredPatients = useMemo(() => {
    const q = toEnglishDigits(search).trim().toLowerCase();
    return patients.filter((p) => {
      if (statusFilter && normalizeClinicStatus(p.clinic_status) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const fullName = `${p.first_name} ${p.last_name}`.toLowerCase();
      const nat = toEnglishDigits(p.national_code ?? '').toLowerCase();
      const phone = toEnglishDigits(p.phone ?? '').toLowerCase();
      const fileNum = toEnglishDigits(p.file_number ?? '').toLowerCase();
      const city = (p.city ?? '').toLowerCase();
      return (
        fullName.includes(q) ||
        nat.includes(q) ||
        phone.includes(q) ||
        fileNum.includes(q) ||
        city.includes(q)
      );
    });
  }, [patients, search, statusFilter]);

  const handleLogout = async () => {
    try {
      await clinicApi.logout();
    } catch {
      // ignore
    }
    setStoredToken(null);
    clearClinicBootCache();
    setUser(null);
    setDashboard(null);
    setPatients([]);
    setTemplates([]);
    navigate('/dashboard', { replace: true });
  };

  if (authChecking || !bootSettled) {
    return <BrandSplashLoader />;
  }

  if (!user) {
    return <LoginView onSuccess={applyUserSession} />;
  }

  const allNavItems: {
    key: AppSectionKey;
    path: string;
    label: string;
    shortLabel: string;
    icon: typeof LayoutDashboard;
  }[] = [
    { key: 'dashboard', path: '/dashboard', label: 'داشبورد', shortLabel: 'داشبورد', icon: LayoutDashboard },
    { key: 'patients', path: '/patients', label: 'پرونده بیماران', shortLabel: 'بیماران', icon: Users },
    { key: 'visits', path: '/visits', label: 'ویزیت', shortLabel: 'ویزیت', icon: Stethoscope },
    { key: 'surgeries', path: '/surgeries', label: 'عمل', shortLabel: 'عمل', icon: CalendarClock },
    { key: 'settings', path: '/settings', label: 'تنظیمات', shortLabel: 'تنظیمات', icon: Settings },
  ];

  const allowedSections: AppSectionKey[] =
    user.role === 'doctor' || !user.permissions || user.permissions.length === 0
      ? ['dashboard', 'patients', 'visits', 'surgeries', 'settings']
      : user.permissions;

  const hasSection = (section: AppSectionKey) => allowedSections.includes(section);
  const navItems = allNavItems.filter((item) => hasSection(item.key));
  const defaultAllowedPath = navItems[0]?.path ?? '/dashboard';

  const isRouteActive = (path: string) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const goBack = (fallback = '/dashboard') => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1);
    } else {
      navigate(fallback);
    }
  };

  const navigateFromSidebar = (path: string) => {
    if (path !== '/patients' && statusFilter) setStatusFilter('');
    navigate(path);
  };

  const isViewportAnchoredRoute =
    location.pathname === '/dashboard' ||
    location.pathname === '/' ||
    location.pathname === '/patients' ||
    location.pathname === '/visits' ||
    location.pathname === '/surgeries';

  const showGlobalBackBar =
    location.pathname !== '/dashboard' &&
    location.pathname !== '/' &&
    !location.pathname.startsWith('/patients') &&
    !location.pathname.startsWith('/visits') &&
    !location.pathname.startsWith('/surgeries') &&
    !location.pathname.startsWith('/settings');

  const sidebarContent = (
    <div className="h-full lux-liquid-glass rounded-[30px] p-5 flex flex-col justify-between gap-5">
      <div className="space-y-6">
        {/* Clinic Crest */}
        <button
          type="button"
          onClick={() => navigateFromSidebar('/dashboard')}
          className="w-full flex items-center gap-3 text-right cursor-pointer group"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl mj-brand-squircle group-hover:scale-105 transition-transform">
            <DoctorLogoMark className="h-9 w-9" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-black tracking-tight text-[#f5f5f7] truncate">
              کلینیک دکتر جانی‌پور
            </p>
            <p className="text-[11px] font-medium text-[#64b5ff] truncate mt-0.5">
              مدیریت تخصصی رینوپلاستی
            </p>
          </div>
        </button>

        {/* Primary Navigation Links */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigateFromSidebar(item.path)}
                className={`w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'lux-active-pill'
                    : 'text-[#a1a1a6] hover:bg-white/[0.08] hover:text-[#f5f5f7]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-[#0a84ff]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Signed-in User Profile Card, Theme Toggle & Logout */}
      <div className="space-y-3">
        <div className="ios-segmented-track grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => handleThemeChange('light')}
            className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
              theme === 'light' ? 'lux-active-pill' : 'text-[#98989d] hover:text-[#f5f5f7]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            <span>روشن</span>
          </button>
          <button
            type="button"
            onClick={() => handleThemeChange('dark')}
            className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
              theme === 'dark' ? 'lux-active-pill' : 'text-[#98989d] hover:text-[#f5f5f7]'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span>تیره</span>
          </button>
        </div>

        <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5 space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl lux-active-pill text-xs font-black">
              {user.name[0]}
            </div>
            <div className="min-w-0 flex-1 text-right">
              <p className="text-xs font-extrabold text-[#f5f5f7] truncate">{user.name}</p>
              <p className="text-[10px] font-medium text-[#98989d] truncate">
                {user.title ?? (user.role === 'doctor' ? 'پزشک جراح' : 'پرسنل مطب')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d95b66]/30 bg-[#d95b66]/12 hover:bg-[#d95b66]/22 px-3 py-2 text-[11px] font-bold text-[#e5737d] transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>خروج از حساب</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 lg:static lg:h-[100dvh] overflow-hidden flex flex-col lg:flex-row">
      {/* Desktop Right-Hand RTL Apple Liquid Glass Sidebar */}
      <aside className="no-print hidden lg:block lg:w-72 lg:shrink-0 h-full p-4">
        {sidebarContent}
      </aside>

      {/* Mobile & Tablet Top Bar (respects iPhone notch / Dynamic Island safe area) */}
      <header className="no-print lg:hidden shrink-0 z-40 mx-3 mt-[max(0.5rem,env(safe-area-inset-top))] lux-liquid-glass rounded-full px-3.5 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigateFromSidebar('/dashboard')}
          className="flex items-center gap-2.5 min-w-0 text-right cursor-pointer"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full mj-brand-squircle">
            <DoctorLogoMark className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-black text-[#f5f5f7] truncate">کلینیک دکتر جانی‌پور</p>
            <p className="text-[10px] font-semibold text-[#64b5ff] truncate">{user.name}</p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleThemeChange(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] border border-white/15 text-[#f5f5f7] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-[#0a84ff]" /> : <Moon className="h-4 w-4 text-[#0a84ff]" />}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="خروج از حساب"
            aria-label="خروج از حساب"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d95b66]/30 bg-[#d95b66]/12 hover:bg-[#d95b66]/22 text-[#e06570] cursor-pointer transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content Workspace (spans to full viewport height beneath floating capsule, Digikala-style) */}
      <main className="flex-1 min-w-0 min-h-0 overflow-y-auto px-3 sm:px-6 lg:px-8 pt-2.5 pb-[82px] lg:py-6">
        <div
          className={`mx-auto max-w-6xl flex flex-col ${
            isViewportAnchoredRoute ? 'h-full' : ''
          }`}
        >
          {showGlobalBackBar && (
            <div className="no-print shrink-0 mb-5">
              <BackArrowButton onClick={() => goBack('/dashboard')} />
            </div>
          )}

          {/* Keep-Alive Primary Tabs: instant zero-remount switching */}
          {hasSection('dashboard') && (
            <div
              className={
                location.pathname === '/dashboard'
                  ? 'flex-1 min-h-0 flex flex-col'
                  : 'hidden'
              }
            >
              {dashboard ? (
                <DashboardView
                  data={dashboard}
                  onSelectPatient={(p, tab) =>
                    navigate(tab ? `/patients/${p.id}/${tab}` : `/patients/${p.id}`)
                  }
                  onNavigate={(path) => navigate(path)}
                  onStatusFilter={(status) => {
                    setStatusFilter(status);
                    navigate('/patients');
                  }}
                />
              ) : dataLoading ? (
                <DashboardSkeleton />
              ) : (
                <GlassCard className="p-12 text-center text-xs text-[#68666b]">
                  اطلاعاتی یافت نشد
                </GlassCard>
              )}
            </div>
          )}

          {hasSection('patients') && (
            <div
              className={
                location.pathname === '/patients'
                  ? 'flex-1 min-h-0 flex flex-col'
                  : 'hidden'
              }
            >
              <PatientsDirectoryView
                patients={filteredPatients}
                search={search}
                onSearchChange={setSearch}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                onNewPatient={() => setShowNewModal(true)}
                onSelectPatient={(p) => navigate(`/patients/${p.id}`)}
                onRefresh={refreshClinicData}
              />
            </div>
          )}

          {hasSection('visits') && (
            <div
              className={
                location.pathname === '/visits'
                  ? 'flex-1 min-h-0 flex flex-col'
                  : 'hidden'
              }
            >
              <VisitsSectionView
                patients={patients}
                onSelectPatient={(p) => navigate(`/patients/${p.id}`)}
                onRefresh={refreshClinicData}
              />
            </div>
          )}

          {hasSection('surgeries') && (
            <div
              className={
                location.pathname === '/surgeries'
                  ? 'flex-1 min-h-0 flex flex-col'
                  : 'hidden'
              }
            >
              <SurgeriesSectionView
                patients={patients}
                onSelectPatient={(p) => navigate(`/patients/${p.id}`)}
                onRefresh={refreshClinicData}
              />
            </div>
          )}

          <Suspense fallback={<PageSkeleton />}>
            <div
              className={
                isViewportAnchoredRoute ? 'hidden' : ''
              }
            >
              <Routes>
              <Route path="/" element={<Navigate to={defaultAllowedPath} replace />} />
              <Route path="/reminders" element={<Navigate to={defaultAllowedPath} replace />} />

              <Route
                path="/dashboard"
                element={
                  !hasSection('dashboard') ? (
                    <Navigate to={defaultAllowedPath} replace />
                  ) : null
                }
              />

              <Route
                path="/patients"
                element={
                  !hasSection('patients') ? (
                    <Navigate to={defaultAllowedPath} replace />
                  ) : null
                }
              />

              <Route
                path="/patients/:id"
                element={
                  !(hasSection('patients') || hasSection('visits') || hasSection('surgeries')) ? (
                    <Navigate to={defaultAllowedPath} replace />
                  ) : (
                    <PatientRouteWrapper
                      user={user}
                      templates={templates}
                      onBack={() => goBack(hasSection('patients') ? '/patients' : defaultAllowedPath)}
                      onUpdated={refreshClinicData}
                    />
                  )
                }
              />
              <Route
                path="/patients/:id/:tab"
                element={
                  !(hasSection('patients') || hasSection('visits') || hasSection('surgeries')) ? (
                    <Navigate to={defaultAllowedPath} replace />
                  ) : (
                    <PatientRouteWrapper
                      user={user}
                      templates={templates}
                      onBack={() => goBack(hasSection('patients') ? '/patients' : defaultAllowedPath)}
                      onUpdated={refreshClinicData}
                    />
                  )
                }
              />

              <Route
                path="/visits"
                element={
                  !hasSection('visits') ? (
                    <Navigate to={defaultAllowedPath} replace />
                  ) : null
                }
              />

              <Route
                path="/surgeries"
                element={
                  !hasSection('surgeries') ? (
                    <Navigate to={defaultAllowedPath} replace />
                  ) : null
                }
              />

              <Route
                path="/settings"
                element={
                  !hasSection('settings') ? (
                    <Navigate to={defaultAllowedPath} replace />
                  ) : (
                    <SettingsView
                      user={user}
                      templates={templates}
                      theme={theme}
                      onThemeChange={handleThemeChange}
                      accent={accent}
                      onAccentChange={handleAccentChange}
                      onTemplatesChanged={refreshTemplates}
                      onLogout={handleLogout}
                    />
                  )
                }
              />

              <Route path="*" element={<Navigate to={defaultAllowedPath} replace />} />
            </Routes>
            </div>
          </Suspense>
        </div>
      </main>

      {/* Mobile Bottom Floating Liquid Glass Tab Bar Capsule (compact 54px pill seated at bottom-4 above iPhone Home Indicator) */}
      <nav className="no-print lg:hidden fixed bottom-4 inset-x-3 z-40 lg-mobile-tabbar rounded-full p-1 flex items-center justify-around gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigateFromSidebar(item.path)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-full px-2 py-1 text-[10px] font-bold transition-all duration-200 cursor-pointer ${
                active
                  ? 'lg-mobile-tab-active -my-0.5 min-h-[48px]'
                  : 'text-[#98989d] hover:text-[#f5f5f7]'
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {showNewModal && (
        <NewPatientModal
          onClose={() => setShowNewModal(false)}
          onCreated={async (patient) => {
            setShowNewModal(false);
            await refreshClinicData();
            navigate(`/patients/${patient.id}`);
          }}
        />
      )}
    </div>
  );
}

export default App;
