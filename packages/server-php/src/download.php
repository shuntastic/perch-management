<?php

declare(strict_types=1);

/** GET download.php?block=<id>&id=<link id>  -> streams a protected file when the cookie is valid. */

require __DIR__ . '/lib/bootstrap.php';

use Perch\Api\Config;
use Perch\Api\Http;
use Perch\Api\Logger;
use Perch\Api\ProtectedAccess;
use Perch\Api\Signer;

$logger = new Logger(perch_private_dir() . '/state');

try {
    Http::requireMethod('GET');
    $config = Config::load(perch_private_dir());
    $access = new ProtectedAccess($config, Signer::forConfig($config));

    $blockId = $_GET['block'] ?? '';
    $linkId = $_GET['id'] ?? '';
    if (!is_string($blockId) || !is_string($linkId) || $config->protectedBlock($blockId) === null) {
        Http::json(404, ['ok' => false, 'error' => 'not_found']);
    }

    $cookie = $_COOKIE[ProtectedAccess::cookieName($blockId)] ?? null;
    if (!$access->hasAccess($blockId, is_string($cookie) ? $cookie : null)) {
        Http::json(401, ['ok' => false, 'error' => 'locked']);
    }

    $file = $access->resolveFile($blockId, $linkId);
    if ($file === null) {
        Http::json(404, ['ok' => false, 'error' => 'not_found']);
    }

    $size = filesize($file['path']);
    // Only well-formed mime types are echoed; everything else downloads as opaque bytes.
    $mime = preg_match('#^[a-z0-9.+-]+/[a-z0-9.+-]+$#i', $file['mime']) === 1 ? $file['mime'] : 'application/octet-stream';
    $ascii = preg_replace('/[^A-Za-z0-9._-]+/', '_', $file['name']) ?? 'download';

    header('Content-Type: ' . $mime);
    if ($size !== false) {
        header('Content-Length: ' . $size);
    }
    header("Content-Disposition: attachment; filename=\"$ascii\"; filename*=UTF-8''" . rawurlencode($file['name']));
    header('Cache-Control: private, no-store');
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: sandbox; default-src 'none'");
    readfile($file['path']);
    exit;
} catch (\Throwable $e) {
    $logger->error('download: ' . get_class($e) . ': ' . $e->getMessage());
    Http::json(500, ['ok' => false, 'error' => 'server_error']);
}
