<?php

declare(strict_types=1);

namespace Perch\Api\Tests\Unit;

use Perch\Api\ContactValidator;
use PHPUnit\Framework\TestCase;

final class ContactValidatorTest extends TestCase
{
    private const ALL = ['name' => true, 'email' => true, 'phone' => true, 'message' => true];

    public function testAcceptsValidInput(): void
    {
        $r = ContactValidator::validate(
            ['name' => 'Ada Lovelace', 'email' => 'ada@example.com', 'phone' => '+1 (555) 123-4567 ext 12', 'message' => "Hello\nthere"],
            self::ALL,
        );
        self::assertSame([], $r['errors']);
        self::assertSame("Hello\nthere", $r['values']['message']);
    }

    public function testRequiredAndInvalid(): void
    {
        $r = ContactValidator::validate(['email' => 'nope', 'phone' => 'abc'], self::ALL);
        self::assertSame('required', $r['errors']['name']);
        self::assertSame('invalid', $r['errors']['email']);
        self::assertSame('invalid', $r['errors']['phone']);
        self::assertSame('required', $r['errors']['message']);
    }

    public function testDisabledFieldsAreIgnored(): void
    {
        $r = ContactValidator::validate(['email' => 'a@b.co', 'message' => 'Hi', 'name' => 'ignored'], ['email' => true, 'message' => true]);
        self::assertSame([], $r['errors']);
        self::assertSame('', $r['values']['name']);
    }

    public function testStripsHeaderInjection(): void
    {
        $r = ContactValidator::validate(
            ['name' => "Eve\r\nBcc: x@evil.test", 'email' => "a@b.co", 'message' => 'Hi'],
            ['name' => true, 'email' => true, 'message' => true],
        );
        self::assertStringNotContainsString("\n", $r['values']['name']);
        self::assertStringNotContainsString("\r", $r['values']['name']);
    }

    public function testRejectsEmailWithNewline(): void
    {
        $r = ContactValidator::validate(['email' => "a@b.co\r\nBcc: x@evil.test", 'message' => 'x'], ['email' => true, 'message' => true]);
        // Newlines collapse to a space, which is not a valid address.
        self::assertSame('invalid', $r['errors']['email']);
    }

    public function testLengthLimits(): void
    {
        $r = ContactValidator::validate(
            ['name' => str_repeat('a', 101), 'email' => 'a@b.co', 'message' => str_repeat('m', 5001)],
            ['name' => true, 'email' => true, 'message' => true],
        );
        self::assertSame('too_long', $r['errors']['name']);
        self::assertSame('too_long', $r['errors']['message']);
    }

    public function testNonStringInputIsTreatedAsEmpty(): void
    {
        $r = ContactValidator::validate(['name' => ['x'], 'message' => 5], ['name' => true, 'message' => true]);
        self::assertSame('required', $r['errors']['name']);
        self::assertSame('required', $r['errors']['message']);
    }
}
