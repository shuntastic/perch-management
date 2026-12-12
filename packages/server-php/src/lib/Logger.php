<?php

declare(strict_types=1);

namespace Perch\Api;

/** Minimal append-only logger. Never throws; logging must not break a request. */
final class Logger
{
    public function __construct(private readonly string $stateDir)
    {
    }

    public function error(string $message): void
    {
        $this->write('ERROR', $message);
    }

    public function info(string $message): void
    {
        $this->write('INFO', $message);
    }

    private function write(string $level, string $message): void
    {
        try {
            $dir = rtrim($this->stateDir, '/\\') . '/log';
            if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
                return;
            }
            $clean = preg_replace('/[\r\n]+/', ' ', $message) ?? $message;
            @file_put_contents(
                $dir . '/api.log',
                sprintf("%s [%s] %s\n", gmdate('c'), $level, substr($clean, 0, 1000)),
                FILE_APPEND | LOCK_EX,
            );
        } catch (\Throwable) {
            // ignore
        }
    }
}
