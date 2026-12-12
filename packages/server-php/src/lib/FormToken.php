<?php

declare(strict_types=1);

namespace Perch\Api;

/**
 * Signed, time-stamped token issued when a form mounts. Submitting faster than a human can
 * (or with a forged/expired token) is treated as a bot.
 */
final class FormToken
{
    public const MAX_AGE_SECONDS = 7200;

    public function __construct(private readonly Signer $signer)
    {
    }

    public function issue(string $blockId, ?int $now = null): string
    {
        return $this->signer->sign([
            'k' => 'form',
            'b' => $blockId,
            't' => $now ?? time(),
            'n' => bin2hex(random_bytes(8)),
        ]);
    }

    public function isValid(string $token, string $blockId, int $minSeconds, ?int $now = null): bool
    {
        $payload = $this->signer->verify($token);
        if ($payload === null || ($payload['k'] ?? null) !== 'form' || ($payload['b'] ?? null) !== $blockId) {
            return false;
        }
        $issued = $payload['t'] ?? null;
        if (!is_int($issued)) {
            return false;
        }
        $age = ($now ?? time()) - $issued;
        return $age >= $minSeconds && $age <= self::MAX_AGE_SECONDS;
    }
}
