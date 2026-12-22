import { Trans } from "@lingui/react/macro";
import { Button } from "@rakazo/ui-web";
import { useEffect, useRef, useState } from "react";
import type { NavigateFunction } from "react-router-dom";
import { signInWithAccessIdentity } from "../../lib/auth/access-identity";
import { authClient } from "../../lib/auth/auth";
import { clearSpaceSelection } from "../../lib/query/rpc";

/**
 * Fork: under access identity the access proxy already authenticated this visitor, so the
 * sign-in page exchanges that for a session instead of offering its own sign-in.
 * See docs/fork-access-identity.md.
 */
type AccessOutcome = "refused" | "unavailable" | null;

/** Runs the exchange and returns what the page shows meanwhile, or null when the mode is off. */
export function useAccessIdentitySignIn(
  accessIdentity: boolean | undefined,
  navigate: NavigateFunction,
  next: string | null,
) {
  const [outcome, setOutcome] = useState<AccessOutcome>(null);
  const [attempt, setAttempt] = useState(0);
  // One exchange per attempt; navigating re-renders before this page unmounts.
  const started = useRef<number | null>(null);

  useEffect(() => {
    if (!accessIdentity || started.current === attempt) return;
    started.current = attempt;
    setOutcome(null);
    // Not cancelled on re-render: the guard means no later run would retry it.
    void signInWithAccessIdentity().then((result) => {
      if (result.kind !== "signed-in") {
        setOutcome(result.kind);
        return;
      }
      clearSpaceSelection();
      authClient.$store.notify("$sessionSignal");
      navigate(
        result.created
          ? "/onboarding"
          : next === "/integrations/setup"
            ? "/integrations/setup"
            : "/app",
      );
    });
  }, [accessIdentity, attempt, navigate, next]);

  if (!accessIdentity) return null;
  return <AccessIdentityStatus outcome={outcome} retry={() => setAttempt((n) => n + 1)} />;
}

/** What the sign-in page shows while the exchange runs or after it fails. */
function AccessIdentityStatus({ outcome, retry }: { outcome: AccessOutcome; retry: () => void }) {
  if (outcome === "unavailable")
    return (
      <div role="alert" className="w-full text-center">
        <p>
          <Trans>Could not reach the server</Trans>
        </p>
        <Button type="button" variant="outline" onClick={retry}>
          <Trans>Retry</Trans>
        </Button>
      </div>
    );
  if (outcome === "refused")
    return (
      <p role="alert" className="w-full text-center">
        <Trans>Sign in through your organisation's portal</Trans>
      </p>
    );
  return (
    <p role="status">
      <Trans>Loading…</Trans>
    </p>
  );
}
