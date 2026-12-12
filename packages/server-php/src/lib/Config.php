<?php

declare(strict_types=1);

namespace Perch\Api;

/**
 * Immutable view over the build-generated config (config.php) merged with the
 * optional server-local overrides (config.local.php).
 *
 * config.local.php may define: smtp, turnstileSecret, secret, allowedOrigins (added to the
 * generated list), mail.from, minSubmitSeconds, trustedProxyHeader, forceSecureCookies,
 * rateLimits.
 */
final class Config
{
    /** @param array<string, mixed> $data */
    private function __construct(private array $data, private string $privateDir)
    {
    }

    public static function load(string $privateDir): self
    {
        $generated = self::requireArray($privateDir . '/config.php');
        if ($generated === null) {
            throw new \RuntimeException('Generated config.php is missing or invalid.');
        }
        $local = self::requireArray($privateDir . '/config.local.php') ?? [];

        $merged = array_replace_recursive($generated, $local);
        // allowedOrigins is a list; union rather than index-wise replace.
        $merged['allowedOrigins'] = array_values(array_unique(array_merge(
            self::stringList($generated['allowedOrigins'] ?? []),
            self::stringList($local['allowedOrigins'] ?? []),
        )));

        return new self($merged, $privateDir);
    }

    /** @param array<string, mixed> $data */
    public static function fromArray(array $data, string $privateDir): self
    {
        return new self($data, $privateDir);
    }

    public function privateDir(): string
    {
        return $this->privateDir;
    }

    public function stateDir(): string
    {
        return $this->privateDir . '/state';
    }

    public function siteSlug(): string
    {
        return (string) ($this->data['siteSlug'] ?? '');
    }

    public function siteName(): string
    {
        return (string) ($this->data['siteName'] ?? $this->siteSlug());
    }

    /** @return list<string> */
    public function allowedOrigins(): array
    {
        return self::stringList($this->data['allowedOrigins'] ?? []);
    }

    public function mailFrom(): string
    {
        return (string) ($this->data['mail']['from'] ?? '');
    }

    /** @return array<string, mixed>|null */
    public function contactBlock(string $id): ?array
    {
        $b = $this->data['contactBlocks'][$id] ?? null;
        return is_array($b) ? $b : null;
    }

    /** @return array<string, mixed>|null */
    public function protectedBlock(string $id): ?array
    {
        $b = $this->data['protectedBlocks'][$id] ?? null;
        return is_array($b) ? $b : null;
    }

    /** @return array<string, mixed>|null */
    public function smtp(): ?array
    {
        $s = $this->data['smtp'] ?? null;
        return is_array($s) && !empty($s['host']) ? $s : null;
    }

    /**
     * Set `mailTransport` to "file" in config.local.php to write messages to state/outbox
     * instead of sending them. Intended for local development and automated tests only.
     */
    public function fileMailbox(): ?string
    {
        return ($this->data['mailTransport'] ?? null) === 'file' ? $this->stateDir() . '/outbox' : null;
    }

    public function turnstileSecret(): ?string
    {
        $s = $this->data['turnstileSecret'] ?? null;
        return is_string($s) && $s !== '' ? $s : null;
    }

    public function configuredSecret(): ?string
    {
        $s = $this->data['secret'] ?? null;
        return is_string($s) && strlen($s) >= 32 ? $s : null;
    }

    public function minSubmitSeconds(): int
    {
        return max(0, (int) ($this->data['minSubmitSeconds'] ?? 3));
    }

    public function trustedProxyHeader(): ?string
    {
        $h = $this->data['trustedProxyHeader'] ?? null;
        return is_string($h) && $h !== '' ? $h : null;
    }

    public function forceSecureCookies(): bool
    {
        return (bool) ($this->data['forceSecureCookies'] ?? false);
    }

    /** @return array{limit:int, window:int} */
    public function rateLimit(string $name, int $defaultLimit, int $defaultWindow): array
    {
        $r = $this->data['rateLimits'][$name] ?? [];
        return [
            'limit' => (int) ($r['limit'] ?? $defaultLimit),
            'window' => (int) ($r['window'] ?? $defaultWindow),
        ];
    }

    /** @return array<string, mixed>|null */
    private static function requireArray(string $path): ?array
    {
        if (!is_file($path)) {
            return null;
        }
        $value = (static function () use ($path) {
            return require $path;
        })();
        return is_array($value) ? $value : null;
    }

    /**
     * @param mixed $v
     * @return list<string>
     */
    private static function stringList(mixed $v): array
    {
        if (!is_array($v)) {
            return [];
        }
        $out = [];
        foreach ($v as $item) {
            if (is_string($item) && $item !== '') {
                $out[] = $item;
            }
        }
        return $out;
    }
}
