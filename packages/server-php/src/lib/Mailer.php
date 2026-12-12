<?php

declare(strict_types=1);

namespace Perch\Api;

/** Sends plain-text UTF-8 mail via SMTP when configured, otherwise PHP mail(). */
final class Mailer
{
    /** @param array<string, mixed>|null $smtp */
    public function __construct(private readonly ?array $smtp = null, private readonly ?string $fileMailbox = null)
    {
    }

    /**
     * @param list<string> $to
     */
    public function send(string $from, array $to, string $subject, string $body, ?string $replyTo = null): bool
    {
        $message = self::build($from, $to, $subject, $body, $replyTo);

        if ($this->fileMailbox !== null) {
            return $this->writeToMailbox($message);
        }

        if ($this->smtp !== null) {
            try {
                return (new Smtp($this->smtp))->send($from, $to, $message);
            } catch (\Throwable) {
                return false;
            }
        }

        // mail() builds To and Subject itself; pass the rest as additional headers.
        $headers = $message['headers'];
        unset($headers['To'], $headers['Subject']);
        $headerString = '';
        foreach ($headers as $name => $value) {
            $headerString .= $name . ': ' . $value . "\r\n";
        }
        $envelope = filter_var($from, FILTER_VALIDATE_EMAIL) !== false ? '-f' . $from : '';
        return @mail(implode(', ', $to), $message['headers']['Subject'], $message['body'], rtrim($headerString), $envelope);
    }

    /** @param array{headers: array<string, string>, body: string} $message */
    private function writeToMailbox(array $message): bool
    {
        $dir = (string) $this->fileMailbox;
        if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
            return false;
        }
        $raw = '';
        foreach ($message['headers'] as $name => $value) {
            $raw .= $name . ': ' . $value . "\r\n";
        }
        $raw .= "\r\n" . $message['body'] . "\r\n";
        return file_put_contents($dir . '/' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.eml', $raw) !== false;
    }

    /**
     * Builds RFC 5322 headers and a base64 body. All header values are single-line by construction.
     *
     * @param list<string> $to
     * @return array{headers: array<string, string>, body: string}
     */
    public static function build(string $from, array $to, string $subject, string $body, ?string $replyTo = null): array
    {
        foreach ([$from, ...$to, ...($replyTo !== null ? [$replyTo] : [])] as $address) {
            if (filter_var($address, FILTER_VALIDATE_EMAIL) === false || preg_match('/[\r\n]/', $address) === 1) {
                throw new \InvalidArgumentException('Invalid email address.');
            }
        }

        $headers = [
            'Date' => date('r'),
            'From' => $from,
            'To' => implode(', ', $to),
            'Subject' => self::encodeHeader($subject),
            'Message-ID' => sprintf('<%s@%s>', bin2hex(random_bytes(12)), self::domainOf($from)),
            'MIME-Version' => '1.0',
            'Content-Type' => 'text/plain; charset=UTF-8',
            'Content-Transfer-Encoding' => 'base64',
        ];
        if ($replyTo !== null) {
            $headers['Reply-To'] = $replyTo;
        }

        return [
            'headers' => $headers,
            'body' => rtrim(chunk_split(base64_encode($body), 76, "\r\n")),
        ];
    }

    public static function encodeHeader(string $value): string
    {
        $value = preg_replace('/[\r\n]+/', ' ', $value) ?? '';
        if (preg_match('/^[\x20-\x7E]*$/', $value) === 1) {
            return $value;
        }
        return '=?UTF-8?B?' . base64_encode($value) . '?=';
    }

    private static function domainOf(string $email): string
    {
        $at = strrpos($email, '@');
        return $at === false ? 'localhost' : substr($email, $at + 1);
    }
}
