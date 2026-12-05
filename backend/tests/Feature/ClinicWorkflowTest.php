<?php

namespace Tests\Feature;

use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ClinicWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_requests_are_rejected_with_401(): void
    {
        $this->getJson('/api/dashboard')->assertStatus(401);
        $this->getJson('/api/patients')->assertStatus(401);
        $this->postJson('/api/patients', [])->assertStatus(401);
        $this->getJson('/api/tasks')->assertStatus(401);
        $this->getJson('/api/templates')->assertStatus(401);
    }

    public function test_staff_can_login_and_access_clinic_workflow(): void
    {
        $staff = User::factory()->create([
            'email' => 'secretary@drjanipour.ir',
            'password' => Hash::make('Staff@1405'),
            'role' => 'staff',
            'title' => 'منشی مطب',
        ]);

        $loginRes = $this->postJson('/api/auth/login', [
            'email' => 'secretary@drjanipour.ir',
            'password' => 'Staff@1405',
        ])->assertStatus(200);

        $token = $loginRes->json('token');
        $this->assertNotEmpty($token);
        $this->assertArrayNotHasKey('password', $loginRes->json('user'));

        $headers = ['Authorization' => "Bearer {$token}"];

        // Create patient
        $createRes = $this->postJson('/api/patients', [
            'first_name' => 'زهرا',
            'last_name' => 'حسینی',
            'phone' => '09120001122',
            'gender' => 'female',
            'city' => 'تهران',
            'initial_chief_complaint' => 'قوز بینی و انحراف',
        ], $headers)->assertStatus(201);

        $patientId = $createRes->json('patient.id');
        $this->assertCount(8, array_filter(
            $createRes->json('patient.educations'),
            fn ($e) => $e['phase'] === 'pre_op'
        ));
        $this->assertCount(6, array_filter(
            $createRes->json('patient.educations'),
            fn ($e) => $e['phase'] === 'post_op'
        ));

        // Add second consultation and decide on surgery
        $secondVisitRes = $this->postJson("/api/patients/{$patientId}/consultations", [
            'visit_date' => now()->toDateString(),
            'chief_complaint' => 'تصمیم قطعی برای جراحی',
            'decision_status' => 'decided',
        ], $headers)->assertStatus(201)
            ->assertJsonPath('consultation.visit_number', 2);

        $consultationId = $secondVisitRes->json('consultation.id');

        // Edit consultation
        $this->putJson("/api/patients/{$patientId}/consultations/{$consultationId}", [
            'visit_date' => now()->toDateString(),
            'chief_complaint' => 'ویرایش شرح ویزیت',
            'doctor_notes' => 'توضیحات تکمیلی',
            'decision_status' => 'decided',
        ], $headers)->assertStatus(200)
            ->assertJsonPath('consultation.chief_complaint', 'ویرایش شرح ویزیت');

        // Cross-patient consultation access (IDOR guard) must return 404
        $otherPatientRes = $this->postJson('/api/patients', [
            'first_name' => 'سارا',
            'last_name' => 'کریمی',
            'phone' => '09120009988',
            'gender' => 'female',
        ], $headers)->assertStatus(201);
        $otherPatientId = $otherPatientRes->json('patient.id');

        $this->putJson("/api/patients/{$otherPatientId}/consultations/{$consultationId}", [
            'visit_date' => now()->toDateString(),
            'decision_status' => 'undecided',
        ], $headers)->assertStatus(404);
        $this->deleteJson("/api/patients/{$otherPatientId}/consultations/{$consultationId}", [], $headers)
            ->assertStatus(404);

        // Delete consultation cleanly
        $this->deleteJson("/api/patients/{$patientId}/consultations/{$consultationId}", [], $headers)
            ->assertStatus(200);
        $this->assertDatabaseMissing('patient_consultations', ['id' => $consultationId]);

        $this->assertDatabaseHas('patients', [
            'id' => $patientId,
            'surgery_decision' => 'decided',
            'clinic_status' => 'surgery',
        ]);

        // Legacy clinic statuses should be rejected by validation
        $this->putJson("/api/patients/{$patientId}", [
            'clinic_status' => 'pre_op',
        ], $headers)->assertStatus(422);

        // Surgery type & cost validation + persistence
        $this->putJson("/api/patients/{$patientId}", ['surgery_type' => 'invalid_type'], $headers)
            ->assertStatus(422);

        $this->putJson("/api/patients/{$patientId}", [
            'surgery_date' => now()->addDays(5)->toDateString(),
            'surgery_type' => 'primary_cartilage',
            'surgery_cost' => 145000000,
        ], $headers)->assertStatus(200)
            ->assertJsonPath('patient.surgery_type', 'primary_cartilage')
            ->assertJsonPath('patient.surgery_cost', 145000000);

        // Documents history arrays should persist cleanly
        $this->putJson("/api/patients/{$patientId}/documents", [
            'ct_scan_done' => true,
            'ct_scan_type' => 'PNS',
            'ct_scan_history' => [
                ['id' => 'ct-1', 'type' => 'PNS', 'url' => 'https://pacs.test/1', 'verified' => false, 'recorded_at' => now()->toDateString()],
            ],
            'lab_status' => 'normal',
            'lab_items' => 'CBC, PT, PTT',
            'lab_history' => [
                ['id' => 'lab-1', 'status' => 'normal', 'items' => 'CBC, PT, PTT', 'url' => '', 'recorded_at' => now()->toDateString()],
            ],
        ], $headers)->assertStatus(200)
            ->assertJsonCount(1, 'documents.ct_scan_history')
            ->assertJsonCount(1, 'documents.lab_history');

        // Submit 10-day pre-op call checklist
        $this->postJson("/api/patients/{$patientId}/pre-op-call", [
            'call_date' => now()->toDateString(),
            'caller_name' => 'خانم رضایی',
            'q1_ct_done' => true,
            'q2_ct_link_sent' => true,
            'q3_lab_done' => true,
            'q4_lab_normal' => true,
            'q4_lab_result_status' => 'normal',
            'final_status' => 'complete_ready',
        ], $headers)->assertStatus(201);

        $this->assertDatabaseHas('patients', [
            'id' => $patientId,
            'final_readiness_status' => 'complete_ready',
        ]);

        // Create and toggle secretary task
        $taskRes = $this->postJson('/api/tasks', [
            'patient_id' => $patientId,
            'title' => 'تایید نهایی ساعت اتاق عمل',
            'category' => 'ten_day_call',
            'priority' => 'high',
        ], $headers)->assertStatus(201);

        $taskId = $taskRes->json('task.id');
        $this->patchJson("/api/tasks/{$taskId}", ['is_done' => true], $headers)
            ->assertStatus(200)
            ->assertJsonPath('task.is_done', true);

        // Manage clinic default templates in Settings (seeded + add + update + delete)
        $tplIndexRes = $this->getJson('/api/templates', $headers)
            ->assertStatus(200);
        $this->assertGreaterThanOrEqual(16, count($tplIndexRes->json('templates')));

        $newTplRes = $this->postJson('/api/templates', [
            'type' => 'checklist',
            'title' => 'تاییدیه پزشک قلب',
            'hint' => 'در صورت نیاز قبل از بیهوشی',
        ], $headers)->assertStatus(201);
        $tplId = $newTplRes->json('template.id');

        $this->patchJson("/api/templates/{$tplId}", ['is_active' => false], $headers)
            ->assertStatus(200)
            ->assertJsonPath('template.is_active', false);

        // Medical history dynamic + custom items (defaulting to false)
        $this->putJson("/api/patients/{$patientId}/medical-history", [
            'items' => [
                ['id' => 'custom-1', 'title' => 'سابقه جراحی قبلی', 'answer' => false, 'notes' => '', 'is_custom' => true],
                ['id' => 'tpl-1', 'code' => 'has_thyroid', 'title' => 'سابقه تیروئید', 'answer' => false, 'notes' => ''],
            ],
        ], $headers)->assertStatus(200)
            ->assertJsonCount(2, 'medical_history.items');

        // Studio photo accepts ZIP and custom document accepts PDF
        Storage::fake('public');
        $zipFile = UploadedFile::fake()->create('studio-pack.zip', 200, 'application/zip');
        $this->post("/api/patients/{$patientId}/documents/upload", [
            'type' => 'studio_photo',
            'file' => $zipFile,
        ], $headers)->assertStatus(200)
            ->assertJsonPath('documents.studio_photo_done', true);

        $pdfFile = UploadedFile::fake()->create('consent.pdf', 120, 'application/pdf');
        $customUploadRes = $this->post("/api/patients/{$patientId}/documents/upload", [
            'type' => 'custom',
            'file' => $pdfFile,
        ], $headers)->assertStatus(200);

        $this->putJson("/api/patients/{$patientId}/documents", [
            'custom_documents' => [
                ['id' => 'cd-1', 'title' => 'رضایت‌نامه ویژه', 'url' => $customUploadRes->json('url'), 'recorded_at' => now()->toDateString()],
            ],
        ], $headers)->assertStatus(200)
            ->assertJsonCount(1, 'documents.custom_documents');

        // Dashboard reflects patient
        $this->getJson('/api/dashboard', $headers)
            ->assertStatus(200)
            ->assertJsonPath('summary.total_patients', Patient::count());
    }

    public function test_username_login_and_doctor_user_management(): void
    {
        $this->seed();

        // Staff logs in by username and is forbidden from managing users
        $staffLogin = $this->postJson('/api/auth/login', [
            'username' => 'secretary',
            'password' => 'Staff@1405',
        ])->assertStatus(200)
            ->assertJsonPath('user.username', 'secretary');

        $staffHeaders = ['Authorization' => 'Bearer ' . $staffLogin->json('token')];
        $this->getJson('/api/users', $staffHeaders)->assertStatus(403);

        // Reset cached Sanctum guard before authenticating as doctor in the same test
        $this->app['auth']->forgetGuards();

        // Doctor logs in by username and creates, updates, and deletes a user
        $docLogin = $this->postJson('/api/auth/login', [
            'username' => 'doctor',
            'password' => 'Clinic@1405',
        ])->assertStatus(200)
            ->assertJsonPath('user.username', 'doctor');

        $docHeaders = ['Authorization' => 'Bearer ' . $docLogin->json('token')];

        $created = $this->postJson('/api/users', [
            'name' => 'منشی شیفت عصر',
            'username' => 'evening_staff',
            'password' => 'Clinic@999',
            'role' => 'staff',
            'title' => 'هماهنگ‌کننده عصر',
        ], $docHeaders)->assertStatus(201)
            ->assertJsonPath('user.username', 'evening_staff');

        $newUserId = $created->json('user.id');

        $this->putJson("/api/users/{$newUserId}", [
            'name' => 'منشی شیفت عصر ویرایش‌شده',
            'username' => 'evening_staff',
            'role' => 'staff',
            'title' => 'سرپرست پذیرش',
        ], $docHeaders)->assertStatus(200)
            ->assertJsonPath('user.title', 'سرپرست پذیرش');

        // Self-delete blocked
        $docId = $docLogin->json('user.id');
        $this->deleteJson("/api/users/{$docId}", [], $docHeaders)->assertStatus(422);

        $this->deleteJson("/api/users/{$newUserId}", [], $docHeaders)->assertStatus(200);
        $this->assertDatabaseMissing('users', ['id' => $newUserId]);
    }
}
