import { useId, useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { passwordRules, passwordStrength, type Strength } from "@shared/auth-rules";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const BARS: Record<Strength, number> = { none: 0, weak: 1, medium: 2, strong: 3 };
const BAR_COLOR: Record<Strength, string> = {
  none: "bg-border",
  weak: "bg-destructive",
  medium: "bg-amber-500",
  strong: "bg-emerald-500",
};

/** Live checklist of the password policy plus a strength readout. Announces the strength politely, not each keystroke. */
function PasswordFeedback({ value, id }: { value: string; id: string }) {
  const { t } = useTranslation();
  const strength = passwordStrength(value);
  return (
    <div id={id} className="mt-2 space-y-2">
      <ul className="space-y-1">
        {passwordRules(value).map((rule) => (
          <li
            key={rule.id}
            className={cn(
              "flex items-center gap-1.5",
              rule.met ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {rule.met ? <Check size={12} aria-hidden /> : <X size={12} aria-hidden />}
            <span>{t(`auth.rule.${rule.id}`)}</span>
            <span className="sr-only">{rule.met ? t("auth.ruleMet") : t("auth.ruleUnmet")}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1" aria-hidden>
          {[1, 2, 3].map((step) => (
            <span
              key={step}
              className={cn(
                "h-1 flex-1 rounded-full",
                BARS[strength] >= step ? BAR_COLOR[strength] : "bg-border",
              )}
            />
          ))}
        </div>
        <span role="status" aria-live="polite" className="min-w-16 text-right">
          {strength === "none"
            ? ""
            : t("auth.strength", { level: t(`auth.strengthLevel.${strength}`) })}
        </span>
      </div>
    </div>
  );
}

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "new-password" | "current-password";
  /** Show the policy checklist and strength (sign-up only). */
  showPolicy?: boolean;
};

export function PasswordField({ label, value, onChange, autoComplete, showPolicy = false }: Props) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const feedbackId = useId();
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="text-xs text-muted-foreground">
      <label className="block">
        {label}
        <span className="relative mt-1 block">
          <Input
            type={visible ? "text" : "password"}
            autoComplete={autoComplete}
            autoCapitalize="none"
            spellCheck={false}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-describedby={showPolicy ? feedbackId : undefined}
            className="pr-10"
            required
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
            aria-pressed={visible}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <Icon size={16} aria-hidden />
          </button>
        </span>
      </label>
      {showPolicy && <PasswordFeedback value={value} id={feedbackId} />}
    </div>
  );
}
