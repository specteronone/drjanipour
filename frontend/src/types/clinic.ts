export type UserRole = 'doctor' | 'staff';

export type AppSectionKey = 'dashboard' | 'patients' | 'visits' | 'surgeries' | 'settings';

export const APP_SECTION_LIST: { key: AppSectionKey; label: string }[] = [
  { key: 'dashboard', label: 'داشبورد' },
  { key: 'patients', label: 'پرونده بیماران' },
  { key: 'visits', label: 'بخش ویزیت' },
  { key: 'surgeries', label: 'بخش عمل' },
  { key: 'settings', label: 'تنظیمات' },
];

export interface ClinicRole {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  permissions: AppSectionKey[];
  is_system: boolean;
  users_count?: number;
}

export type AccentPalette = 'blue' | 'gold' | 'neutral' | 'indigo' | 'teal' | 'rose';

export interface User {
  id: number;
  name: string;
  first_name?: string;
  last_name?: string;
  username?: string;
  phone?: string | null;
  email: string;
  role: UserRole;
  role_id?: number | null;
  role_name?: string;
  permissions?: AppSectionKey[];
  title: string | null;
  theme?: 'dark' | 'light';
  accent?: AccentPalette;
}

export type JourneyStage =
  | 'consultation'
  | 'surgery_scheduled'
  | 'education'
  | 'ct_scan'
  | 'studio_photo'
  | 'hospital_file'
  | 'ten_day_check'
  | 'surgery_done';

export type ClinicStatus = 'visit' | 'surgery' | 'completed';

export function normalizeClinicStatus(status?: string | null): ClinicStatus {
  if (status === 'surgery' || status === 'pre_op') return 'surgery';
  if (status === 'completed' || status === 'post_op') return 'completed';
  return 'visit';
}

export type SurgeryDecision = 'undecided' | 'decided' | 'cancelled';
export type SurgeryType = 'primary_simple' | 'primary_cartilage' | 'revision';

export const SURGERY_TYPE_LABELS: Record<SurgeryType, string> = {
  primary_simple: 'اولیه ساده',
  primary_cartilage: 'اولیه با غضروف',
  revision: 'ترمیمی',
};
export type ReadinessStatus =
  | 'pending'
  | 'complete_ready'
  | 'incomplete_pending'
  | 'refer_to_doctor';

export type LabStatus = 'pending' | 'normal' | 'abnormal' | 'needs_doctor_review';

export interface PatientConsultation {
  id: number;
  patient_id: number;
  recorded_by: number | null;
  recorder?: { id: number; name: string } | null;
  visit_date: string;
  visit_number: number;
  chief_complaint: string | null;
  doctor_notes: string | null;
  decision_status: 'undecided' | 'decided' | 'needs_more_consult' | 'cancelled';
  next_visit_date: string | null;
}

export type ClinicTemplateType = 'checklist' | 'medical_history';

export interface ClinicTemplate {
  id: number;
  type: ClinicTemplateType;
  code: string | null;
  title: string;
  hint: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface DynamicToggleItem {
  id: string;
  template_id?: number;
  code?: string | null;
  title: string;
  hint?: string | null;
  answer: boolean;
  notes: string;
  is_custom?: boolean;
}

export interface PatientMedicalHistory {
  id: number;
  patient_id: number;
  has_thyroid: boolean;
  thyroid_type: string | null;
  thyroid_medication: string | null;
  thyroid_last_lab: string | null;
  has_other_disease: boolean;
  other_disease_details: string | null;
  takes_medication: boolean;
  medication_details: string | null;
  has_allergy: boolean;
  allergy_details: string | null;
  takes_hormonal_ocp: boolean;
  hormonal_ocp_last_use: string | null;
  takes_blood_thinners: boolean;
  blood_thinner_name: string | null;
  blood_thinner_last_use: string | null;
  items?: DynamicToggleItem[] | null;
  patient_notes: string | null;
  educator_name: string | null;
  patient_signed: boolean;
  signed_at: string | null;
}

export interface CtScanRecord {
  id: string;
  type: string;
  url: string;
  verified: boolean;
  recorded_at: string;
}

export interface StudioPhotoRecord {
  id: string;
  url: string;
  name?: string;
  mime_type?: string;
  uploaded_at: string;
}

export interface LabRecord {
  id: string;
  status: LabStatus;
  items: string;
  url: string;
  recorded_at: string;
}

export interface CustomDocumentRecord {
  id: string;
  title: string;
  url: string;
  file_name?: string;
  mime_type?: string;
  notes?: string;
  recorded_at: string;
}

export interface PatientDocument {
  id: number;
  patient_id: number;
  ct_scan_done: boolean;
  ct_scan_type: string | null;
  ct_scan_date: string | null;
  ct_scan_count: number | null;
  ct_scan_url: string | null;
  ct_scan_link_verified: boolean;
  ct_scan_history?: CtScanRecord[] | null;
  studio_photo_done: boolean;
  studio_photo_date: string | null;
  studio_photo_received_directly: boolean;
  studio_photo_received_date: string | null;
  studio_photo_url: string | null;
  studio_photo_file_path: string | null;
  studio_photos?: StudioPhotoRecord[] | null;
  lab_done: boolean;
  lab_date: string | null;
  lab_items: string | null;
  lab_status: LabStatus;
  lab_url: string | null;
  lab_file_path: string | null;
  lab_history?: LabRecord[] | null;
  custom_documents?: CustomDocumentRecord[] | null;
}

export interface PatientEducation {
  id: number;
  patient_id: number;
  phase: 'pre_op' | 'post_op';
  code: string;
  title: string;
  description: string | null;
  is_completed: boolean;
  completed_at: string | null;
  completed_by: string | null;
  sort_order: number;
}

export interface PreOpCallChecklist {
  id: number;
  patient_id: number;
  call_date: string;
  caller_name: string;
  q1_ct_done: boolean | null;
  q1_ct_notes: string | null;
  q2_ct_link_sent: boolean | null;
  q2_ct_link_notes: string | null;
  q3_lab_done: boolean | null;
  q3_lab_notes: string | null;
  q4_lab_normal: boolean | null;
  q4_lab_result_status: 'normal' | 'abnormal' | 'needs_doctor_review' | null;
  q4_lab_notes: string | null;
  q5_studio_done: boolean | null;
  q5_studio_notes: string | null;
  q6_studio_file_received: boolean | null;
  q6_studio_file_notes: string | null;
  q7_history_rechecked: boolean | null;
  q7_history_notes: string | null;
  q8_hospital_file_created: boolean | null;
  q8_hospital_notes: string | null;
  q9_anesthesia_visited: boolean | null;
  q9_anesthesia_notes: string | null;
  q10_other_specialist_needed: boolean | null;
  q10_other_specialist_done: boolean | null;
  q10_other_specialist_notes: string | null;
  items?: DynamicToggleItem[] | null;
  follow_up_notes: string | null;
  next_call_date: string | null;
  final_status: 'complete_ready' | 'incomplete_pending' | 'refer_to_doctor';
  created_at: string;
}

export type TaskCategory =
  | 'consultation'
  | 'documents'
  | 'hospital'
  | 'education'
  | 'ten_day_call'
  | 'post_op'
  | 'general';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface SecretaryTask {
  id: number;
  patient_id: number | null;
  patient?: {
    id: number;
    first_name: string;
    last_name: string;
    file_number: string;
    surgery_date: string | null;
  } | null;
  title: string;
  category: TaskCategory;
  due_date: string | null;
  priority: TaskPriority;
  is_done: boolean;
  done_at: string | null;
  assigned_to: number | null;
  assignee?: { id: number; name: string } | null;
  notes: string | null;
}

export interface Patient {
  id: number;
  file_number: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  national_code: string | null;
  city: string | null;
  phone: string;
  emergency_phone: string | null;
  gender: 'female' | 'male';
  first_visit_date: string | null;
  surgery_date: string | null;
  surgery_time: string | null;
  hospital_name: string | null;
  surgery_type?: SurgeryType | null;
  surgery_cost?: number | null;
  current_stage: JourneyStage;
  clinic_status?: ClinicStatus;
  surgery_decision: SurgeryDecision;
  final_readiness_status: ReadinessStatus;
  consultations_count?: number;
  open_tasks_count?: number;
  consultations?: PatientConsultation[];
  medical_history?: PatientMedicalHistory | null;
  documents?: PatientDocument | null;
  educations?: PatientEducation[];
  pre_op_call_checklists?: PreOpCallChecklist[];
  tasks?: SecretaryTask[];
}

export interface TodayVisitEntry {
  key: string;
  visit_number: number;
  chief_complaint: string | null;
  decision_status: string | null;
  patient: Patient;
}

export interface DashboardData {
  summary: {
    total_patients: number;
    visit_count: number;
    surgery_count: number;
    completed_count: number;
    today_visits_count: number;
    upcoming_surgeries_count: number;
    ten_day_alerts_count: number;
    doctor_reviews_count: number;
    pending_tasks_count: number;
  };
  stages: Record<JourneyStage, number>;
  today_visits: TodayVisitEntry[];
  upcoming_surgeries: Patient[];
  ten_day_alerts: Patient[];
  doctor_reviews: Patient[];
  pending_tasks: SecretaryTask[];
}

export const STAGES_META: {
  key: JourneyStage;
  step: number;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  { key: 'consultation', step: 1, label: 'ویزیت و مشاوره', shortLabel: 'مشاوره', description: 'تشکیل پرونده اولیه و بررسی خواسته بیمار' },
  { key: 'surgery_scheduled', step: 2, label: 'نوبت عمل', shortLabel: 'نوبت عمل', description: 'تعیین تاریخ قطعی و بیمارستان' },
  { key: 'education', step: 3, label: 'آموزش‌ها', shortLabel: 'آموزش', description: 'آموزش‌های پیش از عمل و ثبت امضا' },
  { key: 'ct_scan', step: 4, label: 'سی‌تی اسکن', shortLabel: 'سی‌تی اسکن', description: 'انجام سی‌تی و دریافت لینک تصاویر' },
  { key: 'studio_photo', step: 5, label: 'عکس آتلیه', shortLabel: 'آتلیه', description: 'عکاسی استاندارد و دریافت فایل مستقیم' },
  { key: 'hospital_file', step: 6, label: 'پرونده بیمارستان', shortLabel: 'بیمارستان', description: 'آزمایش خون، ویزیت بیهوشی و معاینات' },
  { key: 'ten_day_check', step: 7, label: 'کنترل ۱۰ روز قبل', shortLabel: 'کنترل ۱۰ روزه', description: 'تماس تلفنی و چک‌لیست نهایی پرسنل' },
  { key: 'surgery_done', step: 8, label: 'عمل جراحی', shortLabel: 'عمل انجام‌شده', description: 'جراحی و آموزش مراقبت‌های پس از عمل' },
];

export const CLINIC_STATUS_META: Record<
  ClinicStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  visit: {
    label: 'ویزیت',
    bg: 'bg-white/[0.1] border-white/[0.16]',
    text: 'text-[#e5e5ea]',
    dot: 'bg-[#98989d]',
  },
  surgery: {
    label: 'عمل',
    bg: 'bg-[#0a84ff]/20 border-[#0a84ff]/45',
    text: 'text-[#64b5ff]',
    dot: 'bg-[#0a84ff]',
  },
  completed: {
    label: 'تکمیل',
    bg: 'bg-[#5e5ce6]/20 border-[#5e5ce6]/45',
    text: 'text-[#a5a3ff]',
    dot: 'bg-[#5e5ce6]',
  },
};

export const READINESS_META: Record<
  ReadinessStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  pending: {
    label: 'در جریان پرونده',
    bg: 'bg-white/[0.08] border-white/[0.14]',
    text: 'text-[#d1d1d6]',
    dot: 'bg-[#98989d]',
  },
  complete_ready: {
    label: 'کامل و آماده عمل',
    bg: 'bg-[#0a84ff]/20 border-[#0a84ff]/45',
    text: 'text-[#64b5ff]',
    dot: 'bg-[#0a84ff]',
  },
  incomplete_pending: {
    label: 'ناقص / در انتظار تکمیل',
    bg: 'bg-[#ff9f0a]/18 border-[#ff9f0a]/40',
    text: 'text-[#ffd479]',
    dot: 'bg-[#ff9f0a]',
  },
  refer_to_doctor: {
    label: 'نیازمند بررسی بیشتر',
    bg: 'bg-[#ff453a]/18 border-[#ff453a]/40',
    text: 'text-[#ff8982]',
    dot: 'bg-[#ff453a]',
  },
};

export const TASK_CATEGORY_LABELS: Record<TaskCategory, string> = {
  consultation: 'ویزیت و مشاوره',
  documents: 'مدارک و آتلیه',
  hospital: 'پرونده بیمارستان',
  education: 'آموزش بیمار',
  ten_day_call: 'کنترل ۱۰ روز قبل',
  post_op: 'مراقبت بعد از عمل',
  general: 'امور عمومی مطب',
};
