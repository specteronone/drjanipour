import type {
  AppSectionKey,
  ClinicRole,
  ClinicTemplate,
  ClinicTemplateType,
  DashboardData,
  Patient,
  PatientConsultation,
  PatientDocument,
  PatientEducation,
  PatientMedicalHistory,
  PreOpCallChecklist,
  SecretaryTask,
  User,
} from '../types/clinic';

const TOKEN_KEY = 'drjanipour_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = 'خطا در ارتباط با سرور';
    try {
      const data = await res.json();
      if (data?.message) {
        message = data.message;
      }
      if (data?.errors) {
        const firstErr = Object.values(data.errors).flat()[0];
        if (typeof firstErr === 'string') {
          message = firstErr;
        }
      }
    } catch {
      // ignore json parse failure
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return res.json() as Promise<T>;
}

export const clinicApi = {
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  me: () => request<{ user: User }>('/auth/me'),

  logout: () =>
    request<{ message: string }>('/auth/logout', {
      method: 'POST',
    }),

  changePassword: (payload: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }) =>
    request<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePreferences: (payload: {
    theme?: 'dark' | 'light';
    accent?: 'blue' | 'gold' | 'neutral' | 'indigo' | 'teal' | 'rose';
  }) =>
    request<{ user: User }>('/auth/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getDashboard: () => request<DashboardData>('/dashboard'),

  getPatients: (params?: { search?: string; stage?: string; readiness?: string; clinic_status?: string }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.stage) query.set('stage', params.stage);
    if (params?.readiness) query.set('readiness', params.readiness);
    if (params?.clinic_status) query.set('clinic_status', params.clinic_status);
    const qs = query.toString();
    return request<{ data: Patient[] }>(`/patients${qs ? `?${qs}` : ''}`);
  },

  getPatient: (id: number) => request<{ patient: Patient }>(`/patients/${id}`),

  createPatient: (payload: Partial<Patient> & { initial_chief_complaint?: string }) =>
    request<{ patient: Patient }>('/patients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePatient: (id: number, payload: Partial<Patient>) =>
    request<{ patient: Patient }>(`/patients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deletePatient: (id: number) =>
    request<{ message: string }>(`/patients/${id}`, {
      method: 'DELETE',
    }),

  addConsultation: (
    patientId: number,
    payload: Omit<PatientConsultation, 'id' | 'patient_id' | 'recorded_by' | 'visit_number' | 'recorder'>
  ) =>
    request<{ consultation: PatientConsultation }>(`/patients/${patientId}/consultations`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateConsultation: (
    patientId: number,
    consultationId: number,
    payload: Omit<PatientConsultation, 'id' | 'patient_id' | 'recorded_by' | 'visit_number' | 'recorder'>
  ) =>
    request<{ consultation: PatientConsultation }>(
      `/patients/${patientId}/consultations/${consultationId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  deleteConsultation: (patientId: number, consultationId: number) =>
    request<{ message: string }>(`/patients/${patientId}/consultations/${consultationId}`, {
      method: 'DELETE',
    }),

  updateMedicalHistory: (patientId: number, payload: Partial<PatientMedicalHistory>) =>
    request<{ medical_history: PatientMedicalHistory }>(`/patients/${patientId}/medical-history`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateDocuments: (patientId: number, payload: Partial<PatientDocument>) =>
    request<{ documents: PatientDocument }>(`/patients/${patientId}/documents`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  uploadDocumentFile: (patientId: number, type: 'studio_photo' | 'lab' | 'custom', file: File) => {
    const form = new FormData();
    form.append('type', type);
    form.append('file', file);
    return request<{ documents: PatientDocument; url: string; name?: string; mime_type?: string }>(
      `/patients/${patientId}/documents/upload`,
      {
        method: 'POST',
        body: form,
      }
    );
  },

  toggleEducation: (patientId: number, educationId: number, isCompleted: boolean) =>
    request<{ education: PatientEducation }>(`/patients/${patientId}/educations/${educationId}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_completed: isCompleted }),
    }),

  savePreOpCallChecklist: (
    patientId: number,
    payload: Omit<PreOpCallChecklist, 'id' | 'patient_id' | 'created_at'>
  ) =>
    request<{ checklist: PreOpCallChecklist; patient: Patient }>(`/patients/${patientId}/pre-op-call`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getTasks: (params?: { is_done?: boolean; category?: string }) => {
    const query = new URLSearchParams();
    if (params?.is_done !== undefined) query.set('is_done', String(params.is_done));
    if (params?.category) query.set('category', params.category);
    const qs = query.toString();
    return request<{ tasks: SecretaryTask[] }>(`/tasks${qs ? `?${qs}` : ''}`);
  },

  createTask: (payload: {
    patient_id?: number | null;
    title: string;
    category?: string;
    due_date?: string | null;
    priority?: string;
    notes?: string | null;
  }) =>
    request<{ task: SecretaryTask }>('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTask: (id: number, payload: Partial<SecretaryTask>) =>
    request<{ task: SecretaryTask }>(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteTask: (id: number) =>
    request<{ message: string }>(`/tasks/${id}`, {
      method: 'DELETE',
    }),

  getTemplates: (type?: ClinicTemplateType) => {
    const qs = type ? `?type=${encodeURIComponent(type)}` : '';
    return request<{ templates: ClinicTemplate[] }>(`/templates${qs}`);
  },

  createTemplate: (payload: {
    type: ClinicTemplateType;
    title: string;
    hint?: string | null;
    is_active?: boolean;
  }) =>
    request<{ template: ClinicTemplate }>('/templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTemplate: (id: number, payload: Partial<ClinicTemplate>) =>
    request<{ template: ClinicTemplate }>(`/templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteTemplate: (id: number) =>
    request<{ message: string }>(`/templates/${id}`, {
      method: 'DELETE',
    }),

  getRoles: () => request<{ roles: ClinicRole[] }>('/roles'),

  createRole: (payload: {
    name: string;
    description?: string | null;
    permissions: AppSectionKey[];
  }) =>
    request<{ role: ClinicRole; message: string }>('/roles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRole: (
    id: number,
    payload: {
      name: string;
      description?: string | null;
      permissions: AppSectionKey[];
    }
  ) =>
    request<{ role: ClinicRole; message: string }>(`/roles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteRole: (id: number) =>
    request<{ message: string }>(`/roles/${id}`, {
      method: 'DELETE',
    }),

  getUsers: () => request<{ users: User[] }>('/users'),

  createUser: (payload: {
    first_name: string;
    last_name: string;
    username: string;
    phone?: string | null;
    password: string;
    role_id: number;
    title?: string | null;
  }) =>
    request<{ user: User; message: string }>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUser: (
    id: number,
    payload: {
      first_name: string;
      last_name: string;
      username: string;
      phone?: string | null;
      password?: string;
      role_id: number;
      title?: string | null;
    }
  ) =>
    request<{ user: User; message: string }>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteUser: (id: number) =>
    request<{ message: string }>(`/users/${id}`, {
      method: 'DELETE',
    }),
};
