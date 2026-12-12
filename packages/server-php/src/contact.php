<?php

declare(strict_types=1);

/**
 * POST contact.php  (application/json)
 * { block, token, name?, email?, phone?, message?, company_url (honeypot), turnstileToken? }
 */

require __DIR__ . '/lib/bootstrap.php';

use Perch\Api\Config;
use Perch\Api\ContactValidator;
use Perch\Api\FormToken;
use Perch\Api\Http;
use Perch\Api\Logger;
use Perch\Api\Mailer;
use Perch\Api\RateLimiter;
use Perch\Api\Signer;
use Perch\Api\Turnstile;

$logger = new Logger(perch_private_dir() . '/state');

try {
    Http::requireMethod('POST');
    $config = Config::load(perch_private_dir());
    Http::requireAllowedOrigin($config);
    $input = Http::readJsonBody();

    $blockId = is_string($input['block'] ?? null) ? $input['block'] : '';
    $block = $blockId !== '' ? $config->contactBlock($blockId) : null;
    if ($block === null) {
        Http::json(404, ['ok' => false, 'error' => 'unknown_block']);
    }

    $ip = Http::clientIp($config);
    $limiter = new RateLimiter($config->stateDir());
    $perIp = $config->rateLimit('contactPerIp', 5, 600);
    $site = $config->rateLimit('contactSite', 100, 3600);
    if (
        !$limiter->consume('contact-ip:' . $ip, $perIp['limit'], $perIp['window'])
        || !$limiter->consume('contact-site:' . $config->siteSlug(), $site['limit'], $site['window'])
    ) {
        header('Retry-After: ' . $perIp['window']);
        Http::json(429, ['ok' => false, 'error' => 'rate_limited']);
    }

    // Honeypot: a filled hidden field means a bot. Respond as if it worked so it learns nothing.
    $honeypot = $input['company_url'] ?? '';
    if (!is_string($honeypot) || $honeypot !== '') {
        $logger->info('contact: honeypot tripped');
        Http::json(200, ['ok' => true]);
    }

    $token = is_string($input['token'] ?? null) ? $input['token'] : '';
    $formToken = new FormToken(Signer::forConfig($config));
    if (!$formToken->isValid($token, $blockId, $config->minSubmitSeconds())) {
        Http::json(400, ['ok' => false, 'error' => 'invalid_token']);
    }

    $secret = $config->turnstileSecret();
    if ($secret !== null) {
        $ts = is_string($input['turnstileToken'] ?? null) ? $input['turnstileToken'] : '';
        if (!(new Turnstile($secret))->verify($ts, $ip)) {
            Http::json(400, ['ok' => false, 'error' => 'challenge_failed']);
        }
    }

    $result = ContactValidator::validate($input, is_array($block['fields'] ?? null) ? $block['fields'] : []);
    if ($result['errors'] !== []) {
        Http::json(422, ['ok' => false, 'error' => 'validation_failed', 'fields' => $result['errors']]);
    }
    $v = $result['values'];

    $lines = [];
    if ($v['name'] !== '') {
        $lines[] = 'Name: ' . $v['name'];
    }
    if ($v['email'] !== '') {
        $lines[] = 'Email: ' . $v['email'];
    }
    if ($v['phone'] !== '') {
        $lines[] = 'Phone: ' . $v['phone'];
    }
    $lines[] = '';
    $lines[] = $v['message'];
    $lines[] = '';
    $lines[] = '--';
    $lines[] = 'Sent from the contact form on ' . $config->siteName() . ' (IP ' . $ip . ').';

    $subjectName = $v['name'] !== '' ? $v['name'] : 'a visitor';
    $sent = (new Mailer($config->smtp(), $config->fileMailbox()))->send(
        $config->mailFrom(),
        array_values(array_filter((array) $block['to'], 'is_string')),
        '[' . $config->siteName() . '] New message from ' . $subjectName,
        implode("\n", $lines),
        $v['email'] !== '' ? $v['email'] : null,
    );

    if (!$sent) {
        $logger->error('contact: mail transport failed for block ' . $blockId);
        Http::json(502, ['ok' => false, 'error' => 'send_failed']);
    }

    Http::json(200, ['ok' => true]);
} catch (\Throwable $e) {
    $logger->error('contact: ' . get_class($e) . ': ' . $e->getMessage());
    Http::json(500, ['ok' => false, 'error' => 'server_error']);
}
