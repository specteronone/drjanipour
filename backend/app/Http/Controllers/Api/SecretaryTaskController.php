<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SecretaryTask;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SecretaryTaskController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = SecretaryTask::query()
            ->with(['patient:id,first_name,last_name,file_number,surgery_date', 'assignee:id,name']);

        if ($request->has('is_done')) {
            $query->where('is_done', filter_var($request->query('is_done'), FILTER_VALIDATE_BOOLEAN));
        }

        if ($category = $request->query('category')) {
            $query->where('category', $category);
        }

        if ($patientId = $request->query('patient_id')) {
            $query->where('patient_id', $patientId);
        }

        $tasks = $query->orderedForClinic()->get();

        return response()->json(['tasks' => $tasks]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'patient_id' => ['nullable', 'exists:patients,id'],
            'title' => ['required', 'string', 'max:255'],
            'category' => ['sometimes', Rule::in(['consultation', 'documents', 'hospital', 'education', 'ten_day_call', 'post_op', 'general'])],
            'due_date' => ['nullable', 'date'],
            'priority' => ['sometimes', Rule::in(['low', 'medium', 'high', 'urgent'])],
            'notes' => ['nullable', 'string'],
        ]);

        $task = SecretaryTask::create([
            ...$validated,
            'assigned_to' => $request->user()?->id,
        ]);

        return response()->json([
            'task' => $task->load(['patient:id,first_name,last_name,file_number,surgery_date', 'assignee:id,name']),
        ], 201);
    }

    public function update(Request $request, SecretaryTask $task): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'category' => ['sometimes', Rule::in(['consultation', 'documents', 'hospital', 'education', 'ten_day_call', 'post_op', 'general'])],
            'due_date' => ['nullable', 'date'],
            'priority' => ['sometimes', Rule::in(['low', 'medium', 'high', 'urgent'])],
            'is_done' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string'],
        ]);

        if (array_key_exists('is_done', $validated)) {
            $validated['done_at'] = $validated['is_done'] ? now() : null;
        }

        $task->update($validated);

        return response()->json([
            'task' => $task->fresh()->load(['patient:id,first_name,last_name,file_number,surgery_date', 'assignee:id,name']),
        ]);
    }

    public function destroy(SecretaryTask $task): JsonResponse
    {
        $task->delete();

        return response()->json(['message' => 'وظیفه حذف شد.']);
    }
}
