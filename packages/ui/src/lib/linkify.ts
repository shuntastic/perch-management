export interface CellLink {
  href: string;
  external: boolean;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s().-]{7,}$/;
const URL_LIKE = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i;

/** Turns a directory cell value into a link when it clearly is an email, phone number or website. */
export function cellLink(value: string): CellLink | null {
  const v = value.trim();
  if (!v) return null;
  if (EMAIL.test(v)) return { href: `mailto:${v}`, external: false };
  if (PHONE.test(v) && v.replace(/\D/g, '').length >= 7) {
    return { href: `tel:${v.replace(/[^\d+]/g, '')}`, external: false };
  }
  if (URL_LIKE.test(v)) {
    return { href: /^https?:\/\//i.test(v) ? v : `https://${v}`, external: true };
  }
  return null;
}
