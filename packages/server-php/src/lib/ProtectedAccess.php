<?php

declare(strict_types=1);

namespace Perch\Api;

/** Password check, signed access cookie and link rendering for protected-links blocks. */
final class ProtectedAccess
{
    public const COOKIE_TTL_SECONDS = 3600;

    public function __construct(private readonly Config $config, private readonly Signer $signer)
    {
    }

    public static function cookieName(string $blockId): string
    {
        return 'pu_' . substr(hash('sha256', $blockId), 0, 12);
    }

    public function verifyPassword(string $blockId, string $password): bool
    {
        $block = $this->config->protectedBlock($blockId);
        // Always run a hash comparison so unknown blocks and wrong passwords take similar time.
        $hash = is_array($block) && is_string($block['passwordHash'] ?? null)
            ? $block['passwordHash']
            : '$2y$10$' . str_repeat('a', 53);
        $ok = password_verify($password, $hash);
        return $block !== null && $ok;
    }

    public function issueCookieValue(string $blockId, ?int $now = null): string
    {
        return $this->signer->sign([
            'k' => 'unlock',
            'b' => $blockId,
            'v' => $this->passwordVersion($blockId),
            'exp' => ($now ?? time()) + self::COOKIE_TTL_SECONDS,
        ]);
    }

    /**
     * Fingerprint of the current password hash. Cookies issued before a password change (every
     * deploy generates a fresh hash) stop working, so rotating the password revokes access.
     */
    private function passwordVersion(string $blockId): string
    {
        $block = $this->config->protectedBlock($blockId);
        $hash = is_array($block) && is_string($block['passwordHash'] ?? null) ? $block['passwordHash'] : '';
        return substr(hash('sha256', $hash), 0, 16);
    }

    public function hasAccess(string $blockId, ?string $cookieValue, ?int $now = null): bool
    {
        if ($cookieValue === null || $cookieValue === '' || $this->config->protectedBlock($blockId) === null) {
            return false;
        }
        $payload = $this->signer->verify($cookieValue);
        return $payload !== null
            && ($payload['k'] ?? null) === 'unlock'
            && ($payload['b'] ?? null) === $blockId
            && is_string($payload['v'] ?? null)
            && hash_equals($this->passwordVersion($blockId), $payload['v'])
            && is_int($payload['exp'] ?? null)
            && $payload['exp'] > ($now ?? time());
    }

    /**
     * Link list safe to return to an authenticated visitor. File links point at download.php;
     * server file paths are never exposed.
     *
     * @return list<array{id:string,label:string,type:string,href:string}>
     */
    public function linksFor(string $blockId, string $apiBasePath): array
    {
        $block = $this->config->protectedBlock($blockId);
        $out = [];
        foreach (($block['links'] ?? []) as $link) {
            if (!is_array($link) || !isset($link['id'], $link['label'], $link['type'])) {
                continue;
            }
            if ($link['type'] === 'url' && is_string($link['url'] ?? null)) {
                $href = $link['url'];
            } elseif ($link['type'] === 'file') {
                $href = $apiBasePath . '/download.php?' . http_build_query(['block' => $blockId, 'id' => $link['id']]);
            } else {
                continue;
            }
            $out[] = ['id' => (string) $link['id'], 'label' => (string) $link['label'], 'type' => (string) $link['type'], 'href' => $href];
        }
        return $out;
    }

    /**
     * Resolves a file link to an absolute path inside the private files directory, or null.
     *
     * @return array{path:string,name:string,mime:string}|null
     */
    public function resolveFile(string $blockId, string $linkId): ?array
    {
        $block = $this->config->protectedBlock($blockId);
        foreach (($block['links'] ?? []) as $link) {
            if (!is_array($link) || ($link['type'] ?? null) !== 'file' || ($link['id'] ?? null) !== $linkId) {
                continue;
            }
            $file = $link['file'] ?? null;
            if (!is_array($file) || !is_string($file['path'] ?? null)) {
                return null;
            }
            $root = realpath($this->config->privateDir() . '/files');
            $path = realpath($this->config->privateDir() . '/files/' . $file['path']);
            if ($root === false || $path === false || !is_file($path)) {
                return null;
            }
            // Path traversal guard even though paths come from our own generated config.
            if (!str_starts_with($path, $root . DIRECTORY_SEPARATOR)) {
                return null;
            }
            return [
                'path' => $path,
                'name' => (string) ($file['name'] ?? basename($path)),
                'mime' => (string) ($file['mime'] ?? 'application/octet-stream'),
            ];
        }
        return null;
    }
}
