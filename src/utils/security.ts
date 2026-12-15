/**
 * Uny Security Utilities
 * - Input sanitization (XSS / control character / length defense)
 * - Password strength policy enforcement
 * - Client-side sliding-window rate limiting (brute-force protection)
 */

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const HTML_TAGS_REGEX = /<[^>]*>/g;

export function sanitizeText(raw: string, maxLength = 160): string {
  return raw
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(HTML_TAGS_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeEmail(raw: string): string {
  return raw.replace(CONTROL_CHARS_REGEX, '').trim().toLowerCase().slice(0, 254);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(sanitizeEmail(email));
}

export function sanitizeAmount(value: number, max = 999_999_999.99): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(max, Math.round(value * 100) / 100);
}

export interface PasswordStrengthResult {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Muito fraca' | 'Fraca' | 'Média' | 'Forte' | 'Excelente';
  issues: string[];
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const issues: string[] = [];
  let checks = 0;

  if (password.length >= 8) checks++;
  else issues.push('Mínimo de 8 caracteres');

  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) checks++;
  else issues.push('Combine letras maiúsculas e minúsculas');

  if (/\d/.test(password)) checks++;
  else issues.push('Inclua pelo menos 1 número');

  if (/[^A-Za-z0-9]/.test(password)) checks++;
  else issues.push('Inclua pelo menos 1 caractere especial (!@#$%)');

  const score = checks as 0 | 1 | 2 | 3 | 4;
  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordStrengthResult['label']> = {
    0: 'Muito fraca',
    1: 'Fraca',
    2: 'Média',
    3: 'Forte',
    4: 'Excelente',
  };

  return {
    valid: password.length >= 8 && checks >= 3,
    score,
    label: labels[score],
    issues,
  };
}

// =============================================================================
// SLIDING-WINDOW RATE LIMITER (Defense-in-depth against credential stuffing)
// =============================================================================

interface RateBucket {
  timestamps: number[];
  blockedUntil?: number;
}

const RATE_STORAGE_PREFIX = 'uny_rl_';

function readBucket(key: string): RateBucket {
  try {
    const raw = sessionStorage.getItem(RATE_STORAGE_PREFIX + key);
    if (raw) return JSON.parse(raw) as RateBucket;
  } catch {
    // Ignore storage access errors
  }
  return { timestamps: [] };
}

function writeBucket(key: string, bucket: RateBucket): void {
  try {
    sessionStorage.setItem(RATE_STORAGE_PREFIX + key, JSON.stringify(bucket));
  } catch {
    // Ignore storage access errors
  }
}

export function checkRateLimit(
  key: string,
  maxAttempts = 5,
  windowMs = 60_000,
  lockoutMs = 60_000
): { allowed: boolean; retryAfterSeconds: number; remaining: number } {
  const now = Date.now();
  const bucket = readBucket(key);

  if (bucket.blockedUntil && bucket.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((bucket.blockedUntil - now) / 1000),
      remaining: 0,
    };
  }

  const fresh = bucket.timestamps.filter((t) => now - t < windowMs);
  if (fresh.length >= maxAttempts) {
    const blockedUntil = now + lockoutMs;
    writeBucket(key, { timestamps: fresh, blockedUntil });
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(lockoutMs / 1000),
      remaining: 0,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, maxAttempts - fresh.length),
  };
}

export function recordRateLimitAttempt(key: string, windowMs = 60_000): void {
  const now = Date.now();
  const bucket = readBucket(key);
  const fresh = bucket.timestamps.filter((t) => now - t < windowMs);
  fresh.push(now);
  writeBucket(key, { timestamps: fresh });
}

export function resetRateLimit(key: string): void {
  try {
    sessionStorage.removeItem(RATE_STORAGE_PREFIX + key);
  } catch {
    // Ignore
  }
}
