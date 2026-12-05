<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClinicRole;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    private function ensureDoctor(Request $request): void
    {
        if ($request->user()?->role !== 'doctor') {
            abort(403, 'فقط پزشک مجاز به مدیریت کاربران و سطوح دسترسی است.');
        }
    }

    public function index(Request $request): JsonResponse
    {
        $this->ensureDoctor($request);

        $users = User::with('clinicRole')->orderBy('id')->get()
            ->map(fn (User $u) => $u->toApiArray());

        return response()->json(['users' => $users]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->ensureDoctor($request);

        $validated = $request->validate([
            'first_name' => ['required_without:name', 'nullable', 'string', 'max:80'],
            'last_name' => ['required_without:name', 'nullable', 'string', 'max:80'],
            'name' => ['required_without:first_name', 'nullable', 'string', 'max:160'],
            'username' => ['required', 'string', 'max:64', 'regex:/^[A-Za-z0-9._-]+$/', 'unique:users,username'],
            'phone' => ['nullable', 'string', 'max:24'],
            'password' => ['required', 'string', 'min:6'],
            'role_id' => ['required_without:role', 'nullable', 'integer', 'exists:clinic_roles,id'],
            'role' => ['required_without:role_id', 'nullable', Rule::in(['doctor', 'staff'])],
            'title' => ['nullable', 'string', 'max:120'],
        ]);

        $clinicRole = ! empty($validated['role_id'])
            ? ClinicRole::findOrFail($validated['role_id'])
            : ClinicRole::where('slug', $validated['role'] ?? 'staff')->firstOrFail();

        $username = strtolower(trim($validated['username']));
        $email = $username . '@drjanipour.local';
        $suffix = 1;
        while (User::where('email', $email)->exists()) {
            $email = $username . '_' . $suffix++ . '@drjanipour.local';
        }

        if (! empty($validated['first_name'])) {
            $firstName = trim($validated['first_name']);
            $lastName = trim((string) ($validated['last_name'] ?? ''));
        } else {
            $parts = preg_split('/\s+/u', trim((string) $validated['name']), 2);
            $firstName = $parts[0] ?? '';
            $lastName = $parts[1] ?? '';
        }
        $phone = isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null;

        $user = User::create([
            'name' => trim($firstName . ' ' . $lastName),
            'first_name' => $firstName,
            'last_name' => $lastName,
            'username' => $username,
            'phone' => $phone,
            'email' => $email,
            'password' => Hash::make($validated['password']),
            'role' => $clinicRole->slug === 'doctor' ? 'doctor' : 'staff',
            'role_id' => $clinicRole->id,
            'title' => isset($validated['title']) && trim($validated['title']) !== '' ? trim($validated['title']) : null,
        ]);

        return response()->json([
            'user' => $user->toApiArray(),
            'message' => 'کاربر جدید با موفقیت ایجاد شد.',
        ], 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $this->ensureDoctor($request);

        $validated = $request->validate([
            'first_name' => ['required_without:name', 'nullable', 'string', 'max:80'],
            'last_name' => ['required_without:name', 'nullable', 'string', 'max:80'],
            'name' => ['required_without:first_name', 'nullable', 'string', 'max:160'],
            'username' => [
                'required',
                'string',
                'max:64',
                'regex:/^[A-Za-z0-9._-]+$/',
                Rule::unique('users', 'username')->ignore($user->id),
            ],
            'phone' => ['nullable', 'string', 'max:24'],
            'password' => ['nullable', 'string', 'min:6'],
            'role_id' => ['required_without:role', 'nullable', 'integer', 'exists:clinic_roles,id'],
            'role' => ['required_without:role_id', 'nullable', Rule::in(['doctor', 'staff'])],
            'title' => ['nullable', 'string', 'max:120'],
        ]);

        $clinicRole = ! empty($validated['role_id'])
            ? ClinicRole::findOrFail($validated['role_id'])
            : ClinicRole::where('slug', $validated['role'] ?? 'staff')->firstOrFail();

        if (! empty($validated['first_name'])) {
            $firstName = trim($validated['first_name']);
            $lastName = trim((string) ($validated['last_name'] ?? ''));
        } else {
            $parts = preg_split('/\s+/u', trim((string) $validated['name']), 2);
            $firstName = $parts[0] ?? '';
            $lastName = $parts[1] ?? '';
        }
        $phone = isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null;

        $payload = [
            'name' => trim($firstName . ' ' . $lastName),
            'first_name' => $firstName,
            'last_name' => $lastName,
            'username' => strtolower(trim($validated['username'])),
            'phone' => $phone,
            'role' => $clinicRole->slug === 'doctor' ? 'doctor' : 'staff',
            'role_id' => $clinicRole->id,
            'title' => isset($validated['title']) && trim($validated['title']) !== ''
                ? trim($validated['title'])
                : null,
        ];

        if (! empty($validated['password'])) {
            $payload['password'] = Hash::make($validated['password']);
        }

        $user->update($payload);

        return response()->json([
            'user' => $user->fresh()->toApiArray(),
            'message' => 'اطلاعات کاربر به‌روزرسانی شد.',
        ]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        $this->ensureDoctor($request);

        if ($request->user()->id === $user->id) {
            return response()->json(['message' => 'امکان حذف حساب کاربری فعلی خودتان وجود ندارد.'], 422);
        }

        $user->delete();

        return response()->json(['message' => 'کاربر با موفقیت حذف شد.']);
    }
}
