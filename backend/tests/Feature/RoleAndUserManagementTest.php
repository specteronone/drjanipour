<?php

namespace Tests\Feature;

use App\Models\ClinicRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RoleAndUserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_doctor_can_create_role_and_user_with_phone_and_custom_permissions(): void
    {
        $doctorRole = ClinicRole::where('slug', 'doctor')->firstOrFail();

        $doctor = User::create([
            'name' => 'دکتر تست',
            'first_name' => 'دکتر',
            'last_name' => 'تست',
            'username' => 'doctor_test',
            'email' => 'doctor_test@drjanipour.local',
            'password' => Hash::make('Secret@123'),
            'role' => 'doctor',
            'role_id' => $doctorRole->id,
        ]);

        // Create custom role for visits-only secretary
        $roleRes = $this->actingAs($doctor)->postJson('/api/roles', [
            'name' => 'منشی ویزیت',
            'description' => 'فقط دسترسی به بخش ویزیت',
            'permissions' => ['visits'],
        ]);

        $roleRes->assertCreated();
        $roleId = $roleRes->json('role.id');
        $this->assertSame(['visits'], $roleRes->json('role.permissions'));

        // Create user with first_name, last_name, phone, and role_id
        $userRes = $this->actingAs($doctor)->postJson('/api/users', [
            'first_name' => 'مریم',
            'last_name' => 'احمدی',
            'username' => 'maryam_visit',
            'phone' => '09121112233',
            'password' => 'Pass@1234',
            'role_id' => $roleId,
            'title' => 'منشی بخش ویزیت',
        ]);

        $userRes->assertCreated();
        $this->assertSame('مریم احمدی', $userRes->json('user.name'));
        $this->assertSame('09121112233', $userRes->json('user.phone'));
        $this->assertSame(['visits'], $userRes->json('user.permissions'));

        // Login as new user and verify /api/auth/me & 403 on /api/roles
        $loginRes = $this->postJson('/api/auth/login', [
            'username' => 'maryam_visit',
            'password' => 'Pass@1234',
        ]);

        $loginRes->assertOk();
        $this->assertSame(['visits'], $loginRes->json('user.permissions'));

        $token = $loginRes->json('token');
        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/roles')
            ->assertForbidden();

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/users')
            ->assertForbidden();

        // Verify per-user theme & accent preferences persist
        $prefRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->putJson('/api/auth/preferences', [
                'theme' => 'light',
                'accent' => 'rose',
            ]);

        $prefRes->assertOk()
            ->assertJsonPath('user.theme', 'light')
            ->assertJsonPath('user.accent', 'rose');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.theme', 'light')
            ->assertJsonPath('user.accent', 'rose');
    }
}
