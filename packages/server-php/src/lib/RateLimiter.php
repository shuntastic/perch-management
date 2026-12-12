<?php

declare(strict_types=1);

namespace Perch\Api;

/**
 * Sliding-window rate limiter backed by one small JSON file per key.
 * Each read-modify-write is guarded by flock so concurrent requests cannot lose updates.
 */
final class RateLimiter
{
    private readonly string $dir;

    public function __construct(string $stateDir)
    {
        $this->dir = rtrim($stateDir, '/\\') . '/rate';
    }

    /** Number of events recorded for $key within the last $window seconds. */
    public function count(string $key, int $window): int
    {
        return count($this->mutate($key, $window, false));
    }

    /** Records an event and returns the new count within the window. */
    public function record(string $key, int $window): int
    {
        return count($this->mutate($key, $window, true));
    }

    /**
     * Atomically records an event unless the limit was already reached.
     *
     * @return bool true if the event is allowed
     */
    public function consume(string $key, int $limit, int $window): bool
    {
        $allowed = true;
        $this->withLock($key, function (array $stamps) use ($limit, $window, &$allowed): array {
            $now = time();
            $stamps = array_values(array_filter($stamps, static fn (int $t): bool => $t > $now - $window));
            if (count($stamps) >= $limit) {
                $allowed = false;
                return $stamps;
            }
            $stamps[] = $now;
            return $stamps;
        });
        return $allowed;
    }

    public function reset(string $key): void
    {
        $file = $this->fileFor($key);
        if (is_file($file)) {
            @unlink($file);
        }
    }

    /** @return list<int> */
    private function mutate(string $key, int $window, bool $add): array
    {
        $result = [];
        $this->withLock($key, function (array $stamps) use ($window, $add, &$result): array {
            $now = time();
            $stamps = array_values(array_filter($stamps, static fn (int $t): bool => $t > $now - $window));
            if ($add) {
                $stamps[] = $now;
            }
            $result = $stamps;
            return $stamps;
        });
        return $result;
    }

    /** @param callable(list<int>): list<int> $fn */
    private function withLock(string $key, callable $fn): void
    {
        if (!is_dir($this->dir) && !@mkdir($this->dir, 0700, true) && !is_dir($this->dir)) {
            throw new \RuntimeException('Rate limit directory is not writable.');
        }
        $fh = fopen($this->fileFor($key), 'c+');
        if ($fh === false) {
            throw new \RuntimeException('Unable to open rate limit file.');
        }
        try {
            if (!flock($fh, LOCK_EX)) {
                throw new \RuntimeException('Unable to lock rate limit file.');
            }
            $raw = stream_get_contents($fh);
            $decoded = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
            $stamps = [];
            if (is_array($decoded)) {
                foreach ($decoded as $t) {
                    if (is_int($t)) {
                        $stamps[] = $t;
                    }
                }
            }
            $next = $fn($stamps);
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, json_encode($next, JSON_THROW_ON_ERROR));
            fflush($fh);
            flock($fh, LOCK_UN);
        } finally {
            fclose($fh);
        }
        $this->maybePrune();
    }

    private function fileFor(string $key): string
    {
        return $this->dir . '/' . hash('sha256', $key) . '.json';
    }

    /** Occasionally removes stale files so the directory cannot grow without bound. */
    private function maybePrune(): void
    {
        if (random_int(1, 200) !== 1) {
            return;
        }
        $cutoff = time() - 86400;
        foreach (glob($this->dir . '/*.json') ?: [] as $f) {
            if (@filemtime($f) < $cutoff) {
                @unlink($f);
            }
        }
    }
}
