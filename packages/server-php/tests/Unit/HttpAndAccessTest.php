<?php

declare(strict_types=1);

namespace Perch\Api\Tests\Unit;

use Perch\Api\Config;
use Perch\Api\Http;
use Perch\Api\ProtectedAccess;
use Perch\Api\Signer;
use Perch\Api\Turnstile;
use PHPUnit\Framework\TestCase;

final class HttpAndAccessTest extends TestCase
{
    private string $dir;

    protected function setUp(): void
    {
        $this->dir = \perch_test_tmpdir();
        mkdir($this->dir . '/files/b1', 0700, true);
        file_put_contents($this->dir . '/files/b1/doc.txt', 'secret');
        file_put_contents($this->dir . '/secret-outside.txt', 'outside');
    }

    protected function tearDown(): void
    {
        \perch_rmrf($this->dir);
    }

    private function config(): Config
    {
        return Config::fromArray([
            'siteSlug' => 'demo',
            'allowedOrigins' => ['https://demo.example'],
            'protectedBlocks' => [
                'b1' => [
                    'passwordHash' => password_hash('open-sesame', PASSWORD_BCRYPT),
                    'links' => [
                        ['id' => 'l1', 'label' => 'Rules', 'type' => 'url', 'url' => 'https://example.com/rules'],
                        ['id' => 'l2', 'label' => 'Doc', 'type' => 'file', 'file' => ['path' => 'b1/doc.txt', 'name' => 'doc.txt', 'mime' => 'text/plain']],
                        ['id' => 'l3', 'label' => 'Evil', 'type' => 'file', 'file' => ['path' => '../secret-outside.txt', 'name' => 'x', 'mime' => 'text/plain']],
                    ],
                ],
            ],
        ], $this->dir);
    }

    public function testOriginChecks(): void
    {
        $allowed = ['https://demo.example', 'https://www.demo.example/'];
        self::assertTrue(Http::originAllowed($allowed, 'https://demo.example', null));
        self::assertTrue(Http::originAllowed($allowed, 'https://www.demo.example', null));
        self::assertTrue(Http::originAllowed($allowed, null, 'https://demo.example/page#x'));
        self::assertFalse(Http::originAllowed($allowed, 'https://evil.example', null));
        self::assertFalse(Http::originAllowed($allowed, 'http://demo.example', null), 'scheme matters');
        self::assertFalse(Http::originAllowed($allowed, 'https://demo.example.evil.test', null));
        self::assertFalse(Http::originAllowed($allowed, null, null));
    }

    public function testPasswordVerification(): void
    {
        $a = new ProtectedAccess($this->config(), new Signer(str_repeat('k', 40)));
        self::assertTrue($a->verifyPassword('b1', 'open-sesame'));
        self::assertFalse($a->verifyPassword('b1', 'wrong'));
        self::assertFalse($a->verifyPassword('missing', 'open-sesame'));
    }

    public function testCookieScopeAndExpiry(): void
    {
        $a = new ProtectedAccess($this->config(), new Signer(str_repeat('k', 40)));
        $cookie = $a->issueCookieValue('b1', 1000);
        self::assertTrue($a->hasAccess('b1', $cookie, 1001));
        self::assertFalse($a->hasAccess('b1', $cookie, 1000 + ProtectedAccess::COOKIE_TTL_SECONDS + 1));
        self::assertFalse($a->hasAccess('b2', $cookie, 1001));
        self::assertFalse($a->hasAccess('b1', null));
        self::assertFalse($a->hasAccess('b1', 'forged.token'));
    }

    public function testCookieStopsWorkingAfterPasswordChange(): void
    {
        $signer = new Signer(str_repeat('k', 40));
        $before = new ProtectedAccess($this->config(), $signer);
        $cookie = $before->issueCookieValue('b1', 1000);

        // A new build produces a new hash (new password, or just a new salt).
        $after = new ProtectedAccess($this->config(), $signer);
        self::assertTrue($before->hasAccess('b1', $cookie, 1001));
        self::assertFalse($after->hasAccess('b1', $cookie, 1001));
    }

    public function testLinksNeverExposeServerPaths(): void
    {
        $a = new ProtectedAccess($this->config(), new Signer(str_repeat('k', 40)));
        $links = $a->linksFor('b1', '/api');
        self::assertSame('https://example.com/rules', $links[0]['href']);
        self::assertSame('/api/download.php?block=b1&id=l2', $links[1]['href']);
        self::assertStringNotContainsString('doc.txt', json_encode($links, JSON_THROW_ON_ERROR));
    }

    public function testFileResolutionBlocksTraversal(): void
    {
        $a = new ProtectedAccess($this->config(), new Signer(str_repeat('k', 40)));
        $ok = $a->resolveFile('b1', 'l2');
        self::assertNotNull($ok);
        self::assertSame('secret', file_get_contents($ok['path']));
        self::assertNull($a->resolveFile('b1', 'l3'), 'traversal');
        self::assertNull($a->resolveFile('b1', 'l1'), 'url links are not files');
        self::assertNull($a->resolveFile('b1', 'nope'));
    }

    public function testTurnstileUsesTransport(): void
    {
        $ok = new Turnstile('s', static fn (string $url, array $f): string => '{"success":true}');
        $bad = new Turnstile('s', static fn (string $url, array $f): string => '{"success":false}');
        $down = new Turnstile('s', static fn (string $url, array $f): ?string => null);
        self::assertTrue($ok->verify('tok', '1.2.3.4'));
        self::assertFalse($bad->verify('tok', '1.2.3.4'));
        self::assertFalse($down->verify('tok', '1.2.3.4'));
        self::assertFalse($ok->verify('', '1.2.3.4'));
    }
}
