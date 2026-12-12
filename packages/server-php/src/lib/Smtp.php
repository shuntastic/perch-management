<?php

declare(strict_types=1);

namespace Perch\Api;

/**
 * Small dependency-free SMTP client: implicit TLS ("ssl"), STARTTLS ("tls") or plain ("").
 * AUTH PLAIN / LOGIN. Throws on any protocol error.
 */
final class Smtp
{
    /** @var resource|null */
    private $socket = null;

    /** @param array<string, mixed> $options host, port, secure, user, pass, timeout */
    public function __construct(private readonly array $options)
    {
    }

    /**
     * @param list<string> $to
     * @param array{headers: array<string, string>, body: string} $message
     */
    public function send(string $from, array $to, array $message): bool
    {
        $host = (string) $this->options['host'];
        $secure = (string) ($this->options['secure'] ?? 'tls');
        $port = (int) ($this->options['port'] ?? ($secure === 'ssl' ? 465 : 587));
        $timeout = (int) ($this->options['timeout'] ?? 10);

        $target = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
        $context = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $host]]);
        $socket = @stream_socket_client($target, $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $context);
        if ($socket === false) {
            throw new \RuntimeException("SMTP connect failed: $errstr");
        }
        $this->socket = $socket;
        stream_set_timeout($socket, $timeout);

        try {
            $this->expect(220);
            $ehloHost = $_SERVER['SERVER_NAME'] ?? 'localhost';
            $ehloHost = is_string($ehloHost) && preg_match('/^[A-Za-z0-9.\-]+$/', $ehloHost) === 1 ? $ehloHost : 'localhost';
            $this->command("EHLO $ehloHost", 250);

            if ($secure === 'tls') {
                $this->command('STARTTLS', 220);
                if (!@stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                    throw new \RuntimeException('STARTTLS negotiation failed.');
                }
                $this->command("EHLO $ehloHost", 250);
            }

            $user = (string) ($this->options['user'] ?? '');
            if ($user !== '') {
                $pass = (string) ($this->options['pass'] ?? '');
                $this->command('AUTH PLAIN ' . base64_encode("\0$user\0$pass"), 235);
            }

            $this->command("MAIL FROM:<$from>", 250);
            foreach ($to as $rcpt) {
                $this->command("RCPT TO:<$rcpt>", [250, 251]);
            }
            $this->command('DATA', 354);

            $data = '';
            foreach ($message['headers'] as $name => $value) {
                $data .= $name . ': ' . $value . "\r\n";
            }
            $data .= "\r\n" . $message['body'] . "\r\n";
            // Dot-stuffing: lines starting with "." must be doubled.
            $data = preg_replace('/^\./m', '..', $data) ?? $data;
            fwrite($socket, $data . ".\r\n");
            $this->expect(250);
            $this->command('QUIT', 221);
            return true;
        } finally {
            if (is_resource($this->socket)) {
                fclose($this->socket);
            }
            $this->socket = null;
        }
    }

    /** @param int|list<int> $expected */
    private function command(string $line, int|array $expected): void
    {
        if (!is_resource($this->socket) || strpbrk($line, "\r\n") !== false) {
            throw new \RuntimeException('Invalid SMTP command.');
        }
        fwrite($this->socket, $line . "\r\n");
        $this->expect($expected);
    }

    /** @param int|list<int> $expected */
    private function expect(int|array $expected): void
    {
        $codes = is_array($expected) ? $expected : [$expected];
        $code = 0;
        // Multi-line replies use "250-" for continuation and "250 " for the last line.
        while (is_resource($this->socket) && ($line = fgets($this->socket, 1024)) !== false) {
            $code = (int) substr($line, 0, 3);
            if (isset($line[3]) && $line[3] === ' ') {
                break;
            }
            if (!isset($line[3])) {
                break;
            }
        }
        if (!in_array($code, $codes, true)) {
            throw new \RuntimeException("Unexpected SMTP reply $code.");
        }
    }
}
