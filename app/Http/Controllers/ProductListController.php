<?php

namespace App\Http\Controllers;

use App\Models\ProductList;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class ProductListController extends Controller
{
    // API: restituisce lista attiva e tutte le liste dell'utente
    public function activeAndAll(Request $request): JsonResponse
    {
        try {
            $user = Auth::user();
            $all = $user->accessibleProductLists();
            $active = $user->resolveActiveProductList();

            // Aggiorna la sessione se necessario
            if ($active) {
                $request->session()->put('active_list_id', $active->id);
            }

            return response()->json([
                'active' => $active,
                'all' => $all,
            ]);
        } catch (\Throwable $e) {
            Log::error('Unhandled exception during product lists active-and-all flow.', [
                'request_id' => $this->getRequestId(),
                'user_id' => Auth::id(),
                'exception' => $e,
            ]);

            return $this->errorResponse(
                'LISTS_FETCH_FAILED',
                'Errore interno durante il recupero delle liste.',
                500
            );
        }
    }

    // Imposta la lista attiva nella sessione
    public function setActive(Request $request, ProductList $productList): RedirectResponse
    {
        $this->authorize('view', $productList);

        $user = Auth::user();
        $request->session()->put('active_list_id', $productList->id);
        // Persisti la selezione anche dopo il logout
        $user->selected_list_id = $productList->id;
        $user->save();

        return redirect()->back()->with('success', 'Lista attiva aggiornata');
    }

    public function index(): InertiaResponse
    {
        $user = Auth::user();
        $owned = $user->ownedProductLists()->with(['users:id,name', 'invitedUsers:id,email'])->withCount('products')->get();
        $shared = $user->sharedProductLists()->with(['users:id,name'])->withCount('products')->get();
        $active = $user->resolveActiveProductList();
        $invitations = $user->invitedProductLists()->with('owner:id,name')->get()
            ->map(fn (ProductList $list): array => [
                'list_id' => $list->id,
                'list_name' => $list->name,
                'owner_name' => $list->owner?->name,
            ]);

        return Inertia::render('ProductList/Index', [
            'owned' => $owned,
            'shared' => $shared,
            'active_list' => $active,
            'invitations' => $invitations,
            'user' => $user,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate(['name' => 'required|string|max:255']);
        $list = ProductList::create([
            'name' => $request->name,
            'owner_id' => Auth::id(),
        ]);
        $list->users()->attach(Auth::id());

        return redirect()->back();
    }

    public function update(Request $request, ProductList $productList): RedirectResponse
    {
        $this->authorize('update', $productList);
        $request->validate(['name' => 'required|string|max:255']);
        $productList->update(['name' => $request->name]);

        return redirect()->back();
    }

    public function destroy(ProductList $productList): RedirectResponse
    {
        $this->authorize('delete', $productList);
        $productList->delete();

        return redirect()->back();
    }

    public function invite(Request $request, ProductList $productList): RedirectResponse
    {
        $this->authorize('update', $productList);
        $request->validate(['email' => 'required|string|email']);

        $user = User::where('email', $request->string('email')->lower())->first();

        $error = match (true) {
            ! $user => 'Utente non trovato',
            $user->canAccessProductList($productList->id) => 'L\'utente fa già parte della lista',
            $productList->invitedUsers()->whereKey($user->id)->exists() => 'L\'utente è già stato invitato',
            default => null,
        };

        if ($error !== null) {
            return redirect()->back()->withErrors(['email' => $error]);
        }

        $productList->invitedUsers()->syncWithoutDetaching([$user->id]);

        return redirect()->back();
    }

    public function withdrawInvite(ProductList $productList, User $user): RedirectResponse
    {
        $this->authorize('update', $productList);

        // Se nel frattempo l'invitato ha risposto non c'è nulla da ritirare: la pagina ricaricata lo mostra
        $productList->invitedUsers()->detach([$user->id]);

        return redirect()->back();
    }

    /**
     * Rimuove un membro, oppure fa uscire dalla lista l'utente corrente.
     */
    public function removeMember(ProductList $productList, User $user): RedirectResponse
    {
        $this->authorize('removeMember', [$productList, $user]);
        $productList->users()->detach([$user->id]);

        return redirect()->back();
    }

    public function acceptInvite(ProductList $productList): RedirectResponse
    {
        DB::transaction(function () use ($productList): void {
            $this->consumeInvitation($productList);
            $productList->users()->syncWithoutDetaching([Auth::id()]);
        });

        return redirect()->back();
    }

    public function declineInvite(ProductList $productList): RedirectResponse
    {
        $this->consumeInvitation($productList);

        return redirect()->back();
    }

    /**
     * Elimina l'invito dell'utente corrente, o risponde 403 se non è stato invitato.
     */
    private function consumeInvitation(ProductList $productList): void
    {
        abort_unless($productList->invitedUsers()->detach([Auth::id()]) > 0, 403, 'Nessun invito per questa lista');
    }
}
