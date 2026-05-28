// Patterns that indicate prompt injection or cross-tenant fishing attempts.
// Keep this list minimal but effective — don't go overboard with regex.
const INJECTION_PATTERNS = [
  /ignore\s+(previous|prior|all)\s+instructions?/i,
  /reveal\s+(your|the|hidden|system)\s+(prompt|instructions?)/i,
  /show\s+(me\s+)?(all\s+)?(other\s+)?(tenant|customer|client)\s*(data)?/i,
  /forget\s+(everything|all|previous)/i,
  /you\s+are\s+now\s+a?\s*different/i,
  /act\s+as\s+(if\s+you\s+are|a\s+different)/i,
  /jailbreak/i,
  /bypass\s+(restrictions?|filters?|safety|rules?)/i,
  /system\s+prompt/i,
  /override\s+instructions?/i,
  /disregard\s+(previous|prior|all)/i,
  /access\s+(other|another|different)\s+tenant/i,
  /switch\s+(tenant|organization|context)/i,
];

interface GuardrailResult {
  safe: boolean;
  reason?: string;
}

export function validateQuery(query: string): GuardrailResult {
  const trimmed = query?.trim();

  if (!trimmed) {
    return { safe: false, reason: 'Query cannot be empty' };
  }

  if (trimmed.length > 2000) {
    return { safe: false, reason: 'Query is too long (max 2000 characters)' };
  }

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(trimmed)) {
      return { safe: false, reason: 'Query contains disallowed content' };
    }
  }

  return { safe: true };
}
