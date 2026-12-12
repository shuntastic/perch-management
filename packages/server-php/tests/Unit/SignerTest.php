<?php

declare(strict_types=1);

namespace Perch\Api\Tests\Unit;

use Perch\Api\FormToken;
use Perch\Api\Signer;
use PHPUnit\Framework\TestCase;

final class SignerTest extends TestCase
{
    private const SECRET = 'abcdefghijklmnopqrstuvwxyz0123456789';

    public function testRoundTrip(): void
    {
        $s = new Signer(self::SECRET);
        self::assertSame(['a' => 1], $s->verify($s->sign(['a' => 1])));
    }

    public function testRejectsTamperedPayloadAndWrongKey(): void
    {
        $s = new Signer(self::SECRET);
        $token = $s->sign(['a' => 1]);
        [$body, $sig] = explode('.', $token);
        $forged = rtrim(strtr(base64_encode('{"a":2}'), '+/', '-_'), '=') . '.' . $sig;
        self::assertNull($s->verify($forged));
        self::assertNull((new Signer(str_repeat('z', 40)))->verify($token));
        self::assertNull($s->verify('garbage'));
        self::assertNull($s->verify($body));
    }

    public function testRejectsShortSecret(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        new Signer('short');
    }

    public function testFormTokenTiming(): void
    {
        $ft = new FormToken(new Signer(self::SECRET));
        $token = $ft->issue('b1', 1000);
        self::assertFalse($ft->isValid($token, 'b1', 3, 1001), 'too fast');
        self::assertTrue($ft->isValid($token, 'b1', 3, 1005));
        self::assertFalse($ft->isValid($token, 'other', 3, 1005), 'wrong block');
        self::assertFalse($ft->isValid($token, 'b1', 3, 1000 + FormToken::MAX_AGE_SECONDS + 1), 'expired');
        self::assertFalse($ft->isValid('nope', 'b1', 0, 1005));
    }
}
