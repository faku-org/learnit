/**
 * Sign-up rules the browser needs before it has asked the server anything: password requirements, a strength
 * estimate, and what a handle looks like.
 *
 * `@wefaber/accounts` is the authority (it runs on the server and cannot be bundled for the browser: it pulls in
 * `node:fs` and `Bun.*`), and it keeps the handle limits, the reserved list and the common-password list private.
 * This module mirrors them as pure data, and `tests/lib/auth-rules.test.ts` fails when the mirror drifts: it
 * runs both against the same samples and checks the length limits against the package's own exports.
 *
 * Pure and dependency-free: the client imports it as `@shared/auth-rules`, the API tests import it directly.
 */

/* --- Password ---------------------------------------------------------------- */

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 200;

/** `@wefaber/accounts` refuses these (lower-cased) plus the product's own word below. */
const COMMON_PASSWORDS: ReadonlySet<string> = new Set([
  "1234567890",
  "12345678901",
  "123456789012",
  "contrasena",
  "contraseña",
  "password",
  "password1",
  "qwerty12345",
  "qwertyuiop",
  "iloveyou",
  "administrador",
  "bienvenido",
  // LearnIt's own (`commonPasswords` in api/src/accounts/index.ts).
  "learnit12345",
]);

const CLASSES: readonly RegExp[] = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/];
const CLASSES_NEEDED = 2;

export type PasswordRuleId = "length" | "variety" | "common";

export type PasswordRule = { id: PasswordRuleId; met: boolean };

/** One entry per requirement, in the order they read best. An empty password meets none of them. */
export function passwordRules(raw: string): PasswordRule[] {
  const empty = raw.length === 0;
  return [
    { id: "length", met: raw.length >= PASSWORD_MIN && raw.length <= PASSWORD_MAX },
    { id: "variety", met: CLASSES.filter((pattern) => pattern.test(raw)).length >= CLASSES_NEEDED },
    { id: "common", met: !empty && !COMMON_PASSWORDS.has(raw.toLowerCase()) },
  ];
}

/** The same verdict `checkPassword` from `@wefaber/accounts` gives. */
export const passwordAcceptable = (raw: string): boolean =>
  passwordRules(raw).every((rule) => rule.met);

export type Strength = "none" | "weak" | "medium" | "strong";

/** Runs of 3+ characters that go up or down by one (`abc`, `123`, `cba`), as the char count they cover. */
function sequentialChars(raw: string): number {
  let covered = 0;
  let run = 1;
  let direction = 0;
  const flush = () => {
    if (run >= 3) covered += run;
    run = 1;
    direction = 0;
  };
  for (let i = 1; i < raw.length; i++) {
    const step = raw.charCodeAt(i) - raw.charCodeAt(i - 1);
    if ((step === 1 || step === -1) && (direction === 0 || direction === step)) {
      direction = step;
      run++;
    } else {
      flush();
      if (step === 1 || step === -1) {
        direction = step;
        run = 2;
      }
    }
  }
  flush();
  return covered;
}

/** Rough bits of entropy: pool size per character, discounting repeats and keyboard-walk sequences. */
export function passwordBits(raw: string): number {
  if (!raw) return 0;
  let pool = 0;
  if (/[a-z]/.test(raw)) pool += 26;
  if (/[A-Z]/.test(raw)) pool += 26;
  if (/\d/.test(raw)) pool += 10;
  if (/[^A-Za-z0-9]/.test(raw)) pool += 32;

  const distinct = new Set(raw).size;
  const repeated = raw.length - distinct;
  const effective = Math.max(0, distinct + repeated * 0.25 - sequentialChars(raw) * 0.5);
  return effective * Math.log2(Math.max(pool, 1));
}

/**
 * Weak / medium / strong. Not a promise about cracking time: a password the policy refuses is never better than
 * weak, and one the policy accepts is at least medium only when its estimate says so.
 */
export function passwordStrength(raw: string): Strength {
  if (!raw) return "none";
  if (!passwordAcceptable(raw)) return "weak";
  const bits = passwordBits(raw);
  if (bits < 45) return "weak";
  if (bits < 65) return "medium";
  return "strong";
}

/* --- Handle ------------------------------------------------------------------ */

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;

/** `RESERVED` in `@wefaber/accounts` plus LearnIt's own (`reservedHandles` in api/src/accounts/index.ts). */
const RESERVED_HANDLES: ReadonlySet<string> = new Set([
  "admin",
  "soporte",
  "sistema",
  "root",
  "api",
  "www",
  "wefaber",
  "learnit",
]);

const HANDLE_PATTERN = /^[a-z0-9][a-z0-9_.-]*$/;

export type HandleProblem = "length" | "charset" | "reserved";

/** What the account core stores: trimmed and lower-cased. */
export const normaliseHandle = (raw: string): string => raw.trim().toLowerCase();

/** `null` when the handle is acceptable (availability is the server's call), otherwise the first rule it breaks. */
export function handleProblem(raw: string): HandleProblem | null {
  const handle = normaliseHandle(raw);
  if (handle.length < HANDLE_MIN || handle.length > HANDLE_MAX) return "length";
  if (!HANDLE_PATTERN.test(handle)) return "charset";
  if (RESERVED_HANDLES.has(handle)) return "reserved";
  return null;
}
