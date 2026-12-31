<?php

namespace App\Services;

use GuzzleHttp\Psr7\Uri;
use GuzzleHttp\Psr7\UriResolver;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class ProductImageCacheService
{
    private const int MAX_REDIRECTS = 3;

    private const int MAX_IMAGE_BYTES = 10 * 1024 * 1024;

    public function __construct(private RemoteHostResolver $hostResolver) {}

    public function isLocalStorageUrl(?string $url): bool
    {
        if (! $url) {
            return false;
        }

        if (str_starts_with($url, '/storage/')) {
            return true;
        }

        if (! filter_var($url, FILTER_VALIDATE_URL)) {
            return false;
        }

        $path = parse_url($url, PHP_URL_PATH);

        return is_string($path) && str_starts_with($path, '/storage/');
    }

    public function toStoragePath(?string $url): ?string
    {
        if (! $this->isLocalStorageUrl($url)) {
            return null;
        }

        if (str_starts_with((string) $url, '/storage/')) {
            return (string) $url;
        }

        $path = parse_url((string) $url, PHP_URL_PATH);

        return is_string($path) ? $path : null;
    }

    public function cacheRemoteImage(?string $remoteUrl, string $barcode): ?string
    {
        if (! $remoteUrl) {
            return null;
        }

        // Già locale: non fare round-trip esterno.
        if ($this->isLocalStorageUrl($remoteUrl)) {
            return $this->toStoragePath($remoteUrl);
        }

        foreach ($this->possibleExtensions($remoteUrl) as $extension) {
            $path = $this->buildStoragePath($barcode, $remoteUrl, $extension);

            if (Storage::disk('public')->exists($path)) {
                return Storage::disk('public')->url($path);
            }
        }

        try {
            $response = $this->fetchPublicUrl($remoteUrl);
        } catch (\Throwable $e) {
            Log::warning('Remote image cache request failed.', [
                'barcode' => $barcode,
                'url' => $remoteUrl,
                'exception' => $e,
            ]);

            return null;
        }

        if ($response === null) {
            Log::warning('Remote image URL rejected: host is not public.', [
                'barcode' => $barcode,
                'url' => $remoteUrl,
            ]);

            return null;
        }

        if (! $response->successful()) {
            Log::warning('Remote image cache request returned non-success status.', [
                'barcode' => $barcode,
                'url' => $remoteUrl,
                'http_status' => $response->status(),
            ]);

            return null;
        }

        $body = $response->body();
        if ($body === '' || strlen($body) > self::MAX_IMAGE_BYTES) {
            Log::debug('Remote image cache response body is empty or too large.', [
                'barcode' => $barcode,
                'url' => $remoteUrl,
            ]);

            return null;
        }

        // Evita di salvare payload non immagine (es. HTML di errore) con estensione jpg/png.
        if (@getimagesizefromstring($body) === false) {
            Log::debug('Remote image cache response is not a valid image payload.', [
                'barcode' => $barcode,
                'url' => $remoteUrl,
            ]);

            return null;
        }

        $contentType = strtolower((string) $response->header('Content-Type'));
        if ($this->isClearlyNotImage($contentType)) {
            Log::debug('Remote image cache content-type is clearly not an image.', [
                'barcode' => $barcode,
                'url' => $remoteUrl,
                'content_type' => $contentType,
            ]);

            return null;
        }

        $extension = $this->guessExtension($remoteUrl, $contentType);
        $path = $this->buildStoragePath($barcode, $remoteUrl, $extension);

        Storage::disk('public')->put($path, $body);

        return Storage::disk('public')->url($path);
    }

    /**
     * Scarica un URL impedendo richieste verso la rete interna (SSRF): ogni hop
     * viene verificato e la connessione è vincolata all'IP controllato.
     */
    private function fetchPublicUrl(string $url): ?Response
    {
        for ($hop = 0; $hop <= self::MAX_REDIRECTS; $hop++) {
            $uri = new Uri($url);

            if (! in_array($uri->getScheme(), ['http', 'https'], true)) {
                return null;
            }

            $ip = $this->hostResolver->resolvePublicIp($uri->getHost());

            if ($ip === null) {
                return null;
            }

            $port = $uri->getPort() ?? ($uri->getScheme() === 'https' ? 443 : 80);
            $response = Http::timeout((int) config('openfoodfacts.image_timeout_seconds', 10))
                ->withHeaders([
                    'Accept' => 'image/*,*/*;q=0.8',
                    'User-Agent' => 'GnuffApp Image Cache/1.0',
                ])
                ->withOptions([
                    'allow_redirects' => false,
                    'proxy' => '',
                    'progress' => function (int $total, int $downloaded): void {
                        if (max($total, $downloaded) > self::MAX_IMAGE_BYTES) {
                            throw new RuntimeException('Remote image exceeds the maximum allowed size.');
                        }
                    },
                    'curl' => [
                        CURLOPT_RESOLVE => ["{$uri->getHost()}:{$port}:{$ip}"],
                    ],
                ])
                ->get($url);

            if (! $response->redirect()) {
                return $response;
            }

            $url = (string) UriResolver::resolve($uri, new Uri($response->header('Location')));
        }

        return null;
    }

    private function buildStoragePath(string $barcode, string $remoteUrl, string $extension): string
    {
        $treeHash = sha1($barcode);
        $levelOne = substr($treeHash, 0, 2);
        $levelTwo = substr($treeHash, 2, 2);
        $fileHash = substr(sha1($remoteUrl), 0, 16);

        return "products/{$levelOne}/{$levelTwo}/{$barcode}-{$fileHash}.{$extension}";
    }

    private function isClearlyNotImage(string $contentType): bool
    {
        if ($contentType === '') {
            return false;
        }

        if (str_starts_with($contentType, 'image/')) {
            return false;
        }

        return str_starts_with($contentType, 'text/')
            || str_contains($contentType, 'application/json')
            || str_contains($contentType, 'application/xml')
            || str_contains($contentType, 'text/html');
    }

    private function extensionFromUrl(string $url): string
    {
        $path = parse_url($url, PHP_URL_PATH) ?: '';
        $extension = strtolower(pathinfo($path, PATHINFO_EXTENSION));

        return in_array($extension, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)
            ? ($extension === 'jpeg' ? 'jpg' : $extension)
            : 'jpg';
    }

    /**
     * @return list<string>
     */
    private function possibleExtensions(string $url): array
    {
        return array_values(array_unique(array_merge(
            [$this->extensionFromUrl($url)],
            ['jpg', 'png', 'webp', 'gif']
        )));
    }

    private function guessExtension(string $url, string $contentType): string
    {
        if (str_contains($contentType, 'image/jpeg')) {
            return 'jpg';
        }

        if (str_contains($contentType, 'image/png')) {
            return 'png';
        }

        if (str_contains($contentType, 'image/webp')) {
            return 'webp';
        }

        if (str_contains($contentType, 'image/gif')) {
            return 'gif';
        }

        return $this->extensionFromUrl($url);
    }
}
