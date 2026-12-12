<?php

declare(strict_types=1);

namespace Perch\Api;

/** Validates and normalizes a contact submission against the block's enabled fields. */
final class ContactValidator
{
    public const MAX_NAME = 100;
    public const MAX_EMAIL = 254;
    public const MAX_PHONE = 40;
    public const MAX_MESSAGE = 5000;

    /**
     * @param array<string, mixed> $input
     * @param array{name?:bool, email?:bool, phone?:bool, message?:bool} $fields
     * @return array{values: array<string, string>, errors: array<string, string>}
     */
    public static function validate(array $input, array $fields): array
    {
        $values = ['name' => '', 'email' => '', 'phone' => '', 'message' => ''];
        $errors = [];

        if (!empty($fields['name'])) {
            $values['name'] = self::singleLine($input['name'] ?? '');
            if ($values['name'] === '') {
                $errors['name'] = 'required';
            } elseif (self::length($values['name']) > self::MAX_NAME) {
                $errors['name'] = 'too_long';
            }
        }

        if (!empty($fields['email'])) {
            $values['email'] = self::singleLine($input['email'] ?? '');
            if ($values['email'] === '') {
                $errors['email'] = 'required';
            } elseif (strlen($values['email']) > self::MAX_EMAIL || filter_var($values['email'], FILTER_VALIDATE_EMAIL) === false) {
                $errors['email'] = 'invalid';
            }
        }

        if (!empty($fields['phone'])) {
            $values['phone'] = self::singleLine($input['phone'] ?? '');
            if ($values['phone'] !== '' && (
                self::length($values['phone']) > self::MAX_PHONE
                || preg_match('/^[0-9+().\-\s]{5,}(?:\s*(?:x|ext\.?)\s*\d{1,6})?$/i', $values['phone']) !== 1
            )) {
                $errors['phone'] = 'invalid';
            }
        }

        if (!empty($fields['message'])) {
            $values['message'] = self::multiLine($input['message'] ?? '');
            if ($values['message'] === '') {
                $errors['message'] = 'required';
            } elseif (self::length($values['message']) > self::MAX_MESSAGE) {
                $errors['message'] = 'too_long';
            }
        }

        return ['values' => $values, 'errors' => $errors];
    }

    /** Collapses all whitespace (including CR/LF, which prevents header injection) to single spaces. */
    public static function singleLine(mixed $v): string
    {
        if (!is_string($v)) {
            return '';
        }
        $v = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v) ?? '';
        $v = preg_replace('/\s+/u', ' ', $v) ?? '';
        return trim($v);
    }

    /** Keeps line breaks, strips other control characters, normalizes newlines. */
    public static function multiLine(mixed $v): string
    {
        if (!is_string($v)) {
            return '';
        }
        $v = str_replace(["\r\n", "\r"], "\n", $v);
        $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '';
        $v = preg_replace("/\n{3,}/", "\n\n", $v) ?? '';
        return trim($v);
    }

    private static function length(string $v): int
    {
        return function_exists('mb_strlen') ? mb_strlen($v) : strlen($v);
    }
}
