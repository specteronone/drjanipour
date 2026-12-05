<?php

use App\Models\ClinicTemplate;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clinic_templates', function (Blueprint $table) {
            $table->id();
            $table->enum('type', ClinicTemplate::TYPES)->index();
            $table->string('code', 64)->nullable();
            $table->string('title');
            $table->string('hint')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::table('patient_medical_histories', function (Blueprint $table) {
            $table->json('items')->nullable()->after('takes_blood_thinners');
        });

        Schema::table('pre_op_call_checklists', function (Blueprint $table) {
            $table->json('items')->nullable()->after('q10_other_specialist_notes');
        });

        Schema::table('patient_documents', function (Blueprint $table) {
            $table->json('custom_documents')->nullable()->after('lab_history');
        });

        ClinicTemplate::ensureSeeded();
    }

    public function down(): void
    {
        Schema::table('patient_documents', function (Blueprint $table) {
            $table->dropColumn('custom_documents');
        });

        Schema::table('pre_op_call_checklists', function (Blueprint $table) {
            $table->dropColumn('items');
        });

        Schema::table('patient_medical_histories', function (Blueprint $table) {
            $table->dropColumn('items');
        });

        Schema::dropIfExists('clinic_templates');
    }
};
