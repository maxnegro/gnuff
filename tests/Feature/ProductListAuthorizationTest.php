<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductList;
use App\Models\Rating;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductListAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    private ProductList $productList;

    private Rating $rating;

    private User $outsider;

    protected function setUp(): void
    {
        parent::setUp();

        $this->productList = ProductList::factory()->create();
        $this->rating = Rating::create([
            'product_list_id' => $this->productList->id,
            'product_id' => Product::factory()->create()->id,
            'rating' => 'ok',
        ]);
        $this->outsider = User::factory()->create();
    }

    public function test_outsider_cannot_read_or_change_ratings_of_a_list(): void
    {
        $this->actingAs($this->outsider);

        $this->getJson('/api/ratings?list_id='.$this->productList->id)->assertForbidden();
        $this->getJson('/api/products?list_id='.$this->productList->id)->assertForbidden();
        $this->putJson('/api/rate/'.$this->rating->id, ['value' => 'bleah'])->assertForbidden();
        $this->deleteJson('/api/rate/'.$this->rating->id)->assertForbidden();

        $this->assertDatabaseHas('ratings', ['id' => $this->rating->id, 'rating' => 'ok']);
    }

    public function test_ratings_without_list_id_are_limited_to_own_lists(): void
    {
        $this->actingAs($this->outsider)->getJson('/api/ratings')
            ->assertOk()
            ->assertJsonPath('total', 0);
    }

    public function test_outsider_cannot_join_a_list_without_invitation(): void
    {
        $this->actingAs($this->outsider)
            ->post("/lists/{$this->productList->id}/accept")
            ->assertForbidden();

        $this->assertDatabaseMissing('product_list_user', [
            'product_list_id' => $this->productList->id,
            'user_id' => $this->outsider->id,
        ]);
    }

    public function test_removed_member_loses_access_even_with_stale_session(): void
    {
        $this->actingAs($this->outsider)
            ->withSession(['active_list_id' => $this->productList->id])
            ->getJson('/user/ratings')
            ->assertOk()
            ->assertExactJson([]);
    }

    public function test_member_can_read_and_change_ratings(): void
    {
        $member = User::factory()->create();
        $this->productList->users()->attach($member);
        $this->actingAs($member);

        $this->getJson('/api/ratings?list_id='.$this->productList->id)
            ->assertOk()
            ->assertJsonPath('total', 1);
        $this->putJson('/api/rate/'.$this->rating->id, ['value' => 'gnuf'])->assertOk();
        $this->deleteJson('/api/rate/'.$this->rating->id)->assertOk();
    }
}
