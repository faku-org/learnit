import { useEffect, useState } from "react";
import { DatabaseZap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isApiReady, onDbUnavailable } from "@/lib/api";
import "@/lib/i18n";

const RECHECK_MS = 5000;

/**
 * Global notice for "the API is up but its database is not". Shown when any request comes back
 * `db_unavailable` or when `/api/ready` says so on load, and cleared on its own once `/api/ready` is OK again.
 */
export function DbStatusBanner() {
  const { t } = useTranslation();
  const [down, setDown] = useState(false);

  useEffect(() => {
    let alive = true;
    void isApiReady().then((ok) => alive && setDown(!ok));
    const off = onDbUnavailable(() => setDown(true));
    return () => {
      alive = false;
      off();
    };
  }, []);

  useEffect(() => {
    if (!down) return;
    let alive = true;
    const timer = setInterval(() => {
      void isApiReady().then((ok) => alive && ok && setDown(false));
    }, RECHECK_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [down]);

  if (!down) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-3 bg-destructive px-4 py-2 text-sm text-destructive-foreground"
    >
      <DatabaseZap size={16} aria-hidden />
      <span>{t("status.dbDown")}</span>
      <button
        type="button"
        className="underline underline-offset-2"
        onClick={() =>
          void isApiReady()
            .then((ok) => ok && setDown(false))
            .catch(() => {})
        }
      >
        {t("status.retry")}
      </button>
    </div>
  );
}
