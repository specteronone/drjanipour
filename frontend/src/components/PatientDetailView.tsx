import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  FolderOpen,
  HeartPulse,
  Printer,
  Stethoscope,
  User as UserIcon,
  X,
} from 'lucide-react';
import { clinicApi } from '../lib/api';
import type { ClinicTemplate, Patient, User } from '../types/clinic';
import { GlassCard } from './IosUI';
import { DemographicsTab } from './patient/DemographicsTab';
import { DocumentsTab } from './patient/DocumentsTab';
import { MedicalHistoryTab } from './patient/MedicalHistoryTab';
import {
  EducationTab,
  SurgeryScheduleTab,
  VisitsTab,
} from './patient/PatientSecondaryTabs';
import { PreOpCallTab } from './patient/PreOpCallTab';

type DetailTab =
  | 'overview'
  | 'demographics'
  | 'visits'
  | 'surgery'
  | 'history'
  | 'education'
  | 'documents'
  | 'ten-day-call'
  | 'tasks';

const VALID_TABS: DetailTab[] = [
  'overview',
  'demographics',
  'visits',
  'surgery',
  'history',
  'education',
  'documents',
  'ten-day-call',
  'tasks',
];

const PROFILE_TABS: {
  key: DetailTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'documents', label: 'مدارک', icon: FolderOpen },
  { key: 'history', label: 'سوابق پزشکی', icon: HeartPulse },
  { key: 'ten-day-call', label: 'چک‌لیست', icon: ClipboardCheck },
  { key: 'visits', label: 'ویزیت', icon: Stethoscope },
  { key: 'surgery', label: 'عمل', icon: CalendarClock },
];

export function PatientDetailView({
  patientId,
  currentUser,
  templates,
  onBack,
  onUpdated,
}: {
  patientId: number;
  currentUser: User;
  templates: ClinicTemplate[];
  onBack: () => void;
  onUpdated: () => void;
}) {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDemographicsModal, setShowDemographicsModal] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadPatient = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await clinicApi.getPatient(patientId);
      setPatient(res.patient);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadPatient(false);
  }, [patientId]);

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, text: msg });
    setTimeout(() => setToast(null), 3200);
  };

  if ((loading && (!patient || patient.id !== patientId)) || !patient) {
    return (
      <GlassCard className="p-12 text-center text-sm text-[#98989d]">
        در حال بارگذاری پرونده...
      </GlassCard>
    );
  }

  const activeTab: DetailTab =
    tab === 'tasks'
      ? 'ten-day-call'
      : tab && tab !== 'overview' && tab !== 'demographics' && VALID_TABS.includes(tab as DetailTab)
      ? (tab as DetailTab)
      : 'documents';

  const setActiveTab = (nextTab: DetailTab) => {
    navigate(`/patients/${patientId}/${nextTab}`, { replace: true });
  };

  const silentRefreshPatient = () => loadPatient(true);

  const handleRefreshAndNotifyParent = async () => {
    await loadPatient(true);
    onUpdated();
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`fixed bottom-6 left-6 z-50 rounded-full px-5 py-2.5 text-xs font-bold shadow-xl ${
            toast.type === 'err'
              ? 'bg-[#ff453a] text-white'
              : 'lux-liquid-glass border border-[#0a84ff]/40 text-[#f5f5f7]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Apple Dark Liquid Glass Patient Header + 5-Tab Segmented Dock */}
      <div className="space-y-3">
        <GlassCard variant="gold" className="p-3.5 sm:p-5 flex items-center justify-between gap-2 sm:gap-4 flex-nowrap">
          <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              title="بازگشت"
              aria-label="بازگشت"
              className="no-print inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-[#f5f5f7] hover:bg-white/15 transition-all cursor-pointer"
            >
              <ArrowRight className="h-4 w-4 text-[#0a84ff]" />
            </button>
            <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl lux-active-pill text-sm sm:text-lg font-black">
              {patient.first_name[0]}
            </div>
            <h1 className="text-base sm:text-2xl font-black tracking-tight text-[#f5f5f7] truncate">
              {patient.first_name} {patient.last_name}
            </h1>
          </div>

          <div className="no-print flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowDemographicsModal(true)}
              className="clinic-btn-secondary !h-9 !min-h-[36px] !px-3 sm:!px-4"
            >
              <UserIcon className="h-3.5 w-3.5 text-[#0a84ff]" />
              <span>مشخصات</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-[#f5f5f7] hover:bg-white/15 transition-all cursor-pointer"
              title="چاپ پرونده"
              aria-label="چاپ پرونده"
            >
              <Printer className="h-4 w-4 text-[#0a84ff]" />
            </button>
          </div>
        </GlassCard>

        {/* Concentric Liquid Glass 5-Tab Segmented Bar */}
        <div className="no-print lux-liquid-glass rounded-[22px] p-1.5">
          <div className="flex sm:grid sm:grid-cols-5 items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar">
            {PROFILE_TABS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex w-[calc((100%-8px)/3)] shrink-0 sm:w-auto sm:shrink min-h-[38px] sm:min-h-[42px] items-center justify-center gap-1.5 sm:gap-2 rounded-2xl px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'lux-active-pill'
                      : 'text-[#98989d] hover:text-[#f5f5f7] hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 ${isActive ? 'text-white' : 'text-[#0a84ff]'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div>
        {activeTab === 'surgery' && (
          <SurgeryScheduleTab
            patient={patient}
            onRefresh={handleRefreshAndNotifyParent}
            onNotify={showToast}
          />
        )}
        {activeTab === 'visits' && (
          <VisitsTab
            patient={patient}
            onRefresh={handleRefreshAndNotifyParent}
            onNotify={showToast}
          />
        )}
        {activeTab === 'history' && (
          <MedicalHistoryTab
            key={`history-${patient.id}`}
            patient={patient}
            currentUser={currentUser}
            templates={templates}
            onRefresh={silentRefreshPatient}
            onNotify={showToast}
          />
        )}
        {activeTab === 'education' && (
          <EducationTab patient={patient} onRefresh={silentRefreshPatient} />
        )}
        {activeTab === 'documents' && (
          <DocumentsTab
            key={`docs-${patient.id}`}
            patient={patient}
            onRefresh={silentRefreshPatient}
            onNotify={showToast}
          />
        )}
        {activeTab === 'ten-day-call' && (
          <PreOpCallTab
            key={`checklist-${patient.id}`}
            patient={patient}
            currentUser={currentUser}
            templates={templates}
            onRefresh={handleRefreshAndNotifyParent}
            onNotify={showToast}
          />
        )}
      </div>

      {/* Patient Demographics Popup Modal */}
      {showDemographicsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-md p-4 lg-modal-backdrop"
          onClick={() => setShowDemographicsModal(false)}
        >
          <div
            className="w-full max-w-2xl ios26-liquid-glass rounded-[28px] p-4 sm:p-7 max-h-[92vh] overflow-y-auto space-y-4 lg-modal-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#f5f5f7]">
                  مشخصات فردی و اطلاعات تماس
                </h2>
                <p className="text-[11px] sm:text-xs text-[#98989d] mt-0.5">
                  ویرایش اطلاعات هویتی و راه‌های ارتباطی پرونده بیمار
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDemographicsModal(false)}
                aria-label="بستن"
                className="rounded-full p-2 text-[#98989d] hover:bg-white/10 hover:text-[#f5f5f7] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <DemographicsTab
              patient={patient}
              onCancel={() => setShowDemographicsModal(false)}
              onRefresh={async () => {
                await handleRefreshAndNotifyParent();
                setShowDemographicsModal(false);
              }}
              onNotify={showToast}
            />
          </div>
        </div>
      )}
    </div>
  );
}
