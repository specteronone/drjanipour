<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private function serializeUser(User $user): array
    {
        return $user->toApiArray();
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'username' => ['nullable', 'string'],
            'email' => ['nullable', 'string'],
            'password' => ['required', 'string'],
        ]);

        $loginInput = trim((string) ($validated['username'] ?? $validated['email'] ?? ''));

        if ($loginInput === '') {
            throw ValidationException::withMessages([
                'username' => ['لطفاً نام کاربری را وارد کنید.'],
            ]);
        }

        $user = User::where('username', $loginInput)
            ->orWhere('email', $loginInput)
            ->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'username' => ['نام کاربری یا رمز عبور نامعتبر است.'],
            ]);
        }

        $token = $user->createToken('clinic-portal')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->serializeUser($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->serializeUser($request->user()),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'خروج با موفقیت انجام شد.']);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $request->user();

        if (! Hash::check($validated['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['رمز عبور فعلی صحیح نیست.'],
            ]);
        }

        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        // Revoke all other active sessions/tokens on password change
        $currentTokenId = $user->currentAccessToken()?->id;
        $user->tokens()
            ->when($currentTokenId, fn ($q) => $q->where('id', '!=', $currentTokenId))
            ->delete();

        return response()->json(['message' => 'رمز عبور با موفقیت تغییر یافت.']);
    }

    public function updatePreferences(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'theme' => ['nullable', Rule::in(['dark', 'light'])],
            'accent' => ['nullable', Rule::in(['blue', 'gold', 'neutral', 'indigo', 'teal', 'rose'])],
        ]);

        $user = $request->user();
        $payload = [];

        if (isset($validated['theme'])) {
            $payload['theme'] = $validated['theme'];
        }
        if (isset($validated['accent'])) {
            $payload['accent'] = $validated['accent'];
        }

        if (! empty($payload)) {
            $user->update($payload);
        }

        return response()->json([
            'user' => $user->fresh()->toApiArray(),
        ]);
    }
}
