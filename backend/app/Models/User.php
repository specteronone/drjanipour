<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'first_name',
        'last_name',
        'username',
        'phone',
        'email',
        'password',
        'role',
        'role_id',
        'title',
        'theme',
        'accent',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function clinicRole(): BelongsTo
    {
        return $this->belongsTo(ClinicRole::class, 'role_id');
    }

    public function resolvedPermissions(): array
    {
        if ($this->role === 'doctor') {
            return ClinicRole::ALL_SECTIONS;
        }

        $rolePerms = $this->clinicRole?->permissions;
        if (is_array($rolePerms) && count($rolePerms) > 0) {
            return array_values(array_intersect(ClinicRole::ALL_SECTIONS, $rolePerms));
        }

        return ClinicRole::ALL_SECTIONS;
    }

    public function toApiArray(): array
    {
        $this->loadMissing('clinicRole');

        $parts = preg_split('/\s+/u', trim((string) $this->name), 2);
        $firstName = $this->first_name ?? ($parts[0] ?? '');
        $lastName = $this->last_name ?? ($parts[1] ?? '');

        return [
            'id' => $this->id,
            'name' => $this->name,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'username' => $this->username,
            'phone' => $this->phone,
            'email' => $this->email,
            'role' => $this->role,
            'role_id' => $this->role_id,
            'role_name' => $this->clinicRole?->name ?? ($this->role === 'doctor' ? 'پزشک' : 'پرسنل'),
            'permissions' => $this->resolvedPermissions(),
            'title' => $this->title,
            'theme' => $this->theme ?? 'dark',
            'accent' => $this->accent ?? 'gold',
        ];
    }
}
