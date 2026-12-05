<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clinic_roles', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('slug', 64)->unique();
            $table->string('description', 255)->nullable();
            $table->json('permissions');
            $table->boolean('is_system')->default(false);
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('first_name', 80)->nullable()->after('name');
            $table->string('last_name', 80)->nullable()->after('first_name');
            $table->string('phone', 24)->nullable()->after('username');
            $table->foreignId('role_id')->nullable()->after('role')->constrained('clinic_roles')->nullOnDelete();
        });

        $allSections = json_encode(['dashboard', 'patients', 'visits', 'surgeries', 'settings']);
        $now = now();

        $doctorRoleId = DB::table('clinic_roles')->insertGetId([
            'name' => 'پزشک (دسترسی کامل)',
            'slug' => 'doctor',
            'description' => 'دسترسی کامل به تمام بخش‌ها و مدیریت کاربران',
            'permissions' => $allSections,
            'is_system' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $staffRoleId = DB::table('clinic_roles')->insertGetId([
            'name' => 'منشی / پرسنل مطب',
            'slug' => 'staff',
            'description' => 'دسترسی استاندارد پرسنل کلینیک',
            'permissions' => $allSections,
            'is_system' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $users = DB::table('users')->select('id', 'name', 'role')->get();
        foreach ($users as $user) {
            $parts = preg_split('/\s+/u', trim((string) $user->name), 2);
            $firstName = $parts[0] ?? '';
            $lastName = $parts[1] ?? '';

            DB::table('users')->where('id', $user->id)->update([
                'first_name' => $firstName,
                'last_name' => $lastName,
                'role_id' => $user->role === 'doctor' ? $doctorRoleId : $staffRoleId,
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['role_id']);
            $table->dropColumn(['first_name', 'last_name', 'phone', 'role_id']);
        });

        Schema::dropIfExists('clinic_roles');
    }
};
