<?php

declare(strict_types=1);

/**
 * Shared bootstrap for every public endpoint: error hygiene, autoloading, config.
 * Nothing in this file produces output.
 */

if (PHP_VERSION_ID < 80100) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo '{"ok":false,"error":"server_misconfigured"}';
    exit;
}

ini_set('display_errors', '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);

spl_autoload_register(static function (string $class): void {
    $prefix = 'Perch\\Api\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

/**
 * Directory holding generated config, protected files and runtime state.
 * Override with the PERCH_PRIVATE_DIR environment variable to place it outside the web root.
 */
function perch_private_dir(): string
{
    $env = getenv('PERCH_PRIVATE_DIR');
    if (is_string($env) && $env !== '') {
        return rtrim($env, '/\\');
    }
    return dirname(__DIR__) . '/private';
}
