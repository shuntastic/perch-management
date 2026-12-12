<?php

declare(strict_types=1);

/**
 * GET token.php?block=<contact block id>
 * Issues the signed time-trap token the contact form must send back with its submission.
 */

require __DIR__ . '/lib/bootstrap.php';

use Perch\Api\Config;
use Perch\Api\FormToken;
use Perch\Api\Http;
use Perch\Api\Logger;
use Perch\Api\Signer;

try {
    Http::requireMethod('GET');
    $config = Config::load(perch_private_dir());

    $block = $_GET['block'] ?? '';
    if (!is_string($block) || $config->contactBlock($block) === null) {
        Http::json(404, ['ok' => false, 'error' => 'unknown_block']);
    }

    $token = (new FormToken(Signer::forConfig($config)))->issue($block);
    Http::json(200, ['ok' => true, 'token' => $token, 'minSeconds' => $config->minSubmitSeconds()]);
} catch (\Throwable $e) {
    (new Logger(perch_private_dir() . '/state'))->error('token: ' . $e->getMessage());
    Http::json(500, ['ok' => false, 'error' => 'server_error']);
}
