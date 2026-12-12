import { useEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { ContactFormBlock } from '@perch/content';
import { useSite } from '../../context';
import { BlockHeading } from '../BlockHeading';
import { createApi } from '../../lib/api';
import { useTurnstile } from '../../hooks/useTurnstile';
import { visuallyHidden } from '../../lib/a11y';

type Status = 'idle' | 'submitting' | 'success' | 'error';
type Errors = Partial<Record<'name' | 'email' | 'phone' | 'message', string>>;

const MESSAGES: Record<string, string> = {
  required: 'This field is required.',
  invalid: 'Please check this value.',
  too_long: 'This is too long.',
};

const FORM_ERRORS: Record<string, string> = {
  rate_limited: 'Too many messages in a short time. Please wait a few minutes and try again.',
  invalid_token: 'Your session expired. Please reload the page and try again.',
  challenge_failed: 'We could not verify you are human. Please try again.',
  network: 'We could not reach the server. Check your connection and try again.',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Accessible contact form posting to ./api/contact.php.
 * Spam safeguards: hidden honeypot field, signed time-trap token fetched on mount, optional
 * Cloudflare Turnstile. The recipient address is never present in the page; the server decides.
 */
export function ContactForm({ block }: { block: ContactFormBlock }) {
  const { site, apiBase } = useSite();
  const api = useMemo(() => createApi(apiBase), [apiBase]);
  const turnstile = useTurnstile(site.turnstileSiteKey);

  const [status, setStatus] = useState<Status>('idle');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [values, setValues] = useState({
    name: '',
    email: '',
    phone: '',
    message: '',
    company_url: '',
  });
  const [token, setToken] = useState<string | null>(null);

  const statusRef = useRef<HTMLDivElement>(null);
  const firstError = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    api.formToken(block.id).then((t) => alive && setToken(t));
    return () => {
      alive = false;
    };
  }, [api, block.id]);

  const set =
    (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((v) => ({ ...v, [k]: e.target.value }));

  const validate = (): Errors => {
    const e: Errors = {};
    if (block.fields.name && !values.name.trim()) e.name = MESSAGES.required;
    if (block.fields.email) {
      if (!values.email.trim()) e.email = MESSAGES.required;
      else if (!EMAIL_RE.test(values.email.trim())) e.email = 'Enter a valid email address.';
    }
    if (block.fields.message && !values.message.trim()) e.message = MESSAGES.required;
    return e;
  };

  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (status === 'submitting') return;
    setFormError('');

    const clientErrors = validate();
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) {
      setStatus('idle');
      // Move focus to the first invalid field after render.
      window.setTimeout(() => firstError.current?.focus(), 0);
      return;
    }

    if (turnstile.enabled && !turnstile.token) {
      setFormError('Please complete the verification challenge.');
      setStatus('error');
      return;
    }

    let useToken = token;
    if (!useToken) useToken = await api.formToken(block.id);
    setStatus('submitting');
    const res = await api.submitContact({
      block: block.id,
      token: useToken ?? '',
      ...values,
      turnstileToken: turnstile.token ?? undefined,
    });

    if (res.ok) {
      setStatus('success');
      setValues({ name: '', email: '', phone: '', message: '', company_url: '' });
      window.setTimeout(() => statusRef.current?.focus(), 0);
      return;
    }
    turnstile.reset();
    setToken(await api.formToken(block.id));
    if (res.fields) {
      const mapped: Errors = {};
      for (const [k, v] of Object.entries(res.fields)) {
        mapped[k as keyof Errors] = MESSAGES[v] ?? MESSAGES.invalid;
      }
      setErrors(mapped);
      window.setTimeout(() => firstError.current?.focus(), 0);
    }
    setFormError(
      FORM_ERRORS[res.error] ?? 'Sorry, your message could not be sent. Please try again later.',
    );
    setStatus('error');
  };

  const registerFirstError = (key: keyof Errors) => (el: HTMLInputElement | null) => {
    const keys: Array<keyof Errors> = ['name', 'email', 'phone', 'message'];
    const first = keys.find((k) => errors[k]);
    if (first === key) firstError.current = el;
  };

  const common = { fullWidth: true, disabled: status === 'submitting', margin: 'normal' as const };
  const idp = block.id;

  return (
    <Container maxWidth="md">
      {block.title ? <BlockHeading id={`${idp}-title`}>{block.title}</BlockHeading> : null}
      {block.intro ? (
        <Typography data-reveal sx={{ mb: 3, maxWidth: '40rem', color: 'text.secondary' }}>
          {block.intro}
        </Typography>
      ) : null}

      <div
        ref={statusRef}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        style={{ outline: 'none' }}
      >
        {status === 'success' ? (
          // The wrapper is already a polite live region; avoid announcing the message twice.
          <Alert severity="success" variant="outlined" role="none" sx={{ mb: 3 }}>
            {block.successMessage}
          </Alert>
        ) : null}
      </div>

      <Box
        component="form"
        noValidate
        onSubmit={onSubmit}
        aria-labelledby={block.title ? `${idp}-title` : undefined}
        aria-label={block.title ? undefined : 'Contact form'}
        data-reveal
      >
        {block.fields.name ? (
          <TextField
            {...common}
            id={`${idp}-name`}
            label="Name"
            value={values.name}
            onChange={set('name')}
            required
            autoComplete="name"
            error={!!errors.name}
            helperText={errors.name}
            inputRef={registerFirstError('name')}
          />
        ) : null}
        {block.fields.email ? (
          <TextField
            {...common}
            id={`${idp}-email`}
            label="Email"
            type="email"
            value={values.email}
            onChange={set('email')}
            required
            autoComplete="email"
            error={!!errors.email}
            helperText={errors.email}
            inputRef={registerFirstError('email')}
          />
        ) : null}
        {block.fields.phone ? (
          <TextField
            {...common}
            id={`${idp}-phone`}
            label="Phone (optional)"
            type="tel"
            value={values.phone}
            onChange={set('phone')}
            autoComplete="tel"
            error={!!errors.phone}
            helperText={errors.phone}
            inputRef={registerFirstError('phone')}
          />
        ) : null}
        {block.fields.message ? (
          <TextField
            {...common}
            id={`${idp}-message`}
            label="Message"
            value={values.message}
            onChange={set('message')}
            required
            multiline
            minRows={5}
            error={!!errors.message}
            helperText={errors.message}
            inputRef={registerFirstError('message')}
          />
        ) : null}

        {/* Honeypot: real visitors never see or reach it. Bots tend to fill every input. */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '-10000px',
            top: 'auto',
            width: 1,
            height: 1,
            overflow: 'hidden',
          }}
        >
          <label htmlFor={`${idp}-company`}>Company website (leave this empty)</label>
          <input
            id={`${idp}-company`}
            name="company_url"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={values.company_url}
            onChange={set('company_url')}
          />
        </div>

        {turnstile.enabled ? (
          <Box sx={{ mt: 2 }}>
            <div ref={turnstile.container} />
            {turnstile.failed ? (
              <Typography variant="body2" color="error">
                The verification widget could not load. Disable content blockers and reload to send
                a message.
              </Typography>
            ) : null}
          </Box>
        ) : null}

        {status === 'error' && formError ? (
          <Alert severity="error" variant="outlined" role="alert" sx={{ mt: 2 }}>
            {formError}
          </Alert>
        ) : null}

        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={status === 'submitting'}
          sx={{ mt: 3 }}
        >
          {status === 'submitting' ? 'Sending...' : 'Send message'}
        </Button>
        <span style={visuallyHidden} role="status">
          {status === 'submitting' ? 'Sending your message' : ''}
        </span>
      </Box>
    </Container>
  );
}
