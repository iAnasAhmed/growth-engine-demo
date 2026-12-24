const LRI = '\u2066';
const PDI = '\u2069';

const ARABIC_RE = /[\u0600-\u06FF]/;
// Matches international phone numbers, order IDs (#ORD-2001 / ORD-2001), or URLs
const LTR_TOKEN_RE = /(?:https?:\/\/\S+|\+\d{7,15}|#?[A-Z]{2,8}-\d[\w-]*)/g;

export type BidiLintIssue = {
  code:
    | 'unisolated_ltr_in_arabic'
    | 'adjacent_template_variables'
    | 'mismatched_variable_braces'
    | 'variable_only_body';
  message: string;
  token?: string;
};

export type BidiLintResult = {
  valid: boolean;
  issues: BidiLintIssue[];
  sanitized: string;
};

function isAlreadyIsolated(text: string, start: number, end: number): boolean {
  return start > 0 && text[start - 1] === LRI && end < text.length && text[end] === PDI;
}

/**
 * Wraps phone numbers (+965/+966/+20), Latin order IDs (#ORD-2001), and URLs
 * inside Arabic RTL templates with Unicode Left-to-Right Isolates (\u2066...\u2069)
 * so WhatsApp RTL rendering never scrambles digits or punctuation.
 */
export function wrapBidiIsolates(text: string): string {
  if (!ARABIC_RE.test(text)) return text;

  let out = '';
  let lastIndex = 0;
  for (const match of text.matchAll(LTR_TOKEN_RE)) {
    const idx = match.index ?? 0;
    const token = match[0];
    const end = idx + token.length;
    out += text.slice(lastIndex, idx);
    if (isAlreadyIsolated(text, idx, end)) {
      out += token;
    } else {
      out += `${LRI}${token}${PDI}`;
    }
    lastIndex = end;
  }
  out += text.slice(lastIndex);
  return out;
}

/**
 * Validates Arabic/English WhatsApp template bodies against BiDi scrambling
 * and Meta's Oct 2025 synchronous variable syntax checks.
 */
export function lintWhatsAppTemplate(text: string): BidiLintResult {
  const issues: BidiLintIssue[] = [];
  const trimmed = text.trim();

  // Meta Oct 2025 synchronous syntax checks
  const opens = (trimmed.match(/\{\{/g) ?? []).length;
  const closes = (trimmed.match(/\}\}/g) ?? []).length;
  if (opens !== closes) {
    issues.push({
      code: 'mismatched_variable_braces',
      message: 'Unbalanced {{ }} template variable braces.',
    });
  }

  if (/\{\{\d+\}\}\s*\{\{\d+\}\}/.test(trimmed)) {
    issues.push({
      code: 'adjacent_template_variables',
      message: 'Adjacent template variables without separating text can fail Meta creation.',
    });
  }

  if (/^\{\{\d+\}\}$/.test(trimmed)) {
    issues.push({
      code: 'variable_only_body',
      message: 'Variable-only templates are rejected or reclassified as Marketing.',
    });
  }

  // BiDi check when Arabic characters are present
  if (ARABIC_RE.test(text)) {
    for (const match of text.matchAll(LTR_TOKEN_RE)) {
      const idx = match.index ?? 0;
      const token = match[0];
      const end = idx + token.length;
      if (!isAlreadyIsolated(text, idx, end)) {
        issues.push({
          code: 'unisolated_ltr_in_arabic',
          message: `LTR token "${token}" inside Arabic text should be wrapped in Unicode isolates (\\u2066…\\u2069).`,
          token,
        });
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    sanitized: wrapBidiIsolates(text),
  };
}
