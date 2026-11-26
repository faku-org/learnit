import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { handleProblem, normaliseHandle } from "@shared/auth-rules";
import { Input } from "@/components/ui/input";
import { checkHandle } from "@/lib/api";

type Availability = "idle" | "checking" | "available" | "taken";

const DEBOUNCE_MS = 400;

/**
 * Sign-up handle: the same rules the server runs (`@shared/auth-rules`) are checked as you type; only a handle
 * that passes them is asked about to the server for availability. A failed check never blocks: `register` decides.
 */
export function HandleField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const hintId = useId();
  const [availability, setAvailability] = useState<Availability>("idle");
  const problem = value.trim() === "" ? null : handleProblem(value);

  useEffect(() => {
    if (value.trim() === "" || handleProblem(value) !== null) {
      setAvailability("idle");
      return;
    }
    let stale = false;
    setAvailability("checking");
    const timer = setTimeout(() => {
      checkHandle(normaliseHandle(value))
        .then(
          (res) =>
            !stale &&
            setAvailability(
              res.available ? "available" : res.available === false ? "taken" : "idle",
            ),
        )
        .catch(() => !stale && setAvailability("idle"));
    }, DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [value]);

  const message = problem
    ? t(`auth.handleProblem.${problem}`)
    : availability === "taken"
      ? t("auth.handleTaken")
      : availability === "available"
        ? t("auth.handleAvailable")
        : t("auth.handleHint");
  const invalid = problem !== null || availability === "taken";

  return (
    <div className="text-xs text-muted-foreground">
      <label className="block">
        {t("auth.handle")}
        <Input
          className="mt-1"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
          aria-describedby={hintId}
          required
        />
      </label>
      <span
        id={hintId}
        role="status"
        aria-live="polite"
        className={invalid ? "mt-1 block text-destructive" : "mt-1 block"}
      >
        {message}
      </span>
    </div>
  );
}
