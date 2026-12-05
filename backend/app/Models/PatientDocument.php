<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PatientDocument extends Model
{
    protected $fillable = [
        'patient_id',
        'ct_scan_done',
        'ct_scan_type',
        'ct_scan_date',
        'ct_scan_count',
        'ct_scan_url',
        'ct_scan_link_verified',
        'ct_scan_history',
        'studio_photo_done',
        'studio_photo_date',
        'studio_photo_received_directly',
        'studio_photo_received_date',
        'studio_photo_url',
        'studio_photo_file_path',
        'studio_photos',
        'lab_done',
        'lab_date',
        'lab_items',
        'lab_status',
        'lab_url',
        'lab_file_path',
        'lab_history',
        'custom_documents',
    ];

    protected function casts(): array
    {
        return [
            'ct_scan_done' => 'boolean',
            'ct_scan_date' => 'date:Y-m-d',
            'ct_scan_count' => 'integer',
            'ct_scan_link_verified' => 'boolean',
            'ct_scan_history' => 'array',
            'studio_photo_done' => 'boolean',
            'studio_photo_date' => 'date:Y-m-d',
            'studio_photo_received_directly' => 'boolean',
            'studio_photo_received_date' => 'date:Y-m-d',
            'studio_photos' => 'array',
            'lab_done' => 'boolean',
            'lab_date' => 'date:Y-m-d',
            'lab_history' => 'array',
            'custom_documents' => 'array',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }
}
