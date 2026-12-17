<?php

namespace App\Services;

use Cloudinary\Api\Exception\ApiError;
use Cloudinary\Cloudinary;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

class CloudinaryService
{
    private ?Cloudinary $cloudinary = null;

    private string $folder;

    public function __construct()
    {
        $this->folder = trim(config('services.cloudinary.folder', 'jobbridge'), '/');
    }

    /**
     * @return array{public_id: string, version: int, secure_url: string, resource_type: string}
     */
    public function uploadCv(UploadedFile $file, int $userId): array
    {
        return $this->uploadFile($file, 'raw', $this->publicId('profile-cvs', $userId, $file->getClientOriginalName()));
    }

    /**
     * @return array{public_id: string, version: int, secure_url: string, resource_type: string}
     */
    public function uploadVideo(UploadedFile $file, int $userId): array
    {
        return $this->uploadFile($file, 'video', $this->publicId('application-videos', $userId, $file->getClientOriginalName()));
    }

    /**
     * @return array{public_id: string, version: int, secure_url: string, resource_type: string}
     */
    public function copyCv(string $sourceUrl, int $userId, ?string $filename): array
    {
        $response = Http::connectTimeout(3)
            ->timeout(20)
            ->retry(2, 100)
            ->get($sourceUrl)
            ->throw();

        $temporaryPath = tempnam(sys_get_temp_dir(), 'jobbridge-cv-');
        file_put_contents($temporaryPath, $response->body());

        try {
            return $this->uploadContents(
                $temporaryPath,
                'raw',
                $this->publicId('application-cvs', $userId, $filename ?: 'cv.pdf'),
                $filename
            );
        } finally {
            if (file_exists($temporaryPath)) {
                unlink($temporaryPath);
            }
        }
    }

    public function cvUrl(?string $publicId, ?int $version = null): ?string
    {
        return $this->assetUrl($publicId, 'raw', $version);
    }

    public function videoUrl(?string $publicId, ?int $version = null): ?string
    {
        return $this->assetUrl($publicId, 'video', $version);
    }

    public function deleteCv(?string $publicId): void
    {
        $this->delete($publicId, 'raw');
    }

    public function deleteVideo(?string $publicId): void
    {
        $this->delete($publicId, 'video');
    }

    public function download(string $url, string $filename): Response
    {
        $response = Http::connectTimeout(3)
            ->timeout(20)
            ->retry(2, 100)
            ->get($url);

        abort_unless($response->successful(), 404);

        return response($response->body(), 200, [
            'Content-Type' => $response->header('Content-Type') ?: 'application/octet-stream',
            'Content-Disposition' => 'attachment; filename="'.str_replace('"', '', $filename).'"',
            'Cache-Control' => 'no-store, private',
        ]);
    }

    /**
     * @return array{public_id: string, version: int, secure_url: string, resource_type: string}
     */
    private function uploadFile(UploadedFile $file, string $resourceType, string $publicId): array
    {
        return $this->uploadContents(
            $file->getPathname(),
            $resourceType,
            $publicId,
            $file->getClientOriginalName()
        );
    }

    /**
     * @return array{public_id: string, version: int, secure_url: string, resource_type: string}
     */
    private function uploadContents(string $filePath, string $resourceType, string $publicId, ?string $filename): array
    {
        $options = [
            'public_id' => $publicId,
            'resource_type' => $resourceType,
            'overwrite' => true,
        ];

        if ($filename) {
            $options['context'] = ['original_filename' => $filename];
        }

        $result = $this->cloudinary()->uploadApi()->upload($filePath, $options);

        return [
            'public_id' => (string) $result['public_id'],
            'version' => (int) ($result['version'] ?? 0),
            'secure_url' => (string) $result['secure_url'],
            'resource_type' => (string) ($result['resource_type'] ?? $resourceType),
        ];
    }

    private function assetUrl(?string $publicId, string $resourceType, ?int $version): ?string
    {
        if (! $this->isCloudinaryPublicId($publicId)) {
            return null;
        }

        $asset = $resourceType === 'video'
            ? $this->cloudinary()->video($publicId)
            : $this->cloudinary()->raw($publicId);

        if ($resourceType === 'video') {
            $extension = pathinfo($publicId, PATHINFO_EXTENSION);

            if ($extension !== '') {
                $asset->setFormat($extension.'.'.$extension);
            }
        }

        if ($version) {
            $asset->version($version);
        }

        return (string) $asset->toUrl();
    }

    private function delete(?string $publicId, string $resourceType): void
    {
        if (! $this->isCloudinaryPublicId($publicId)) {
            return;
        }

        try {
            $this->cloudinary()->uploadApi()->destroy($publicId, ['resource_type' => $resourceType]);
        } catch (ApiError) {
            // An asset that is already gone should not block the request.
        }
    }

    private function cloudinary(): Cloudinary
    {
        if ($this->cloudinary) {
            return $this->cloudinary;
        }

        $url = config('services.cloudinary.url');
        $cloudName = config('services.cloudinary.cloud_name');
        $apiKey = config('services.cloudinary.api_key');
        $apiSecret = config('services.cloudinary.api_secret');

        if ($url) {
            return $this->cloudinary = new Cloudinary($url);
        }

        if ($cloudName && $apiKey && $apiSecret) {
            return $this->cloudinary = new Cloudinary([
                'cloud' => [
                    'cloud_name' => $cloudName,
                    'api_key' => $apiKey,
                    'api_secret' => $apiSecret,
                ],
                'url' => ['secure' => true],
            ]);
        }

        throw new RuntimeException('Cloudinary is not configured. Set CLOUDINARY_URL in your .env file.');
    }

    private function isCloudinaryPublicId(?string $publicId): bool
    {
        if (! $publicId) {
            return false;
        }

        if (Str::startsWith($publicId, ['/', 'http://', 'https://', 'profile-cvs/', 'cvs/', 'avatars/'])) {
            return false;
        }

        return $this->folder === '' || Str::startsWith($publicId, $this->folder.'/');
    }

    private function publicId(string $group, int $userId, string $filename): string
    {
        $extension = Str::lower(pathinfo($filename, PATHINFO_EXTENSION) ?: 'bin');
        $extension = preg_replace('/[^a-z0-9]/', '', $extension) ?: 'bin';

        return sprintf(
            '%s/%s/user-%d-%s.%s',
            $this->folder,
            $group,
            $userId,
            Str::lower(Str::random(16)),
            $extension
        );
    }
}
