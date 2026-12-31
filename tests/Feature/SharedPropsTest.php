<?php

namespace Tests\Feature;

use App\Models\ProductList;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SharedPropsTest extends TestCase
{
    use RefreshDatabase;

    public function test_list_page_does_not_expose_member_emails(): void
    {
        $owner = User::factory()->create();
        $member = User::factory()->create();
        $productList = ProductList::factory()->create(['owner_id' => $owner->id]);
        $productList->users()->attach([$owner->id, $member->id]);

        $this->actingAs($member)->get('/lists')
            ->assertOk()
            ->assertSee(e($owner->name), false)
            ->assertDontSee($owner->email);
    }
}
