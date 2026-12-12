import { useState } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import LinkIcon from '@mui/icons-material/Link';
import { useSection } from '../context';
import { visuallyHidden } from '../lib/a11y';

interface Props {
  children: string;
  id?: string;
  /** Show the "copy link to this section" button. Defaults to true. */
  linkable?: boolean;
  component?: 'h1' | 'h2' | 'h3';
}

/**
 * Heading for a block, with an optional button that copies a direct link to the enclosing section
 * (e.g. https://site.com/#about). Announces the result politely for screen readers.
 */
export function BlockHeading({ children, id, linkable = true, component = 'h2' }: Props) {
  const section = useSection();
  const [message, setMessage] = useState('');

  const copy = async () => {
    if (!section) return;
    const url = new URL(window.location.href);
    url.hash = `#${section.slug}`;
    try {
      await navigator.clipboard.writeText(url.toString());
      setMessage('Link copied to clipboard');
    } catch {
      setMessage(`Copy this link: ${url.toString()}`);
    }
    window.setTimeout(() => setMessage(''), 4000);
  };

  return (
    <Box
      data-reveal
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        mb: { xs: 3, md: 5 },
        '& .copy-link': { opacity: 0, transition: 'opacity .2s' },
        '&:hover .copy-link, & .copy-link:focus-visible': { opacity: 1 },
        '@media (hover: none)': { '& .copy-link': { opacity: 0.7 } },
      }}
    >
      <Typography variant="h2" component={component} id={id} sx={{ m: 0 }}>
        {children}
      </Typography>
      {linkable && section ? (
        <IconButton
          className="copy-link"
          size="small"
          onClick={copy}
          aria-label={`Copy link to the ${section.title} section`}
          sx={{ color: 'text.secondary', borderRadius: 'var(--p-button-radius)' }}
        >
          <LinkIcon fontSize="small" />
        </IconButton>
      ) : null}
      <span role="status" style={visuallyHidden}>
        {message}
      </span>
    </Box>
  );
}
