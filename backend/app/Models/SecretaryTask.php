<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SecretaryTask extends Model
{
    protected $fillable = [
        'patient_id',
        'title',
        'category',
        'due_date',
        'priority',
        'is_done',
        'done_at',
        'assigned_to',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'due_date' => 'date:Y-m-d',
            'is_done' => 'boolean',
            'done_at' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    /**
     * Order reminders so open, urgent, and earliest-due items appear first.
     */
    public function scopeOrderedForClinic($query)
    {
        return $query
            ->orderBy('is_done')
            ->orderByRaw("CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END")
            ->orderByRaw('due_date IS NULL, due_date ASC')
            ->orderByDesc('id');
    }
}
