<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClinicRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class RoleController extends Controller
{
    private function ensureDoctor(Request $request): void
    {
        if ($request->user()?->role !== 'doctor') {
            abort(403, 'فقط پزشک مجاز به مدیریت نقش‌ها و سطوح دسترسی است.');
        }
    }

    private function serializeRole(ClinicRole $role): array
    {
        return [
            'id' => $role->id,
            'name' => $role->name,
            'slug' => $role->slug,
            'description' => $role->description,
            'permissions' => $role->is_system && $role->slug === 'doctor'
                ? ClinicRole::ALL_SECTIONS
                : array_values(array_intersect(ClinicRole::ALL_SECTIONS, $role->permissions ?? [])),
            'is_system' => (bool) $role->is_system,
            'users_count' => $role->users_count ?? $role->users()->count(),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $this->ensureDoctor($request);

        $roles = ClinicRole::withCount('users')->orderBy('id')->get()
            ->map(fn (ClinicRole $r) => $this->serializeRole($r));

        return response()->json(['roles' => $roles]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->ensureDoctor($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'permissions' => ['required', 'array', 'min:1'],
            'permissions.*' => ['required', 'string', Rule::in(ClinicRole::ALL_SECTIONS)],
        ]);

        $baseSlug = Str::slug($validated['name']) ?: 'role';
        $slug = $baseSlug;
        $suffix = 1;
        while (ClinicRole::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '_' . $suffix++;
        }

        $role = ClinicRole::create([
            'name' => trim($validated['name']),
            'slug' => $slug,
            'description' => isset($validated['description']) && trim($validated['description']) !== ''
                ? trim($validated['description'])
                : null,
            'permissions' => array_values(array_unique($validated['permissions'])),
            'is_system' => false,
        ]);

        return response()->json([
            'role' => $this->serializeRole($role->loadCount('users')),
            'message' => 'نقش جدید با موفقیت ایجاد شد.',
        ], 201);
    }

    public function update(Request $request, ClinicRole $role): JsonResponse
    {
        $this->ensureDoctor($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'permissions' => ['required', 'array', 'min:1'],
            'permissions.*' => ['required', 'string', Rule::in(ClinicRole::ALL_SECTIONS)],
        ]);

        $permissions = $role->is_system && $role->slug === 'doctor'
            ? ClinicRole::ALL_SECTIONS
            : array_values(array_unique($validated['permissions']));

        $role->update([
            'name' => trim($validated['name']),
            'description' => isset($validated['description']) && trim($validated['description']) !== ''
                ? trim($validated['description'])
                : null,
            'permissions' => $permissions,
        ]);

        return response()->json([
            'role' => $this->serializeRole($role->fresh()->loadCount('users')),
            'message' => 'نقش و سطح دسترسی به‌روزرسانی شد.',
        ]);
    }

    public function destroy(Request $request, ClinicRole $role): JsonResponse
    {
        $this->ensureDoctor($request);

        if ($role->is_system) {
            return response()->json(['message' => 'امکان حذف نقش سیستمی وجود ندارد.'], 422);
        }

        if ($role->users()->exists()) {
            return response()->json([
                'message' => 'این نقش به یک یا چند کاربر اختصاص داده شده است. ابتدا نقش کاربران را تغییر دهید.',
            ], 422);
        }

        $role->delete();

        return response()->json(['message' => 'نقش با موفقیت حذف شد.']);
    }
}
