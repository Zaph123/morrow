"use client";

import { useEffect, useId, useState } from "react";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { ResponsiveDialogDrawer } from "@/components/ui/responsive-dialog-drawer";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { hasUnsavedWork } from "@/hooks/use-unsaved-work";
import { Alert } from "@/components/arc/alert/alert";

export function SidebarSignOut({ collapsed = false }: { collapsed?: boolean }) {
  const tooltipId = useId();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    const client = createSupabaseBrowserClient();
    if (!client) return;
    let active = true;
    void client.auth
      .getUser()
      .then(({ data, error: userError }) => {
        if (active) setSignedIn(!userError && !!data.user);
      })
      .catch(() => {
        if (active) setSignedIn(false);
      });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) =>
      setSignedIn(!!session),
    );
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    const client = createSupabaseBrowserClient();
    if (!client) {
      setError(
        "Account services are unavailable. You remain signed in; device-local work has not changed.",
      );
      return;
    }
    setBusy(true);
    setError("");
    let signOutError: { message: string } | null = null;
    try {
      ({ error: signOutError } = await client.auth.signOut({
        scope: "local",
      }));
    } catch {
      setBusy(false);
      setError(
        "Sign out did not complete. You remain signed in; device-local work has not changed.",
      );
      return;
    }
    setBusy(false);
    if (signOutError) {
      setError(
        "Sign out did not complete. You remain signed in; device-local work has not changed.",
      );
      return;
    }
    await fetch("/auth/recovery/clear", { method: "POST" }).catch(
      () => undefined,
    );
    setOpen(false);
    router.replace("/sign-in");
    router.refresh();
  }

  if (!signedIn) return null;

  return (
    <>
      <Button
        variant="ghost"
        size={collapsed ? "icon" : "default"}
        aria-label="Sign out"
        aria-describedby={collapsed ? tooltipId : undefined}
        className={collapsed
          ? "sidebar-sign-out relative size-11 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
          : "w-full justify-start gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"}
        onClick={() => {
          setError("");
          setConfirmDiscard(false);
          setOpen(true);
        }}
      >
        <LogOut className="size-5" aria-hidden="true" />
        {collapsed ? null : <span>Sign out</span>}
        {collapsed ? (
          <span id={tooltipId} className="sidebar-tooltip" role="tooltip">
            Sign out
          </span>
        ) : null}
      </Button>
      <ResponsiveDialogDrawer
        open={open}
        onRequestClose={() => {
          setOpen(false);
          return true;
        }}
        title={confirmDiscard ? "Unsaved changes" : "Sign out of Morrow?"}
        description={confirmDiscard ? "Your unsaved changes will be lost if you sign out. Save or copy them first, or choose to sign out anyway." : "Your saved ideas and drafts will remain in this browser."}
      >
        <div className="space-y-4">
          {error && (
            <Alert variant="inline" tone="danger">
              {error}
            </Alert>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              className="min-h-11"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="min-h-11"
              disabled={busy}
              onClick={() => { if (!confirmDiscard && hasUnsavedWork()) { setConfirmDiscard(true); return; } void signOut(); }}
            >
              {busy ? "Signing out…" : confirmDiscard ? "Sign out anyway" : "Sign out"}
            </Button>
          </div>
        </div>
      </ResponsiveDialogDrawer>
    </>
  );
}
