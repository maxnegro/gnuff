<?php

namespace Tests\Feature;

use App\Models\ProductList;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

class ProductListInvitationTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private User $guest;

    private ProductList $productList;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create();
        $this->guest = User::factory()->create(['email' => 'ospite@example.com']);
        $this->productList = ProductList::factory()->create(['owner_id' => $this->owner->id]);
    }

    public function test_invited_user_sees_the_invitation_but_has_no_access_yet(): void
    {
        $this->invite('Ospite@Example.com')->assertSessionHasNoErrors();

        $this->assertFalse($this->guest->canAccessProductList($this->productList->id));
        $this->actingAs($this->guest)->get('/lists')->assertInertia(fn (AssertableInertia $page) => $page
            ->where('pending_invitations_count', 1)
            ->where('invitations.0.list_id', $this->productList->id)
            ->where('invitations.0.owner_name', $this->owner->name));
        $this->getJson("/api/ratings?list_id={$this->productList->id}")->assertForbidden();
    }

    public function test_accepting_grants_access_and_consumes_the_invitation(): void
    {
        $this->invite('ospite@example.com');

        $this->actingAs($this->guest)->post("/lists/{$this->productList->id}/accept")->assertRedirect();

        $this->assertTrue($this->guest->fresh()->canAccessProductList($this->productList->id));
        $this->assertDatabaseEmpty('product_list_invitations');
    }

    public function test_declining_removes_the_invitation_without_granting_access(): void
    {
        $this->invite('ospite@example.com');

        $this->actingAs($this->guest)->post("/lists/{$this->productList->id}/decline")->assertRedirect();
        $this->post("/lists/{$this->productList->id}/accept")->assertForbidden();

        $this->assertFalse($this->guest->fresh()->canAccessProductList($this->productList->id));
    }

    public function test_invitation_of_another_user_cannot_be_used(): void
    {
        $this->invite('ospite@example.com');

        $this->actingAs(User::factory()->create())
            ->post("/lists/{$this->productList->id}/accept")
            ->assertForbidden();

        $this->assertDatabaseCount('product_list_invitations', 1);
    }

    public function test_invalid_invitations_are_rejected(): void
    {
        $this->invite('nessuno@example.com')->assertSessionHasErrors(['email' => 'Utente non trovato']);
        $this->invite($this->owner->email)->assertSessionHasErrors(['email' => 'L\'utente fa già parte della lista']);

        $this->invite('ospite@example.com');
        $this->invite('ospite@example.com')->assertSessionHasErrors(['email' => 'L\'utente è già stato invitato']);
    }

    public function test_only_the_owner_can_invite(): void
    {
        $this->productList->users()->attach($this->guest);

        $this->actingAs($this->guest)
            ->post("/lists/{$this->productList->id}/invite", ['email' => User::factory()->create()->email])
            ->assertForbidden();
    }

    /**
     * @return TestResponse<Response>
     */
    private function invite(string $email): TestResponse
    {
        return $this->actingAs($this->owner)->post("/lists/{$this->productList->id}/invite", ['email' => $email]);
    }
}
