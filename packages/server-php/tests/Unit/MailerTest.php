<?php

declare(strict_types=1);

namespace Perch\Api\Tests\Unit;

use Perch\Api\Mailer;
use PHPUnit\Framework\TestCase;

final class MailerTest extends TestCase
{
    public function testBuildsSafeHeaders(): void
    {
        $m = Mailer::build('noreply@example.com', ['a@example.com', 'b@example.com'], 'Hello', "Body\nline", 'reply@example.org');
        self::assertSame('noreply@example.com', $m['headers']['From']);
        self::assertSame('a@example.com, b@example.com', $m['headers']['To']);
        self::assertSame('reply@example.org', $m['headers']['Reply-To']);
        self::assertSame("Body\nline", base64_decode(str_replace("\r\n", '', $m['body'])));
        foreach ($m['headers'] as $value) {
            self::assertDoesNotMatchRegularExpression('/[\r\n]/', $value);
        }
    }

    public function testEncodesNonAsciiSubject(): void
    {
        self::assertSame('Plain', Mailer::encodeHeader('Plain'));
        $encoded = Mailer::encodeHeader('Réception');
        self::assertStringStartsWith('=?UTF-8?B?', $encoded);
    }

    public function testRejectsInjectedAddresses(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        Mailer::build('noreply@example.com', ['a@example.com'], 'Hi', 'x', "evil@example.com\r\nBcc: y@z.co");
    }

    public function testFileMailboxWritesMessage(): void
    {
        $dir = \perch_test_tmpdir();
        try {
            $ok = (new Mailer(null, $dir . '/outbox'))->send('noreply@example.com', ['a@example.com'], 'Subj', 'Hello', null);
            self::assertTrue($ok);
            $files = glob($dir . '/outbox/*.eml') ?: [];
            self::assertCount(1, $files);
            self::assertStringContainsString('Subject: Subj', (string) file_get_contents($files[0]));
        } finally {
            \perch_rmrf($dir);
        }
    }
}
