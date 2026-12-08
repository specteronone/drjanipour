<?php

namespace Tests\Feature;

use App\Models\ClinicRole;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    private function makeDoctor(): User
    {
        $doctorRole = ClinicRole::where('slug', 'doctor')->firstOrFail();

        return User::create([
            'name' => 'دکتر تست امنیت',
            'first_name' => 'دکتر',
            'last_name' => 'امنیت',
            'username' => 'sec_doctor',
            'email' => 'sec_doctor@drjanipour.local',
            'password' => Hash::make('Doctor@1234'),
            'role' => 'doctor',
            'role_id' => $doctorRole->id,
        ]);
    }

    public function test_unauthenticated_api_endpoints_return_401(): void
    {
        $this->getJson('/api/dashboard')->assertStatus(401);
        $this->getJson('/api/patients')->assertStatus(401);
        $this->get('/api/patients')->assertStatus(401);
        $this->getJson('/api/users')->assertStatus(401);
    }

    public function test_section_rbac_blocks_unauthorized_staff_endpoints(): void
    {
        $dashOnlyRole = ClinicRole::create([
            'name' => 'فقط داشبورد',
            'slug' => 'dash_only_test',
            'permissions' => ['dashboard'],
            'is_system' => false,
        ]);

        $staff = User::create([
            'name' => 'کاربر محدود',
            'first_name' => 'کاربر',
            'last_name' => 'محدود',
            'username' => 'limited_staff',
            'email' => 'limited_staff@drjanipour.local',
            'password' => Hash::make('Staff@1234'),
            'role' => 'staff',
            'role_id' => $dashOnlyRole->id,
        ]);

        $this->actingAs($staff)->getJson('/api/dashboard')->assertOk();
        $this->actingAs($staff)->getJson('/api/templates')->assertOk();
        $this->actingAs($staff)->getJson('/api/patients')->assertStatus(403);
        $this->actingAs($staff)->postJson('/api/templates', [
            'type' => 'checklist',
            'title' => 'قالب غیرمجاز',
        ])->assertStatus(403);
    }

    public function test_login_is_rate_limited_after_five_attempts(): void
    {
        $server = ['REMOTE_ADDR' => '10.10.10.99'];

        for ($i = 0; $i < 5; $i++) {
            $this->withServerVariables($server)
                ->postJson('/api/auth/login', [
                    'username' => 'nonexistent_user',
                    'password' => 'WrongPass123',
                ])
                ->assertStatus(422);
        }

        $this->withServerVariables($server)
            ->postJson('/api/auth/login', [
                'username' => 'nonexistent_user',
                'password' => 'WrongPass123',
            ])
            ->assertStatus(429);
    }

    public function test_password_and_role_changes_revoke_prior_tokens(): void
    {
        $doctor = $this->makeDoctor();
        $visitRole = ClinicRole::create([
            'name' => 'ویزیت تست',
            'slug' => 'visit_sec_test',
            'permissions' => ['visits'],
            'is_system' => false,
        ]);
        $dashRole = ClinicRole::create([
            'name' => 'داشبورد تست',
            'slug' => 'dash_sec_test',
            'permissions' => ['dashboard'],
            'is_system' => false,
        ]);

        $staff = User::create([
            'name' => 'کاربر نشست',
            'first_name' => 'کاربر',
            'last_name' => 'نشست',
            'username' => 'session_staff',
            'email' => 'session_staff@drjanipour.local',
            'password' => Hash::make('OldPass@123'),
            'role' => 'staff',
            'role_id' => $visitRole->id,
        ]);

        $tokenOne = $staff->createToken('device-1')->plainTextToken;
        $tokenTwo = $staff->createToken('device-2')->plainTextToken;

        // Staff changes own password using device-2 -> device-1 must be revoked
        $this->withHeader('Authorization', "Bearer {$tokenTwo}")
            ->postJson('/api/auth/change-password', [
                'current_password' => 'OldPass@123',
                'password' => 'NewPass@123',
                'password_confirmation' => 'NewPass@123',
            ])
            ->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', "Bearer {$tokenOne}")
            ->getJson('/api/auth/me')
            ->assertStatus(401);

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', "Bearer {$tokenTwo}")
            ->getJson('/api/auth/me')
            ->assertOk();

        // Doctor updates staff role -> remaining tokenTwo must be revoked
        $this->app['auth']->forgetGuards();
        $docToken = $doctor->createToken('doc-dev')->plainTextToken;

        $this->withHeader('Authorization', "Bearer {$docToken}")
            ->putJson("/api/users/{$staff->id}", [
                'first_name' => 'کاربر',
                'last_name' => 'نشست',
                'username' => 'session_staff',
                'role_id' => $dashRole->id,
            ])
            ->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', "Bearer {$tokenTwo}")
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_document_urls_reject_javascript_scheme_and_serve_private_signed_files(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        $doctor = $this->makeDoctor();
        $patient = Patient::create([
            'file_number' => 'P-9901',
            'first_name' => 'نگین',
            'last_name' => 'صادقی',
            'phone' => '09123334455',
            'gender' => 'female',
            'clinic_status' => 'visit',
            'current_stage' => 'consultation',
            'surgery_decision' => 'undecided',
            'final_readiness_status' => 'pending',
        ]);

        // Reject unsafe URI schemes
        $this->actingAs($doctor)
            ->putJson("/api/patients/{$patient->id}/documents", [
                'ct_scan_url' => 'javascript:alert(1)',
            ])
            ->assertStatus(422);

        $this->actingAs($doctor)
            ->putJson("/api/patients/{$patient->id}/documents", [
                'ct_scan_url' => 'https://pacs.example.com/view/123',
            ])
            ->assertOk();

        // Upload file to private local disk and verify signed URL delivery
        $img = UploadedFile::fake()->create('studio-front.jpg', 120, 'image/jpeg');
        $uploadRes = $this->actingAs($doctor)
            ->post("/api/patients/{$patient->id}/documents/upload", [
                'type' => 'studio_photo',
                'file' => $img,
            ])
            ->assertOk();

        $signedUrl = (string) $uploadRes->json('url');
        $this->assertStringContainsString("/api/patients/{$patient->id}/documents/files/", $signedUrl);
        $this->assertStringContainsString('signature=', $signedUrl);

        $storedFiles = Storage::disk('local')->files("patient-docs/{$patient->id}");
        $this->assertCount(1, $storedFiles);
        $this->assertCount(0, Storage::disk('public')->files("patient-docs/{$patient->id}"));

        $unsignedUrl = strtok($signedUrl, '?');
        $this->get($unsignedUrl)->assertStatus(403);

        $served = $this->get($signedUrl);
        $served->assertOk();
        $this->assertSame('nosniff', $served->headers->get('X-Content-Type-Options'));
    }
}
