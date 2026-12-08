<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSectionPermission
{
    public function handle(Request $request, Closure $next, string ...$sections): Response
    {
        $user = $request->user();
        if (! $user) {
            abort(401, 'احراز هویت الزامی است.');
        }

        if ($user->role === 'doctor') {
            return $next($request);
        }

        $permissions = $user->resolvedPermissions();
        if (array_intersect($sections, $permissions) === []) {
            abort(403, 'دسترسی شما به این بخش مجاز نیست.');
        }

        return $next($request);
    }
}
