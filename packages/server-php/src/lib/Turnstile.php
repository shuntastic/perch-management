<?php

declare(strict_types=1);

namespace Perch\Api;

/** Cloudflare Turnstile server-side verification. */
final class Turnstile
{
    private const ENDPOINT = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

    /**
     * @param (callable(string, array<string, string>): ?string)|null $transport Injected in tests.
     */
    public function __construct(private readonly string $secret, private readonly mixed $transport = null)
    {
    }

    public function verify(string $token, string $remoteIp): bool
    {
        if ($token === '' || strlen($token) > 2048) {
            return false;
        }
        $fields = ['secret' => $this->secret, 'response' => $token, 'remoteip' => $remoteIp];
        $raw = $this->transport !== null
            ? ($this->transport)(self::ENDPOINT, $fields)
            : self::post(self::ENDPOINT, $fields);
        if ($raw === null) {
            return false;
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) && ($decoded['success'] ?? false) === true;
    }

    /** @param array<string, string> $fields */
    private static function post(string $url, array $fields): ?string
    {
        $body = http_build_query($fields);
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            if ($ch === false) {
                return null;
            }
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => $body,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_TIMEOUT => 8,
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
            ]);
            $out = curl_exec($ch);
            curl_close($ch);
            return is_string($out) ? $out : null;
        }
        $ctx = stream_context_create(['http' => [
            'method' => 'POST',
            'header' => "Content-Type: application/x-www-form-urlencoded\r\n",
            'content' => $body,
            'timeout' => 8,
        ]]);
        $out = @file_get_contents($url, false, $ctx);
        return is_string($out) ? $out : null;
    }
}
