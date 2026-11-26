import { describe, expect, test } from "bun:test";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  checkPassword,
  createAccounts,
} from "@wefaber/accounts";
import {
  HANDLE_MAX,
  HANDLE_MIN,
  PASSWORD_MAX,
  PASSWORD_MIN,
  handleProblem,
  passwordAcceptable,
  passwordRules,
  passwordStrength,
} from "@shared/auth-rules";

// The package keeps its common-password and reserved lists private, so the mirror is pinned by behaviour:
// both sides are run against the same samples and must agree.
describe("password rules mirror @wefaber/accounts", () => {
  test("length limits are the package's", () => {
    expect(PASSWORD_MIN).toBe(MIN_PASSWORD_LENGTH);
    expect(PASSWORD_MAX).toBe(MAX_PASSWORD_LENGTH);
  });

  const samples = [
    "",
    "corta",
    "abcdefghij",
    "ABCDEFGHIJ",
    "1234567890",
    "Password",
    "PASSWORD1",
    "password1",
    "Contraseña",
    "contraseña",
    "learnit12345",
    "LearnIt12345",
    "Correcto-Caballo-9",
    "a".repeat(200),
    `Aa1${"x".repeat(198)}`,
    "abcdefghi1",
  ];
  for (const sample of samples) {
    test(`agrees on ${JSON.stringify(sample.slice(0, 20))} (${sample.length})`, () => {
      expect(passwordAcceptable(sample)).toBe(checkPassword(sample, ["learnit12345"]).ok);
    });
  }

  test("strength is weak whenever the policy refuses and strong for a long mixed passphrase", () => {
    expect(passwordStrength("")).toBe("none");
    expect(passwordStrength("corta")).toBe("weak");
    expect(passwordStrength("abcdefghij")).toBe("weak");
    expect(passwordStrength("Correcto-Caballo-9")).toBe("strong");
  });

  test("rules report each requirement on its own", () => {
    expect(passwordRules("").every((r) => !r.met)).toBe(true);
    const byId = Object.fromEntries(passwordRules("abcdefghij").map((r) => [r.id, r.met]));
    expect(byId).toEqual({ length: true, variety: false, common: true });
  });
});

describe("handle rules mirror @wefaber/accounts", () => {
  test("length limits", () => {
    expect(HANDLE_MIN).toBe(3);
    expect(HANDLE_MAX).toBe(30);
  });

  const core = createAccounts({
    store: {} as never,
    issuer: "LearnIt",
    reservedHandles: ["learnit"],
  } as never);

  const samples = [
    "",
    "ab",
    "abc",
    "a".repeat(30),
    "a".repeat(31),
    "ana maria",
    "-ana",
    "_ana",
    "Ana.M-9_x",
    "ADMIN",
    "Learnit",
    "  anna  ",
    "ñandú",
    "api",
    "WeFaber",
  ];
  for (const sample of samples) {
    test(`agrees on ${JSON.stringify(sample)}`, () => {
      expect(handleProblem(sample) === null).toBe(core.normaliseHandle(sample).ok);
    });
  }

  test("names the broken rule", () => {
    expect(handleProblem("ab")).toBe("length");
    expect(handleProblem("ana maria")).toBe("charset");
    expect(handleProblem("admin")).toBe("reserved");
    expect(handleProblem("anna")).toBeNull();
  });
});
