<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\URL;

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

    /**
     * Sign internal patient document storage paths or re-sign existing API file URLs.
     */
    public static function signUrl(?string $url, int $patientId): ?string
    {
        if (! is_string($url) || $url === '') {
            return $url;
        }

        if (
            preg_match('/^(?:\/storage\/)?patient-docs\/(\d+)\/([A-Za-z0-9._-]+)$/', $url, $m) ||
            preg_match('/^\/api\/patients\/(\d+)\/documents\/files\/([A-Za-z0-9._-]+)(?:\?.*)?$/', $url, $m)
        ) {
            if ((int) $m[1] !== $patientId) {
                return null;
            }

            return URL::temporarySignedRoute(
                'patient.document.file',
                now()->addHours(4),
                ['patient' => $patientId, 'filename' => $m[2]],
                absolute: false
            );
        }

        return $url;
    }

    /**
     * Return API representation with fresh temporary signed URLs on all stored documents.
     */
    public function toSignedArray(): array
    {
        $data = $this->toArray();
        $pid = (int) $this->patient_id;

        foreach (['ct_scan_url', 'studio_photo_url', 'lab_url'] as $field) {
            if (! empty($data[$field]) && is_string($data[$field])) {
                $data[$field] = self::signUrl($data[$field], $pid);
            }
        }

        foreach (['studio_photos', 'ct_scan_history', 'lab_history', 'custom_documents'] as $listField) {
            if (! empty($data[$listField]) && is_array($data[$listField])) {
                $data[$listField] = array_map(function ($item) use ($pid) {
                    if (is_array($item) && ! empty($item['url']) && is_string($item['url'])) {
                        $item['url'] = self::signUrl($item['url'], $pid);
                    }

                    return $item;
                }, $data[$listField]);
            }
        }

        return $data;
    }
}
