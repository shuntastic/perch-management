<?php

declare(strict_types=1);

// Load the library via its own autoloader; tests never include the public endpoint scripts directly.
require dirname(__DIR__) . '/src/lib/bootstrap.php';

function perch_test_tmpdir(): string
{
    $dir = sys_get_temp_dir() . '/perch-test-' . bin2hex(random_bytes(6));
    mkdir($dir, 0700, true);
    return $dir;
}

function perch_rmrf(string $dir): void
{
    if (!is_dir($dir)) {
        return;
    }
    foreach (scandir($dir) ?: [] as $f) {
        if ($f === '.' || $f === '..') {
            continue;
        }
        $p = $dir . '/' . $f;
        is_dir($p) ? perch_rmrf($p) : @unlink($p);
    }
    @rmdir($dir);
}
