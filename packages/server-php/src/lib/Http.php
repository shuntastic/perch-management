<?php

declare(strict_types=1);

namespace Perch\Api;

/** Request/response helpers shared by the endpoints. */
final class Http
{
    private const MAX_BODY_BYTES = 16384;

    public static function sendCommonHeaders(): void
    {
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: same-origin');
    }

    /** @param array<string, mixed> $payload */
    public static function json(int $status, array $payload): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        self::sendCommonHeaders();
        echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }

    public static function requireMethod(string ...$allowed): string
    {
        $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
        if (!in_array($method, $allowed, true)) {
            header('Allow: ' . implode(', ', $allowed));
            self::json(405, ['ok' => false, 'error' => 'method_not_allowed']);
        }
        return $method;
    }

    /**
     * State-changing requests must come from one of the configured origins.
     * Uses Origin, falling back to Referer. A request with neither is rejected.
     *
     * @param list<string> $allowedOrigins
     */
    public static function originAllowed(array $allowedOrigins, ?string $origin, ?string $referer): bool
    {
        $candidate = $origin;
        if ($candidate === null || $candidate === '') {
            $candidate = $referer;
        }
        if ($candidate === null || $candidate === '') {
            return false;
        }
        $parts = parse_url($candidate);
        if (!is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
            return false;
        }
        $normalized = strtolower($parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : ''));
        foreach ($allowedOrigins as $allowed) {
            if (strtolower(rtrim($allowed, '/')) === $normalized) {
                return true;
            }
        }
        return false;
    }

    public static function requireAllowedOrigin(Config $config): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
        $referer = $_SERVER['HTTP_REFERER'] ?? null;
        if (!self::originAllowed($config->allowedOrigins(), is_string($origin) ? $origin : null, is_string($referer) ? $referer : null)) {
            self::json(403, ['ok' => false, 'error' => 'forbidden_origin']);
        }
    }

    /** @return array<string, mixed> */
    public static function readJsonBody(): array
    {
        $type = (string) ($_SERVER['CONTENT_TYPE'] ?? '');
        if (!str_starts_with(strtolower($type), 'application/json')) {
            self::json(415, ['ok' => false, 'error' => 'unsupported_media_type']);
        }
        $raw = file_get_contents('php://input', false, null, 0, self::MAX_BODY_BYTES + 1);
        if ($raw === false || strlen($raw) > self::MAX_BODY_BYTES) {
            self::json(413, ['ok' => false, 'error' => 'payload_too_large']);
        }
        $data = json_decode($raw, true);
        if (!is_array($data)) {
            self::json(400, ['ok' => false, 'error' => 'invalid_json']);
        }
        return $data;
    }

    public static function clientIp(Config $config): string
    {
        $header = $config->trustedProxyHeader();
        if ($header !== null) {
            $value = $_SERVER[$header] ?? null;
            if (is_string($value) && $value !== '') {
                // Left-most entry is the original client when a trusted proxy appends addresses.
                $first = trim(explode(',', $value)[0]);
                if (filter_var($first, FILTER_VALIDATE_IP) !== false) {
                    return $first;
                }
            }
        }
        $remote = $_SERVER['REMOTE_ADDR'] ?? '';
        return is_string($remote) && $remote !== '' ? $remote : '0.0.0.0';
    }

    public static function isHttps(Config $config): bool
    {
        if ($config->forceSecureCookies()) {
            return true;
        }
        $https = $_SERVER['HTTPS'] ?? '';
        return is_string($https) && $https !== '' && strtolower($https) !== 'off';
    }

    /** Directory URL path of the executing script, e.g. "/api" (no trailing slash). */
    public static function apiBasePath(): string
    {
        $script = (string) ($_SERVER['SCRIPT_NAME'] ?? '/api/x.php');
        $dir = str_replace('\\', '/', dirname($script));
        return $dir === '/' || $dir === '.' ? '' : rtrim($dir, '/');
    }
}
