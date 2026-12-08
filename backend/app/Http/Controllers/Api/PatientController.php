<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\PatientConsultation;
use App\Services\PatientProvisioningService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PatientController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Patient::query()
            ->select([
                'id',
                'file_number',
                'first_name',
                'last_name',
                'birth_date',
                'national_code',
                'city',
                'phone',
                'emergency_phone',
                'gender',
                'first_visit_date',
                'surgery_date',
                'surgery_time',
                'hospital_name',
                'surgery_type',
                'surgery_cost',
                'clinic_status',
                'current_stage',
                'surgery_decision',
                'final_readiness_status',
                'updated_at',
            ])
            ->with(['consultations:id,patient_id,visit_date,visit_number,chief_complaint,doctor_notes,decision_status,next_visit_date']);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%")
                    ->orWhere('file_number', 'like', "%{$search}%")
                    ->orWhere('national_code', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if ($stage = $request->query('stage')) {
            $query->where('current_stage', $stage);
        }

        if ($readiness = $request->query('readiness')) {
            $query->where('final_readiness_status', $readiness);
        }

        if ($clinicStatus = $request->query('clinic_status')) {
            $query->where('clinic_status', $clinicStatus);
        }

        $patients = $query->orderByDesc('updated_at')->paginate(200);

        return response()->json($patients);
    }

    public function store(Request $request, PatientProvisioningService $provisioner): JsonResponse
    {
        $validated = $request->validate([
            'file_number' => ['nullable', 'string', 'max:32', 'unique:patients,file_number'],
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'birth_date' => ['nullable', 'date'],
            'national_code' => ['nullable', 'string', 'size:10', 'unique:patients,national_code'],
            'city' => ['nullable', 'string', 'max:100'],
            'phone' => ['required', 'string', 'max:20'],
            'emergency_phone' => ['nullable', 'string', 'max:20'],
            'gender' => ['required', Rule::in(['female', 'male'])],
            'first_visit_date' => ['nullable', 'date'],
            'surgery_date' => ['nullable', 'date'],
            'surgery_time' => ['nullable', 'string', 'max:20'],
            'hospital_name' => ['nullable', 'string', 'max:150'],
            'surgery_type' => ['nullable', Rule::in(Patient::SURGERY_TYPES)],
            'surgery_cost' => ['nullable', 'integer', 'min:0'],
            'current_stage' => ['nullable', Rule::in(Patient::STAGES)],
            'clinic_status' => ['nullable', Rule::in(Patient::CLINIC_STATUSES)],
            'surgery_decision' => ['nullable', Rule::in(['undecided', 'decided', 'cancelled'])],
            'initial_chief_complaint' => ['nullable', 'string'],
        ]);

        $patient = DB::transaction(function () use ($validated, $request, $provisioner) {
            $fileNumber = $validated['file_number'] ?? $this->generateFileNumber();

            $patient = Patient::create([
                'file_number' => $fileNumber,
                'first_name' => $validated['first_name'],
                'last_name' => $validated['last_name'],
                'birth_date' => $validated['birth_date'] ?? null,
                'national_code' => $validated['national_code'] ?? null,
                'city' => $validated['city'] ?? null,
                'phone' => $validated['phone'],
                'emergency_phone' => $validated['emergency_phone'] ?? null,
                'gender' => $validated['gender'],
                'first_visit_date' => $validated['first_visit_date'] ?? now()->toDateString(),
                'surgery_date' => $validated['surgery_date'] ?? null,
                'surgery_time' => $validated['surgery_time'] ?? null,
                'hospital_name' => $validated['hospital_name'] ?? null,
                'surgery_type' => $validated['surgery_type'] ?? null,
                'surgery_cost' => $validated['surgery_cost'] ?? null,
                'current_stage' => $validated['current_stage'] ?? 'consultation',
                'clinic_status' => $validated['clinic_status'] ?? (! empty($validated['surgery_date']) ? 'surgery' : 'visit'),
                'surgery_decision' => $validated['surgery_decision'] ?? 'undecided',
                'final_readiness_status' => 'pending',
                'created_by' => $request->user()?->id,
            ]);

            $provisioner->initializeClinicalRecords($patient);

            if (! empty($validated['initial_chief_complaint'])) {
                PatientConsultation::create([
                    'patient_id' => $patient->id,
                    'recorded_by' => $request->user()?->id,
                    'visit_date' => $patient->first_visit_date ?? now()->toDateString(),
                    'visit_number' => 1,
                    'chief_complaint' => $validated['initial_chief_complaint'],
                    'decision_status' => $patient->surgery_decision === 'decided' ? 'decided' : 'undecided',
                ]);
            }

            return $patient;
        });

        return response()->json([
            'patient' => $patient->load([
                'consultations',
                'medicalHistory',
                'documents',
                'educations',
                'preOpCallChecklists',
                'tasks',
            ]),
        ], 201);
    }

    public function show(Patient $patient): JsonResponse
    {
        $patient->load([
            'consultations.recorder:id,name',
            'medicalHistory',
            'documents',
            'educations',
            'preOpCallChecklists',
            'tasks.assignee:id,name',
        ]);

        $payload = $patient->toArray();
        if ($patient->documents) {
            $payload['documents'] = $patient->documents->toSignedArray();
        }

        return response()->json(['patient' => $payload]);
    }

    public function update(Request $request, Patient $patient): JsonResponse
    {
        $validated = $request->validate([
            'first_name' => ['sometimes', 'required', 'string', 'max:100'],
            'last_name' => ['sometimes', 'required', 'string', 'max:100'],
            'birth_date' => ['nullable', 'date'],
            'national_code' => ['nullable', 'string', 'size:10', Rule::unique('patients', 'national_code')->ignore($patient->id)],
            'city' => ['nullable', 'string', 'max:100'],
            'phone' => ['sometimes', 'required', 'string', 'max:20'],
            'emergency_phone' => ['nullable', 'string', 'max:20'],
            'gender' => ['sometimes', Rule::in(['female', 'male'])],
            'first_visit_date' => ['nullable', 'date'],
            'surgery_date' => ['nullable', 'date'],
            'surgery_time' => ['nullable', 'string', 'max:20'],
            'hospital_name' => ['nullable', 'string', 'max:150'],
            'surgery_type' => ['nullable', Rule::in(Patient::SURGERY_TYPES)],
            'surgery_cost' => ['nullable', 'integer', 'min:0'],
            'current_stage' => ['sometimes', Rule::in(Patient::STAGES)],
            'clinic_status' => ['sometimes', Rule::in(Patient::CLINIC_STATUSES)],
            'surgery_decision' => ['sometimes', Rule::in(['undecided', 'decided', 'cancelled'])],
            'final_readiness_status' => ['sometimes', Rule::in(['pending', 'complete_ready', 'incomplete_pending', 'refer_to_doctor'])],
        ]);

        if (
            ! array_key_exists('clinic_status', $validated)
            && ! empty($validated['surgery_date'])
            && $patient->clinic_status === 'visit'
        ) {
            $validated['clinic_status'] = 'surgery';
        }

        $patient->update($validated);

        return response()->json(['patient' => $patient->fresh()]);
    }

    public function destroy(Patient $patient): JsonResponse
    {
        $patient->delete();

        return response()->json(['message' => 'پرونده بیمار با موفقیت بایگانی شد.']);
    }

    private function generateFileNumber(): string
    {
        $lastId = (int) Patient::withTrashed()->max('id') + 1;

        return sprintf('RJ-1405-%03d', $lastId + 100);
    }
}
