<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('patients', function (Blueprint $table) {
            $table->string('surgery_type', 40)->nullable()->after('hospital_name');
            $table->unsignedBigInteger('surgery_cost')->nullable()->after('surgery_type');
        });
    }

    public function down(): void
    {
        Schema::table('patients', function (Blueprint $table) {
            $table->dropColumn(['surgery_type', 'surgery_cost']);
        });
    }
};
