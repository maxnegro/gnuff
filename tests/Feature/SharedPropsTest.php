<?php

namespace Tests\Feature;

use App\Models\ProductList;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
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

    public function test_active_list_is_shared_only_when_others_have_access(): void
    {
        $owner = User::factory()->create();
        $member = User::factory()->create();
        $productList = $owner->ownedProductLists()->firstOrFail();

        $this->actingAs($owner)->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page->where('active_list_is_shared', false));

        $productList->users()->attach($member->id);

        $this->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page->where('active_list_is_shared', true));
    }

    public function test_active_list_owned_by_someone_else_is_shared(): void
    {
        $owner = User::factory()->create();
        $member = User::factory()->create();
        $productList = $owner->ownedProductLists()->firstOrFail();
        $productList->users()->attach($member->id);

        $this->actingAs($member)->withSession(['active_list_id' => $productList->id])->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page->where('active_list_is_shared', true));
    }

    public function test_the_version_comes_from_the_version_file(): void
    {
        $this->actingAs(User::factory()->create())
            ->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page
                ->where('app_version', trim((string) file_get_contents(base_path('VERSION'))))
            );
    }
}
