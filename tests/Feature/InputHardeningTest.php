<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use App\Services\RemoteHostResolver;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class InputHardeningTest extends TestCase
{
    use RefreshDatabase;

    #[DataProvider('nonPublicHosts')]
    public function test_resolver_rejects_non_public_hosts(string $host): void
    {
        $this->assertNull((new RemoteHostResolver)->resolvePublicIp($host));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function nonPublicHosts(): array
    {
        return [
            'loopback' => ['127.0.0.1'],
            'private' => ['192.168.1.1'],
            'link local' => ['169.254.169.254'],
            'carrier grade nat' => ['100.64.0.1'],
            'ipv6 loopback' => ['[::1]'],
            'localhost' => ['localhost'],
        ];
    }

    public function test_image_url_on_internal_host_is_rejected_without_request(): void
    {
        Http::fake();
        $this->mock(RemoteHostResolver::class)->shouldReceive('resolvePublicIp')->andReturnNull();

        $this->actingAs(User::factory()->create())
            ->postJson('/product', ['barcode' => '123', 'name' => 'x', 'image_url' => 'http://intranet/a.png'])
            ->assertUnprocessable()
            ->assertJsonPath('code', 'IMAGE_CACHE_FAILED');

        Http::assertNothingSent();
    }

    public function test_redirect_to_internal_host_is_not_followed(): void
    {
        Http::fake(['public.example/*' => Http::response('', 302, ['Location' => 'http://intranet/a.png'])]);
        $resolver = $this->mock(RemoteHostResolver::class);
        $resolver->shouldReceive('resolvePublicIp')->with('public.example')->andReturn('93.184.215.14');
        $resolver->shouldReceive('resolvePublicIp')->with('intranet')->andReturnNull();

        $this->actingAs(User::factory()->create())
            ->postJson('/product', ['barcode' => '123', 'name' => 'x', 'image_url' => 'http://public.example/a.png'])
            ->assertUnprocessable();

        Http::assertSentCount(1);
    }

    public function test_barcode_cannot_contain_path_segments(): void
    {
        $this->actingAs(User::factory()->create());

        $this->postJson('/product', ['barcode' => '../../evil', 'name' => 'x'])->assertJsonValidationErrors('barcode');
        $this->postJson('/rate', ['barcode' => '../../evil', 'value' => 'ok'])->assertJsonValidationErrors('barcode');
        $this->getJson('/product/a.b')->assertNotFound();
    }

    public function test_products_cannot_be_deleted_over_http(): void
    {
        $product = Product::factory()->create();

        $this->actingAs(User::factory()->create())
            ->deleteJson("/product/{$product->id}")
            ->assertMethodNotAllowed();

        $this->assertModelExists($product);
    }

    public function test_per_page_is_capped(): void
    {
        $this->actingAs(User::factory()->create())
            ->getJson('/api/products?per_page=1000000')
            ->assertJsonPath('per_page', 100);
    }

    public function test_image_with_huge_declared_dimensions_is_rejected(): void
    {
        Storage::fake('public');
        $header = pack('N', 13).'IHDR'.pack('NN', 50000, 50000)."\x08\x02\x00\x00\x00";
        $png = "\x89PNG\r\n\x1a\n".$header.pack('N', crc32(substr($header, 4)));

        $this->actingAs(User::factory()->create())
            ->postJson('/product/123/image', ['image_base64' => 'data:image/png;base64,'.base64_encode($png)])
            ->assertJsonValidationErrors('image_base64');
    }
}
