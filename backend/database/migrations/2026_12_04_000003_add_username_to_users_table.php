<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('username', 64)->nullable()->unique()->after('name');
        });

        $users = DB::table('users')->select('id', 'email', 'username')->get();
        foreach ($users as $user) {
            if ($user->username) {
                continue;
            }
            $base = Str::of($user->email ?? 'user')->before('@')->lower()->replaceMatches('/[^a-z0-9._-]/', '')->toString();
            if ($base === '') {
                $base = 'user' . $user->id;
            }
            $candidate = $base;
            $suffix = 1;
            while (DB::table('users')->where('username', $candidate)->exists()) {
                $candidate = $base . '_' . $suffix++;
            }
            DB::table('users')->where('id', $user->id)->update(['username' => $candidate]);
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['username']);
            $table->dropColumn('username');
        });
    }
};
