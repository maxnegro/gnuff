<?php

namespace App\Http\Controllers;

use App\Models\Rating;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = Auth::user();
        $active_list = $user->resolveActiveProductList(
            $request->integer('active_list_id') ?: $request->session()->get('active_list_id')
        );

        // Recupera le valutazioni filtrate per la lista attiva (se presente)
        $ratings = collect();
        if ($active_list) {
            $ratings = Rating::with(['product', 'productList'])
                ->where('product_list_id', $active_list->id)
                ->orderByDesc('updated_at')
                ->take(10)
                ->get();
        }

        return Inertia::render('Dashboard', [
            'ratings' => $ratings,
            'active_list' => $active_list,
            'owned' => $user->ownedProductLists,
            'shared' => $user->sharedProductLists,
        ]);
    }
}
