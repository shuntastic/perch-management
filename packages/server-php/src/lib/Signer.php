<?php

declare(strict_types=1);

namespace Perch\Api;

/** Compact HMAC-SHA256 signed tokens: base64url(json payload) . "." . base64url(signature). */
final class Signer
{
    public function __construct(private readonly string $secret)
    {
        if (strlen($secret) < 32) {
            throw new \InvalidArgumentException('Signing secret must be at least 32 characters.');
        }
    }

    /**
     * Loads the configured secret, or creates and persists a random one in the state dir.
     */
    public static function forConfig(Config $config): self
    {
        $configured = $config->configuredSecret();
        if ($configured !== null) {
            return new self($configured);
        }

        $dir = $config->stateDir();
        if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
            throw new \RuntimeException('State directory is not writable.');
        }
        $file = $dir . '/secret.key';
        if (!is_file($file)) {
            // Exclusive create avoids two concurrent first requests writing different keys.
            $fh = @fopen($file, 'x');
            if ($fh !== false) {
                fwrite($fh, bin2hex(random_bytes(32)));
                fclose($fh);
                @chmod($file, 0600);
            }
        }
        $secret = is_file($file) ? trim((string) file_get_contents($file)) : '';
        if (strlen($secret) < 32) {
            throw new \RuntimeException('Unable to load signing secret.');
        }
        return new self($secret);
    }

    /** @param array<string, mixed> $payload */
    public function sign(array $payload): string
    {
        $body = self::b64(json_encode($payload, JSON_THROW_ON_ERROR));
        return $body . '.' . self::b64(hash_hmac('sha256', $body, $this->secret, true));
    }

    /** @return array<string, mixed>|null Payload when the signature is valid, otherwise null. */
    public function verify(string $token): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 2) {
            return null;
        }
        [$body, $sig] = $parts;
        $expected = self::b64(hash_hmac('sha256', $body, $this->secret, true));
        if (!hash_equals($expected, $sig)) {
            return null;
        }
        $json = base64_decode(strtr($body, '-_', '+/'), true);
        if ($json === false) {
            return null;
        }
        $payload = json_decode($json, true);
        return is_array($payload) ? $payload : null;
    }

    private static function b64(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }
}
