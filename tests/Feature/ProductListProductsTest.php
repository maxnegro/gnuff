<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductList;
use App\Models\Rating;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class ProductListProductsTest extends TestCase
{
    use RefreshDatabase;

    public function test_list_contains_only_products_rated_in_it(): void
    {
        $user = User::factory()->create();
        $productList = $user->ownedProductLists()->firstOrFail();
        $otherList = ProductList::factory()->create(['owner_id' => $user->id]);
        [$rated, $ratedElsewhere] = Product::factory()->count(3)->create();

        Rating::create(['product_list_id' => $productList->id, 'product_id' => $rated->id, 'rating' => 'ok']);
        Rating::create(['product_list_id' => $otherList->id, 'product_id' => $ratedElsewhere->id, 'rating' => 'ok']);

        $this->actingAs($user);

        $this->getJson("/api/products?list_id={$productList->id}")
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $rated->id);

        $this->get('/lists')->assertInertia(fn (AssertableInertia $page) => $page
            ->where('owned.0.id', $productList->id)
            ->has('owned.0.products', 1)
            ->where('owned.0.products.0.id', $rated->id));
    }
}
