<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProductLookupTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_without_name_on_openfoodfacts_is_returned_but_not_saved(): void
    {
        $this->fakeOpenFoodFacts(['code' => '8000000000101']);

        $this->actingAs(User::factory()->create())
            ->getJson('/product/8000000000101')
            ->assertOk()
            ->assertJsonPath('product.barcode', '8000000000101')
            ->assertJsonPath('product.name', null);

        $this->assertDatabaseMissing('products', ['barcode' => '8000000000101']);
    }

    public function test_complete_local_product_does_not_call_openfoodfacts(): void
    {
        Http::fake();
        $product = Product::factory()->create(['image_url' => '/storage/products/a.jpg']);

        $this->actingAs(User::factory()->create())
            ->getJson("/product/{$product->barcode}")
            ->assertOk()
            ->assertJsonPath('product.name', $product->name);

        Http::assertNothingSent();
    }

    public function test_missing_image_of_existing_product_is_filled_from_openfoodfacts(): void
    {
        Storage::fake('public');
        $product = Product::factory()->create(['image_url' => null]);
        $this->fakeOpenFoodFacts(['product_name' => 'Altro', 'image_url' => 'https://images.example.com/a.png']);

        $this->actingAs(User::factory()->create())->getJson("/product/{$product->barcode}")->assertOk();

        $this->assertStringContainsString('/storage/products/', (string) $product->fresh()?->image_url);
    }

    /**
     * @param  array<string, string>  $product
     */
    private function fakeOpenFoodFacts(array $product): void
    {
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

        Http::fake([
            '*/product/*' => Http::response(['status' => 'success', 'product' => $product]),
            'images.example.com/*' => Http::response($png, 200, ['Content-Type' => 'image/png']),
        ]);
    }
}
