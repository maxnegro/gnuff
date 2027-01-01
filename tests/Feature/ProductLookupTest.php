<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Rating;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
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

    /**
     * @param  array<string, string>  $offProduct
     */
    #[DataProvider('openFoodFactsNames')]
    public function test_new_product_is_saved_with_name_and_first_brand(array $offProduct, string $expectedName): void
    {
        $this->fakeOpenFoodFacts($offProduct);

        $this->actingAs(User::factory()->create())
            ->getJson('/product/8000000000101')
            ->assertOk()
            ->assertJsonPath('product.name', $expectedName);

        $this->assertDatabaseHas('products', ['barcode' => '8000000000101', 'name' => $expectedName]);
        Http::assertSent(fn (Request $request): bool => in_array('brands', explode(',', $request['fields'] ?? ''), true));
    }

    /**
     * @return array<string, array{array<string, string>, string}>
     */
    public static function openFoodFactsNames(): array
    {
        return [
            'several brands' => [['product_name' => 'Brioches', 'brands' => 'Senza Peccato, Zero+4'], 'Brioches – Senza Peccato'],
            'missing brand' => [['product_name' => 'Brioches'], 'Brioches'],
            'empty brand' => [['product_name' => 'Brioches', 'brands' => ''], 'Brioches'],
            'brand already in the name' => [['product_name' => 'Brioches SENZA PECCATO', 'brands' => 'Senza Peccato'], 'Brioches SENZA PECCATO'],
        ];
    }

    public function test_product_unknown_to_openfoodfacts_is_reported_as_not_found(): void
    {
        Http::fake(['*/product/*' => Http::response([
            'status' => 'failure',
            'result' => ['id' => 'product_not_found'],
        ], 404)]);

        $this->actingAs(User::factory()->create())
            ->getJson('/product/8000000000101')
            ->assertOk()
            ->assertJsonPath('not_found', true)
            ->assertJsonPath('product.barcode', '8000000000101')
            ->assertJsonPath('product.name', null);
    }

    public function test_unexpected_404_from_openfoodfacts_is_reported_as_an_error(): void
    {
        Http::fake(['*/product/*' => Http::response('<h1>Not Found</h1>', 404)]);

        $this->actingAs(User::factory()->create())
            ->getJson('/product/8000000000101')
            ->assertStatus(502);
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

    public function test_rated_product_includes_author_and_date_of_the_rating(): void
    {
        $this->travelTo('2026-12-12 10:00:00');
        $user = User::factory()->create();
        $product = Product::factory()->create(['image_url' => '/storage/products/a.jpg']);
        $rating = Rating::create([
            'product_list_id' => $user->ownedProductLists()->firstOrFail()->id,
            'product_id' => $product->id,
            'rating' => 'gnuf',
            'author_name' => 'Marco',
        ]);

        $this->actingAs($user)->getJson("/product/{$product->barcode}")
            ->assertOk()
            ->assertJsonPath('rating', 'gnuf')
            ->assertJsonPath('rating_id', $rating->id)
            ->assertJsonPath('author_name', 'Marco')
            ->assertJsonPath('rated_at', '2026-12-12T10:00:00.000000Z');
    }

    public function test_unrated_product_has_no_author_or_date(): void
    {
        $product = Product::factory()->create(['image_url' => '/storage/products/a.jpg']);

        $this->actingAs(User::factory()->create())->getJson("/product/{$product->barcode}")
            ->assertOk()
            ->assertJsonPath('rating', null)
            ->assertJsonPath('author_name', null)
            ->assertJsonPath('rated_at', null);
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
