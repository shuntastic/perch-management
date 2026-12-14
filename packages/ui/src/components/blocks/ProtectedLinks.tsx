import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DownloadIcon from '@mui/icons-material/Download';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import type { ProtectedLinksBlock } from '@perch/content';
import { useSite } from '../../context';
import { BlockHeading } from '../BlockHeading';
import { createApi, type ProtectedLinkItem } from '../../lib/api';
import { gsap } from '../../lib/gsap';

const ERRORS: Record<string, string> = {
  invalid_password: 'That password is not correct. Please try again.',
  rate_limited: 'Too many attempts. Please wait a few minutes before trying again.',
  network: 'We could not reach the server. Check your connection and try again.',
};

/**
 * Password gate. The links are not part of the page: they are returned by ./api/unlock.php only
 * after the password is verified server-side, and downloads stream through ./api/download.php.
 */
export function ProtectedLinks({ block }: { block: ProtectedLinksBlock }) {
  const { site, apiBase, motion, reducedMotion } = useSite();
  const api = useMemo(() => createApi(apiBase), [apiBase]);

  const [links, setLinks] = useState<ProtectedLinkItem[] | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const listRef = useRef<HTMLUListElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const wasLocked = useRef(true);

  // Restore access if the visitor already unlocked this block in the last hour.
  useEffect(() => {
    let alive = true;
    api.existingAccess(block.id).then((existing) => {
      if (alive && existing) {
        wasLocked.current = false; // skip the reveal animation and focus move
        setLinks(existing);
      }
    });
    return () => {
      alive = false;
    };
  }, [api, block.id]);

  // Reveal animation and focus handoff after a successful unlock.
  useLayoutEffect(() => {
    if (!links || !listRef.current || !wasLocked.current) return;
    wasLocked.current = false;
    const items = listRef.current.querySelectorAll('li');
    if (!reducedMotion) {
      gsap.from(items, {
        y: motion.distance * 0.6,
        autoAlpha: 0,
        duration: motion.duration.base,
        ease: motion.ease.enter,
        stagger: motion.stagger,
      });
    }
    listRef.current.focus({ preventScroll: false });
  }, [links, motion, reducedMotion]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!password) {
      setError('Enter the password.');
      return;
    }
    setBusy(true);
    setError('');
    const res = await api.unlock(block.id, password);
    setBusy(false);
    if (res.ok) {
      wasLocked.current = true;
      setPassword('');
      setLinks(res.links);
    } else {
      setError(ERRORS[res.error] ?? 'Something went wrong. Please try again.');
    }
  };

  const titleId = `${block.id}-title`;
  const unlocked = links !== null;
  // With centered content, the heading and the password form share one centered column; once the
  // links are shown, both use the full width of the block.
  const center = site.theme.layout?.centerContent === true;
  const narrowColumn = center && !unlocked ? { maxWidth: 460, mx: 'auto' } : undefined;

  return (
    <Container maxWidth="md">
      <Box ref={headingRef} sx={narrowColumn}>
        <BlockHeading id={titleId}>{block.title}</BlockHeading>
      </Box>

      {!unlocked ? (
        <Box
          component="form"
          onSubmit={onSubmit}
          noValidate
          aria-labelledby={titleId}
          data-reveal
          sx={{ maxWidth: 460, mx: center ? 'auto' : undefined }}
        >
          <Box
            sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', mb: 1 }}
          >
            <LockOutlinedIcon fontSize="small" aria-hidden />
            <Typography id={`${block.id}-prompt`}>{block.prompt}</Typography>
          </Box>
          <TextField
            id={`${block.id}-password`}
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            fullWidth
            margin="normal"
            autoComplete="off"
            required
            disabled={busy}
            error={!!error}
            helperText={error || undefined}
            slotProps={{
              htmlInput: {
                'aria-describedby': error
                  ? `${block.id}-password-helper-text`
                  : `${block.id}-prompt`,
                maxLength: 256,
              },
              formHelperText: { role: error ? 'alert' : undefined },
            }}
          />
          <Button type="submit" variant="contained" size="large" disabled={busy} sx={{ mt: 2 }}>
            {busy ? 'Checking...' : 'View documents'}
          </Button>
        </Box>
      ) : (
        <Box>
          <Alert severity="success" variant="outlined" sx={{ mb: 3 }} role="status">
            Documents unlocked.
          </Alert>
          {links.length === 0 ? (
            <Typography>There are no documents available yet.</Typography>
          ) : (
            <Box
              component="ul"
              ref={listRef}
              tabIndex={-1}
              aria-label={block.title}
              sx={{
                listStyle: 'none',
                m: 0,
                p: 0,
                outline: 'none',
                borderTop: '1px solid',
                borderColor: 'divider',
              }}
            >
              {links.map((l) => (
                <li key={l.id} style={{ borderBottom: '1px solid var(--p-border)' }}>
                  <Link
                    href={l.href}
                    {...(l.type === 'url'
                      ? { target: '_blank', rel: 'noopener noreferrer' }
                      : { download: '' })}
                    underline="hover"
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 2,
                      py: 2,
                      px: 1,
                      fontWeight: 600,
                      fontSize: '1.0625rem',
                    }}
                  >
                    {l.type === 'file' ? (
                      <DownloadIcon aria-hidden fontSize="small" />
                    ) : (
                      <OpenInNewIcon aria-hidden fontSize="small" />
                    )}
                    <span>
                      {l.label}
                      <span className="sr-only">
                        {l.type === 'file' ? ' (download)' : ' (opens in a new tab)'}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </Box>
          )}
        </Box>
      )}
    </Container>
  );
}
