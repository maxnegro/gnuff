<?php

namespace App\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

abstract class Controller
{
    use AuthorizesRequests;

    private ?string $requestId = null;

    protected function getRequestId(): string
    {
        if ($this->requestId) {
            return $this->requestId;
        }

        $incoming = request()->headers->get('X-Request-Id');
        $this->requestId = is_string($incoming) && preg_match('/\A[\w-]{1,64}\z/', $incoming)
            ? $incoming
            : (string) str()->uuid();

        return $this->requestId;
    }

    /**
     * @param  array<string, mixed>  $details
     */
    protected function errorResponse(string $code, string $message, int $status, array $details = []): JsonResponse
    {
        return response()->json([
            'success' => false,
            'code' => $code,
            'message' => $message,
            // Compatibilità con frontend esistente che legge e.response.data.error
            'error' => $message,
            'request_id' => $this->getRequestId(),
            'details' => $details,
        ], $status);
    }

    protected function perPage(Request $request, int $default): int
    {
        return min(max($request->integer('per_page', $default), 1), 100);
    }
}
