<?php

declare(strict_types=1);

namespace Perch\Api\Tests\Unit;

use Perch\Api\RateLimiter;
use PHPUnit\Framework\TestCase;

final class RateLimiterTest extends TestCase
{
    private string $dir;

    protected function setUp(): void
    {
        $this->dir = \perch_test_tmpdir();
    }

    protected function tearDown(): void
    {
        \perch_rmrf($this->dir);
    }

    public function testConsumeBlocksAfterLimit(): void
    {
        $rl = new RateLimiter($this->dir);
        self::assertTrue($rl->consume('k', 2, 60));
        self::assertTrue($rl->consume('k', 2, 60));
        self::assertFalse($rl->consume('k', 2, 60));
        self::assertTrue($rl->consume('other', 2, 60), 'keys are independent');
    }

    public function testCountRecordReset(): void
    {
        $rl = new RateLimiter($this->dir);
        self::assertSame(0, $rl->count('k', 60));
        $rl->record('k', 60);
        $rl->record('k', 60);
        self::assertSame(2, $rl->count('k', 60));
        $rl->reset('k');
        self::assertSame(0, $rl->count('k', 60));
    }

    public function testWindowExpiry(): void
    {
        $rl = new RateLimiter($this->dir);
        $rl->record('k', 60);
        // A zero-second window treats everything as expired.
        self::assertSame(0, $rl->count('k', 0));
    }
}
