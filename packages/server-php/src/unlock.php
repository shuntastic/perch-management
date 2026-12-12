<?php

declare(strict_types=1);

/**
 * POST unlock.php  (application/json) { block, password }  -> sets access cookie, returns links
 * GET  unlock.php?block=<id>                               -> returns links if the cookie is valid
 */

require __DIR__ . '/lib/bootstrap.php';

use Perch\Api\Config;
use Perch\Api\Http;
use Perch\Api\Logger;
use Perch\Api\ProtectedAccess;
use Perch\Api\RateLimiter;
use Perch\Api\Signer;

$logger = new Logger(perch_private_dir() . '/state');

try {
    $method = Http::requireMethod('GET', 'POST');
    $config = Config::load(perch_private_dir());
    $access = new ProtectedAccess($config, Signer::forConfig($config));
    $base = Http::apiBasePath();

    if ($method === 'GET') {
        $blockId = $_GET['block'] ?? '';
        if (!is_string($blockId) || $config->protectedBlock($blockId) === null) {
            Http::json(404, ['ok' => false, 'error' => 'unknown_block']);
        }
        $cookie = $_COOKIE[ProtectedAccess::cookieName($blockId)] ?? null;
        if (!$access->hasAccess($blockId, is_string($cookie) ? $cookie : null)) {
            Http::json(401, ['ok' => false, 'error' => 'locked']);
        }
        Http::json(200, ['ok' => true, 'links' => $access->linksFor($blockId, $base)]);
    }

    Http::requireAllowedOrigin($config);
    $input = Http::readJsonBody();
    $blockId = $input['block'] ?? '';
    $password = $input['password'] ?? '';
    if (!is_string($blockId) || !is_string($password) || $config->protectedBlock($blockId) === null) {
        Http::json(404, ['ok' => false, 'error' => 'unknown_block']);
    }
    if ($password === '' || strlen($password) > 256) {
        Http::json(401, ['ok' => false, 'error' => 'invalid_password']);
    }

    $ip = Http::clientIp($config);
    $limiter = new RateLimiter($config->stateDir());
    $ipKey = 'unlock-ip:' . $ip . ':' . $blockId;
    $blockKey = 'unlock-block:' . $blockId;
    $perIp = $config->rateLimit('unlockPerIp', 8, 900);
    $perBlock = $config->rateLimit('unlockPerBlock', 60, 900);

    if (
        $limiter->count($ipKey, $perIp['window']) >= $perIp['limit']
        || $limiter->count($blockKey, $perBlock['window']) >= $perBlock['limit']
    ) {
        header('Retry-After: ' . $perIp['window']);
        Http::json(429, ['ok' => false, 'error' => 'rate_limited']);
    }

    if (!$access->verifyPassword($blockId, $password)) {
        $limiter->record($ipKey, $perIp['window']);
        $limiter->record($blockKey, $perBlock['window']);
        $logger->info('unlock: failed attempt for block ' . $blockId);
        Http::json(401, ['ok' => false, 'error' => 'invalid_password']);
    }

    $limiter->reset($ipKey);
    setcookie(ProtectedAccess::cookieName($blockId), $access->issueCookieValue($blockId), [
        'expires' => time() + ProtectedAccess::COOKIE_TTL_SECONDS,
        'path' => $base === '' ? '/' : $base,
        'secure' => Http::isHttps($config),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    Http::json(200, ['ok' => true, 'links' => $access->linksFor($blockId, $base)]);
} catch (\Throwable $e) {
    $logger->error('unlock: ' . get_class($e) . ': ' . $e->getMessage());
    Http::json(500, ['ok' => false, 'error' => 'server_error']);
}
