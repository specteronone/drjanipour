<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClinicTemplate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ClinicTemplateController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        ClinicTemplate::ensureSeeded();

        $query = ClinicTemplate::query()
            ->orderBy('type')
            ->orderBy('sort_order')
            ->orderBy('id');

        if ($type = $request->query('type')) {
            if (! in_array($type, ClinicTemplate::TYPES, true)) {
                return response()->json(['message' => 'نوع قالب نامعتبر است.'], 422);
            }
            $query->where('type', $type);
        }

        return response()->json([
            'templates' => $query->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'type' => ['required', Rule::in(ClinicTemplate::TYPES)],
            'title' => ['required', 'string', 'max:255'],
            'hint' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $nextOrder = ((int) ClinicTemplate::where('type', $validated['type'])->max('sort_order')) + 1;

        $template = ClinicTemplate::create([
            'type' => $validated['type'],
            'title' => $validated['title'],
            'hint' => $validated['hint'] ?? null,
            'sort_order' => $nextOrder,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return response()->json(['template' => $template], 201);
    }

    public function update(Request $request, ClinicTemplate $template): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'hint' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $template->update($validated);

        return response()->json(['template' => $template->fresh()]);
    }

    public function destroy(ClinicTemplate $template): JsonResponse
    {
        $template->delete();

        return response()->json(['message' => 'مورد پیش‌فرض حذف شد.']);
    }
}
