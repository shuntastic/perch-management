<?php

declare(strict_types=1);

namespace Perch\Api\Tests\Integration;

use PHPUnit\Framework\TestCase;

/**
 * Boots the real endpoints under PHP's built-in web server and exercises them over HTTP.
 */
final class EndpointsTest extends TestCase
{
    private static string $root;
    private static int $port;
    /** @var resource|null */
    private static $proc = null;

    public static function setUpBeforeClass(): void
    {
        self::$root = \perch_test_tmpdir();
        $private = self::$root . '/private';
        $www = self::$root . '/www';
        mkdir($private . '/files/b1', 0700, true);
        mkdir($www, 0700, true);
        self::copyDir(dirname(__DIR__, 2) . '/src', $www . '/api');
        file_put_contents($private . '/files/b1/doc.txt', 'protected-bytes');

        $probe = stream_socket_server('tcp://127.0.0.1:0');
        self::assertNotFalse($probe);
        $name = (string) stream_socket_get_name($probe, false);
        self::$port = (int) substr($name, (int) strrpos($name, ':') + 1);
        fclose($probe);

        $config = [
            'siteSlug' => 'demo',
            'siteName' => 'Demo Property',
            'allowedOrigins' => ['https://demo.example'],
            'mail' => ['from' => 'noreply@demo.example', 'defaultTo' => ['office@demo.example']],
            'contactBlocks' => [
                'c1' => [
                    'to' => ['office@demo.example'],
                    'fields' => ['name' => true, 'email' => true, 'phone' => false, 'message' => true],
                ],
            ],
            'protectedBlocks' => [
                'b1' => [
                    'passwordHash' => password_hash('open-sesame', PASSWORD_BCRYPT),
                    'links' => [
                        ['id' => 'l1', 'label' => 'Rules', 'type' => 'url', 'url' => 'https://example.com/rules'],
                        ['id' => 'l2', 'label' => 'Doc', 'type' => 'file', 'file' => ['path' => 'b1/doc.txt', 'name' => 'doc.txt', 'mime' => 'text/plain']],
                    ],
                ],
            ],
        ];
        file_put_contents($private . '/config.php', '<?php return ' . var_export($config, true) . ';');
        $local = [
            'allowedOrigins' => ['http://127.0.0.1:' . self::$port],
            'mailTransport' => 'file',
            'minSubmitSeconds' => 0,
            'secret' => str_repeat('s', 48),
            'rateLimits' => ['unlockPerIp' => ['limit' => 3, 'window' => 60], 'contactPerIp' => ['limit' => 50, 'window' => 60]],
        ];
        file_put_contents($private . '/config.local.php', '<?php return ' . var_export($local, true) . ';');

        $cmd = [PHP_BINARY, '-S', '127.0.0.1:' . self::$port, '-t', $www];
        $env = array_merge(getenv(), ['PERCH_PRIVATE_DIR' => $private]);
        $proc = proc_open($cmd, [0 => ['pipe', 'r'], 1 => ['file', self::$root . '/server.out', 'w'], 2 => ['file', self::$root . '/server.err', 'w']], $pipes, $www, $env);
        self::assertIsResource($proc);
        self::$proc = $proc;

        for ($i = 0; $i < 50; $i++) {
            $c = @fsockopen('127.0.0.1', self::$port, $errno, $errstr, 0.2);
            if ($c !== false) {
                fclose($c);
                return;
            }
            usleep(100_000);
        }
        self::fail('PHP built-in server did not start.');
    }

    public static function tearDownAfterClass(): void
    {
        if (is_resource(self::$proc)) {
            proc_terminate(self::$proc);
            proc_close(self::$proc);
        }
        \perch_rmrf(self::$root);
    }

    /**
     * @param array<string, string> $headers
     * @return array{status:int, headers:array<string,string>, body:string, json:array<string,mixed>|null, cookies:list<string>}
     */
    private function request(string $method, string $path, ?array $json = null, array $headers = []): array
    {
        $origin = 'http://127.0.0.1:' . self::$port;
        $h = array_merge(['Origin' => $origin], $headers);
        $lines = [];
        foreach ($h as $k => $v) {
            $lines[] = "$k: $v";
        }
        $body = null;
        if ($json !== null) {
            $lines[] = 'Content-Type: application/json';
            $body = json_encode($json, JSON_THROW_ON_ERROR);
        }
        $ctx = stream_context_create(['http' => [
            'method' => $method,
            'header' => implode("\r\n", $lines),
            'content' => $body ?? '',
            'ignore_errors' => true,
            'timeout' => 10,
        ]]);
        $raw = file_get_contents($origin . $path, false, $ctx);
        $respHeaders = $http_response_header ?? [];
        $status = 0;
        $map = [];
        $cookies = [];
        foreach ($respHeaders as $line) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m) === 1) {
                $status = (int) $m[1];
            } elseif (str_contains($line, ':')) {
                [$name, $value] = explode(':', $line, 2);
                if (strtolower($name) === 'set-cookie') {
                    $cookies[] = trim($value);
                }
                $map[strtolower($name)] = trim($value);
            }
        }
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        return ['status' => $status, 'headers' => $map, 'body' => (string) $raw, 'json' => is_array($decoded) ? $decoded : null, 'cookies' => $cookies];
    }

    private function token(): string
    {
        $r = $this->request('GET', '/api/token.php?block=c1');
        self::assertSame(200, $r['status']);
        return (string) ($r['json']['token'] ?? '');
    }

    public function testPrivateFilesAreNotServedByPhpServerWithoutHtaccessButEndpointsLock(): void
    {
        // PHP's built-in server ignores .htaccess, so only assert endpoint-level locking here.
        $r = $this->request('GET', '/api/download.php?block=b1&id=l2');
        self::assertSame(401, $r['status']);
    }

    public function testTokenRequiresKnownBlock(): void
    {
        self::assertSame(404, $this->request('GET', '/api/token.php?block=nope')['status']);
    }

    public function testContactHappyPathWritesMail(): void
    {
        $r = $this->request('POST', '/api/contact.php', [
            'block' => 'c1', 'token' => $this->token(), 'company_url' => '',
            'name' => 'Ada', 'email' => 'ada@example.com', 'message' => 'Hello there',
        ]);
        self::assertSame(200, $r['status'], $r['body']);
        $files = glob(self::$root . '/private/state/outbox/*.eml') ?: [];
        self::assertNotEmpty($files);
        $eml = (string) file_get_contents($files[0]);
        self::assertStringContainsString('To: office@demo.example', $eml);
        self::assertStringContainsString('Reply-To: ada@example.com', $eml);
    }

    public function testContactRejectsBadOriginTokenAndHoneypot(): void
    {
        $payload = ['block' => 'c1', 'token' => $this->token(), 'company_url' => '', 'name' => 'A', 'email' => 'a@b.co', 'message' => 'm'];
        self::assertSame(403, $this->request('POST', '/api/contact.php', $payload, ['Origin' => 'https://evil.example'])['status']);
        self::assertSame(400, $this->request('POST', '/api/contact.php', ['token' => 'forged'] + $payload)['status']);

        $before = count(glob(self::$root . '/private/state/outbox/*.eml') ?: []);
        $bot = $this->request('POST', '/api/contact.php', ['company_url' => 'http://spam'] + $payload);
        self::assertSame(200, $bot['status'], 'bots get a fake success');
        self::assertCount($before, glob(self::$root . '/private/state/outbox/*.eml') ?: []);

        $invalid = $this->request('POST', '/api/contact.php', ['email' => 'not-an-email', 'token' => $this->token()] + $payload);
        self::assertSame(422, $invalid['status']);
        self::assertArrayHasKey('email', $invalid['json']['fields'] ?? []);
    }

    public function testContactRequiresJsonContentType(): void
    {
        $origin = 'http://127.0.0.1:' . self::$port;
        $ctx = stream_context_create(['http' => [
            'method' => 'POST', 'header' => "Origin: $origin\r\nContent-Type: text/plain", 'content' => 'x', 'ignore_errors' => true,
        ]]);
        file_get_contents($origin . '/api/contact.php', false, $ctx);
        self::assertStringContainsString('415', (string) ($http_response_header[0] ?? ''));
    }

    public function testUnlockFlowCookieAndDownload(): void
    {
        $wrong = $this->request('POST', '/api/unlock.php', ['block' => 'b1', 'password' => 'nope']);
        self::assertSame(401, $wrong['status']);
        self::assertStringNotContainsString('example.com/rules', $wrong['body']);

        $locked = $this->request('GET', '/api/unlock.php?block=b1');
        self::assertSame(401, $locked['status']);

        $ok = $this->request('POST', '/api/unlock.php', ['block' => 'b1', 'password' => 'open-sesame']);
        self::assertSame(200, $ok['status'], $ok['body']);
        self::assertCount(2, $ok['json']['links'] ?? []);
        self::assertNotEmpty($ok['cookies']);
        $cookie = $ok['cookies'][0];
        self::assertStringContainsString('HttpOnly', $cookie);
        self::assertStringContainsString('SameSite=Strict', $cookie);
        $pair = trim(explode(';', $cookie)[0]);

        $status = $this->request('GET', '/api/unlock.php?block=b1', null, ['Cookie' => $pair]);
        self::assertSame(200, $status['status']);

        $dl = $this->request('GET', '/api/download.php?block=b1&id=l2', null, ['Cookie' => $pair]);
        self::assertSame(200, $dl['status']);
        self::assertSame('protected-bytes', $dl['body']);
        self::assertStringContainsString('attachment', $dl['headers']['content-disposition'] ?? '');

        self::assertSame(401, $this->request('GET', '/api/download.php?block=b1&id=l2')['status'], 'no cookie');
        self::assertSame(404, $this->request('GET', '/api/download.php?block=b1&id=zzz', null, ['Cookie' => $pair])['status']);
    }

    public function testUnlockRateLimitsRepeatedFailures(): void
    {
        $last = 0;
        for ($i = 0; $i < 6; $i++) {
            $last = $this->request('POST', '/api/unlock.php', ['block' => 'b1', 'password' => 'bad' . $i])['status'];
        }
        self::assertSame(429, $last);
    }

    private static function copyDir(string $from, string $to): void
    {
        mkdir($to, 0700, true);
        foreach (scandir($from) ?: [] as $f) {
            if ($f === '.' || $f === '..') {
                continue;
            }
            is_dir("$from/$f") ? self::copyDir("$from/$f", "$to/$f") : copy("$from/$f", "$to/$f");
        }
    }
}
