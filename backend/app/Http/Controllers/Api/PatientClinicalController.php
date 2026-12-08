<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\PatientConsultation;
use App\Models\PatientDocument;
use App\Models\PatientEducation;
use App\Models\PreOpCallChecklist;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PatientClinicalController extends Controller
{
    public function storeConsultation(Request $request, Patient $patient): JsonResponse
    {
        $validated = $request->validate([
            'visit_date' => ['required', 'date'],
            'chief_complaint' => ['nullable', 'string'],
            'doctor_notes' => ['nullable', 'string'],
            'decision_status' => ['required', Rule::in(['undecided', 'decided', 'needs_more_consult', 'cancelled'])],
            'next_visit_date' => ['nullable', 'date'],
        ]);

        $consultation = DB::transaction(function () use ($validated, $request, $patient) {
            $nextNumber = ((int) $patient->consultations()->max('visit_number')) + 1;

            $consultation = PatientConsultation::create([
                'patient_id' => $patient->id,
                'recorded_by' => $request->user()?->id,
                'visit_date' => $validated['visit_date'],
                'visit_number' => $nextNumber,
                'chief_complaint' => $validated['chief_complaint'] ?? null,
                'doctor_notes' => $validated['doctor_notes'] ?? null,
                'decision_status' => $validated['decision_status'],
                'next_visit_date' => $validated['next_visit_date'] ?? null,
            ]);

            $this->syncPatientSurgeryDecision($patient, $validated['decision_status']);

            return $consultation;
        });

        return response()->json([
            'consultation' => $consultation->load('recorder:id,name'),
        ], 201);
    }

    public function updateConsultation(Request $request, Patient $patient, PatientConsultation $consultation): JsonResponse
    {
        abort_unless((int) $consultation->patient_id === (int) $patient->id, 404);

        $validated = $request->validate([
            'visit_date' => ['required', 'date'],
            'chief_complaint' => ['nullable', 'string'],
            'doctor_notes' => ['nullable', 'string'],
            'decision_status' => ['required', Rule::in(['undecided', 'decided', 'needs_more_consult', 'cancelled'])],
            'next_visit_date' => ['nullable', 'date'],
        ]);

        $consultation = DB::transaction(function () use ($validated, $patient, $consultation) {
            $consultation->update([
                'visit_date' => $validated['visit_date'],
                'chief_complaint' => $validated['chief_complaint'] ?? null,
                'doctor_notes' => $validated['doctor_notes'] ?? null,
                'decision_status' => $validated['decision_status'],
                'next_visit_date' => $validated['next_visit_date'] ?? null,
            ]);

            $this->syncPatientSurgeryDecision($patient, $validated['decision_status']);

            return $consultation;
        });

        return response()->json([
            'consultation' => $consultation->fresh()->load('recorder:id,name'),
        ]);
    }

    public function destroyConsultation(Patient $patient, PatientConsultation $consultation): JsonResponse
    {
        abort_unless((int) $consultation->patient_id === (int) $patient->id, 404);

        $consultation->delete();

        return response()->json([
            'message' => 'نوبت ویزیت با موفقیت حذف شد.',
        ]);
    }

    private function syncPatientSurgeryDecision(Patient $patient, string $decisionStatus): void
    {
        if ($decisionStatus === 'decided') {
            $updates = ['surgery_decision' => 'decided'];
            if ($patient->clinic_status === 'visit') {
                $updates['clinic_status'] = 'surgery';
            }
            $patient->update($updates);
        } elseif ($decisionStatus === 'cancelled') {
            $patient->update(['surgery_decision' => 'cancelled']);
        }
    }

    public function updateMedicalHistory(Request $request, Patient $patient): JsonResponse
    {
        $validated = $request->validate([
            'has_thyroid' => ['boolean'],
            'thyroid_type' => ['nullable', 'string', 'max:255'],
            'thyroid_medication' => ['nullable', 'string', 'max:255'],
            'thyroid_last_lab' => ['nullable', 'string', 'max:255'],
            'has_other_disease' => ['boolean'],
            'other_disease_details' => ['nullable', 'string'],
            'takes_medication' => ['boolean'],
            'medication_details' => ['nullable', 'string'],
            'has_allergy' => ['boolean'],
            'allergy_details' => ['nullable', 'string'],
            'takes_hormonal_ocp' => ['boolean'],
            'hormonal_ocp_last_use' => ['nullable', 'string', 'max:255'],
            'takes_blood_thinners' => ['boolean'],
            'blood_thinner_name' => ['nullable', 'string', 'max:255'],
            'blood_thinner_last_use' => ['nullable', 'string', 'max:255'],
            'items' => ['nullable', 'array'],
            'patient_notes' => ['nullable', 'string'],
            'educator_name' => ['nullable', 'string', 'max:255'],
            'patient_signed' => ['boolean'],
        ]);

        if (isset($validated['items']) && is_array($validated['items'])) {
            $syncCodes = [
                'has_thyroid',
                'has_other_disease',
                'takes_medication',
                'has_allergy',
                'takes_hormonal_ocp',
                'takes_blood_thinners',
            ];
            foreach ($validated['items'] as $item) {
                $code = $item['code'] ?? null;
                if ($code && in_array($code, $syncCodes, true)) {
                    $validated[$code] = (bool) ($item['answer'] ?? false);
                }
            }
        }

        if (! empty($validated['patient_signed'])) {
            $validated['signed_at'] = $patient->medicalHistory?->signed_at ?? now();
        } else {
            $validated['signed_at'] = null;
        }

        $history = $patient->medicalHistory()->updateOrCreate(
            ['patient_id' => $patient->id],
            $validated
        );

        return response()->json(['medical_history' => $history]);
    }

    private function safeUrlRules(): array
    {
        return ['nullable', 'string', 'max:1000', 'regex:/^(https?:\/\/|\/(storage|api)\/)/i'];
    }

    public function updateDocuments(Request $request, Patient $patient): JsonResponse
    {
        $validated = $request->validate([
            'ct_scan_done' => ['boolean'],
            'ct_scan_type' => ['nullable', 'string', 'max:255'],
            'ct_scan_date' => ['nullable', 'date'],
            'ct_scan_count' => ['nullable', 'integer', 'min:1', 'max:20'],
            'ct_scan_url' => $this->safeUrlRules(),
            'ct_scan_link_verified' => ['boolean'],
            'ct_scan_history' => ['nullable', 'array'],
            'studio_photo_done' => ['boolean'],
            'studio_photo_date' => ['nullable', 'date'],
            'studio_photo_received_directly' => ['boolean'],
            'studio_photo_received_date' => ['nullable', 'date'],
            'studio_photo_url' => $this->safeUrlRules(),
            'studio_photos' => ['nullable', 'array'],
            'lab_done' => ['boolean'],
            'lab_date' => ['nullable', 'date'],
            'lab_items' => ['nullable', 'string'],
            'lab_status' => ['sometimes', Rule::in(['pending', 'normal', 'abnormal', 'needs_doctor_review'])],
            'lab_url' => $this->safeUrlRules(),
            'lab_history' => ['nullable', 'array'],
            'custom_documents' => ['nullable', 'array'],
        ]);

        $documents = $patient->documents()->updateOrCreate(
            ['patient_id' => $patient->id],
            $validated
        );

        return response()->json(['documents' => $documents->fresh()->toSignedArray()]);
    }

    public function uploadDocumentFile(Request $request, Patient $patient): JsonResponse
    {
        $validated = $request->validate([
            'type' => ['required', Rule::in(['studio_photo', 'lab', 'custom'])],
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf,zip', 'max:51200'],
        ]);

        $uploadedFile = $request->file('file');
        $originalName = $uploadedFile->getClientOriginalName();
        $mimeType = $uploadedFile->getClientMimeType();
        $path = $uploadedFile->store("patient-docs/{$patient->id}", 'local');
        $signedUrl = PatientDocument::signUrl($path, $patient->id);

        if ($validated['type'] === 'custom') {
            $documents = $patient->documents()->firstOrCreate(['patient_id' => $patient->id]);

            return response()->json([
                'documents' => $documents->fresh()->toSignedArray(),
                'url' => $signedUrl,
                'name' => $originalName,
                'mime_type' => $mimeType,
            ]);
        }

        $columnPath = $validated['type'] === 'studio_photo' ? 'studio_photo_file_path' : 'lab_file_path';
        $columnUrl = $validated['type'] === 'studio_photo' ? 'studio_photo_url' : 'lab_url';

        $updateData = [
            $columnPath => $path,
            $columnUrl => $path,
        ];

        if ($validated['type'] === 'studio_photo') {
            $existing = $patient->documents?->studio_photos ?? [];
            array_unshift($existing, [
                'id' => uniqid('sp_', true),
                'url' => $path,
                'name' => $originalName,
                'mime_type' => $mimeType,
                'uploaded_at' => now()->toDateString(),
            ]);
            $updateData['studio_photos'] = $existing;
            $updateData['studio_photo_done'] = true;
        }

        $documents = $patient->documents()->updateOrCreate(
            ['patient_id' => $patient->id],
            $updateData
        );

        return response()->json([
            'documents' => $documents->fresh()->toSignedArray(),
            'url' => $signedUrl,
            'name' => $originalName,
            'mime_type' => $mimeType,
        ]);
    }

    public function serveDocumentFile(Patient $patient, string $filename): BinaryFileResponse
    {
        if (basename($filename) !== $filename || ! preg_match('/^[A-Za-z0-9._-]+$/', $filename)) {
            abort(404);
        }

        $relativePath = "patient-docs/{$patient->id}/{$filename}";

        if (Storage::disk('local')->exists($relativePath)) {
            $fullPath = Storage::disk('local')->path($relativePath);
        } elseif (Storage::disk('public')->exists($relativePath)) {
            // Backward-compatible fallback for files uploaded prior to private disk migration
            $fullPath = Storage::disk('public')->path($relativePath);
        } else {
            abort(404);
        }

        return response()->file($fullPath, [
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    public function toggleEducation(Request $request, Patient $patient, PatientEducation $education): JsonResponse
    {
        if ($education->patient_id !== $patient->id) {
            abort(404);
        }

        $validated = $request->validate([
            'is_completed' => ['required', 'boolean'],
        ]);

        $education->update([
            'is_completed' => $validated['is_completed'],
            'completed_at' => $validated['is_completed'] ? now() : null,
            'completed_by' => $validated['is_completed'] ? ($request->user()?->name ?? 'پرسنل') : null,
        ]);

        return response()->json(['education' => $education->fresh()]);
    }

    public function storePreOpCallChecklist(Request $request, Patient $patient): JsonResponse
    {
        $validated = $request->validate([
            'call_date' => ['required', 'date'],
            'caller_name' => ['required', 'string', 'max:120'],
            'q1_ct_done' => ['nullable', 'boolean'],
            'q1_ct_notes' => ['nullable', 'string'],
            'q2_ct_link_sent' => ['nullable', 'boolean'],
            'q2_ct_link_notes' => ['nullable', 'string'],
            'q3_lab_done' => ['nullable', 'boolean'],
            'q3_lab_notes' => ['nullable', 'string'],
            'q4_lab_normal' => ['nullable', 'boolean'],
            'q4_lab_result_status' => ['nullable', Rule::in(['normal', 'abnormal', 'needs_doctor_review'])],
            'q4_lab_notes' => ['nullable', 'string'],
            'q5_studio_done' => ['nullable', 'boolean'],
            'q5_studio_notes' => ['nullable', 'string'],
            'q6_studio_file_received' => ['nullable', 'boolean'],
            'q6_studio_file_notes' => ['nullable', 'string'],
            'q7_history_rechecked' => ['nullable', 'boolean'],
            'q7_history_notes' => ['nullable', 'string'],
            'q8_hospital_file_created' => ['nullable', 'boolean'],
            'q8_hospital_notes' => ['nullable', 'string'],
            'q9_anesthesia_visited' => ['nullable', 'boolean'],
            'q9_anesthesia_notes' => ['nullable', 'string'],
            'q10_other_specialist_needed' => ['nullable', 'boolean'],
            'q10_other_specialist_done' => ['nullable', 'boolean'],
            'q10_other_specialist_notes' => ['nullable', 'string'],
            'items' => ['nullable', 'array'],
            'follow_up_notes' => ['nullable', 'string'],
            'next_call_date' => ['nullable', 'date'],
            'final_status' => ['required', Rule::in(['complete_ready', 'incomplete_pending', 'refer_to_doctor'])],
        ]);

        if (isset($validated['items']) && is_array($validated['items'])) {
            $syncChecklistCodes = [
                'q1_ct_done' => 'q1_ct_notes',
                'q2_ct_link_sent' => 'q2_ct_link_notes',
                'q3_lab_done' => 'q3_lab_notes',
                'q4_lab_normal' => 'q4_lab_notes',
                'q5_studio_done' => 'q5_studio_notes',
                'q6_studio_file_received' => 'q6_studio_file_notes',
                'q7_history_rechecked' => 'q7_history_notes',
                'q8_hospital_file_created' => 'q8_hospital_notes',
                'q9_anesthesia_visited' => 'q9_anesthesia_notes',
                'q10_other_specialist_done' => 'q10_other_specialist_notes',
            ];
            foreach ($validated['items'] as $item) {
                $code = $item['code'] ?? null;
                if ($code && array_key_exists($code, $syncChecklistCodes)) {
                    $validated[$code] = (bool) ($item['answer'] ?? false);
                    if (array_key_exists('notes', $item)) {
                        $validated[$syncChecklistCodes[$code]] = $item['notes'] ?: null;
                    }
                }
            }
        }

        $checklist = DB::transaction(function () use ($validated, $patient) {
            $checklist = PreOpCallChecklist::create([
                'patient_id' => $patient->id,
                ...$validated,
            ]);

            $patient->update([
                'final_readiness_status' => $validated['final_status'],
            ]);

            // Sync confirmed document statuses from the 10-day call back into patient_documents
            $docUpdates = [];
            if (array_key_exists('q1_ct_done', $validated) && $validated['q1_ct_done'] !== null) {
                $docUpdates['ct_scan_done'] = $validated['q1_ct_done'];
            }
            if (array_key_exists('q2_ct_link_sent', $validated) && $validated['q2_ct_link_sent'] !== null) {
                $docUpdates['ct_scan_link_verified'] = $validated['q2_ct_link_sent'];
            }
            if (array_key_exists('q3_lab_done', $validated) && $validated['q3_lab_done'] !== null) {
                $docUpdates['lab_done'] = $validated['q3_lab_done'];
            }
            if (! empty($validated['q4_lab_result_status'])) {
                $docUpdates['lab_status'] = $validated['q4_lab_result_status'];
            }
            if (array_key_exists('q5_studio_done', $validated) && $validated['q5_studio_done'] !== null) {
                $docUpdates['studio_photo_done'] = $validated['q5_studio_done'];
            }
            if (array_key_exists('q6_studio_file_received', $validated) && $validated['q6_studio_file_received'] !== null) {
                $docUpdates['studio_photo_received_directly'] = $validated['q6_studio_file_received'];
            }
            if ($docUpdates !== []) {
                $patient->documents()->updateOrCreate(['patient_id' => $patient->id], $docUpdates);
            }

            return $checklist;
        });

        return response()->json([
            'checklist' => $checklist,
            'patient' => $patient->fresh(),
        ], 201);
    }
}
