<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('patient_documents', function (Blueprint $table) {
            $table->json('ct_scan_history')->nullable()->after('ct_scan_link_verified');
            $table->json('studio_photos')->nullable()->after('studio_photo_file_path');
            $table->json('lab_history')->nullable()->after('lab_file_path');
        });
    }

    public function down(): void
    {
        Schema::table('patient_documents', function (Blueprint $table) {
            $table->dropColumn(['ct_scan_history', 'studio_photos', 'lab_history']);
        });
    }
};
