<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
            ],
            'app_version' => config('app.version'),
            // Props globali per tutte le pagine
            'owned' => fn () => $request->user()
                ? $request->user()->ownedProductLists
                : [],
            'shared' => fn () => $request->user()
                ? $request->user()->sharedProductLists
                : [],
            'pending_invitations_count' => fn () => $request->user()?->invitedProductLists()->count() ?? 0,
            // Per rivolgersi all'utente al singolare o al plurale
            'active_list_is_shared' => function () use ($request): bool {
                $user = $request->user();

                return (bool) $user?->resolveActiveProductList($request->session()->get('active_list_id'))?->isSharedWithOthers($user);
            },
            'active_list' => function () use ($request) {
                if (! $request->user()) {
                    return null;
                }

                $sessionListId = $request->session()->get('active_list_id');
                $active = $request->user()->resolveActiveProductList($sessionListId);

                // Riallinea la sessione se active_list_id manca o non è più accessibile
                if ($active && $active->id !== $sessionListId) {
                    $request->session()->put('active_list_id', $active->id);
                }

                return $active;
            },
        ];
    }
}
