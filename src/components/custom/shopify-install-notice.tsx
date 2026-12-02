"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
} from "@tabler/icons-react";

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { SHOPIFY_INSTALL_PENDING_KEY } from "@/lib/config";
import {
  finishShopifyInstall,
  shopifyQueryKind,
  startShopifyInstall,
  type ShopifyInstallOutcome,
} from "@/lib/shopify-install";

type Notice = {
  tone: "busy" | "done" | "info" | "error";
  title: string;
  text: string;
};

const ICONS = {
  done: IconCircleCheck,
  info: IconInfoCircle,
  error: IconAlertTriangle,
} as const;

/** Shown while the backend works on a launch or a return. */
function busyNotice(kind: "return" | "launch"): Notice {
  return {
    tone: "busy",
    title:
      kind === "return"
        ? "Finishing your Shopify install…"
        : "Connecting your Shopify store…",
    text: "This takes a few seconds.",
  };
}

/** The page's words for what the install did. */
function outcomeNotice(outcome: ShopifyInstallOutcome): Notice {
  switch (outcome?.result) {
    case "created":
      return {
        tone: "done",
        title: "Your StoreSignal account is ready",
        text: `We're setting up your workspace for ${outcome.store_name}. Your login details will arrive at ${outcome.email} in a minute, then log in below. No email? Use "Forgot password".`,
      };
    case "email_exists":
      return {
        tone: "info",
        title: "You already have a StoreSignal account",
        text: `${outcome.email} already has an account. Log in below, then open StoreSignal again from your Shopify admin to connect ${outcome.store_name}.`,
      };
    case "reconnected":
      return {
        tone: "done",
        title: `${outcome.store_name} is connected again`,
        text: "Log in below to continue.",
      };
    default:
      return {
        tone: "info",
        title: "Log in to continue",
        text: "Then open StoreSignal again from your Shopify admin.",
      };
  }
}

/** The backend's reason already says what to do next; shown as it is. */
function failed(kind: "return" | "launch", message: string): Notice {
  return {
    tone: "error",
    title:
      kind === "return"
        ? "Couldn't finish with Shopify"
        : "Couldn't start with Shopify",
    text: message,
  };
}

/** Said when the merchant comes back from Shopify without finishing. */
function notFinished() {
  toast.error("Your Shopify install wasn't finished", {
    description:
      "Open StoreSignal from your Shopify admin and approve the app to continue.",
  });
}

/**
 * Install from Shopify by a merchant who is not logged in (shown on the
 * login page, where the proxy sends them with Shopify's query):
 * 1. Launch (shop + timestamp + hmac): ask the backend to start OAuth for
 *    the shop and go to Shopify; an already connected store just logs in.
 *    (A launch kept by a logged-in connect whose session ran out is NOT
 *    used here: ShopifyOauthReturn resumes it after the user logs in, so it
 *    connects to their workspace instead of creating an account.)
 * 2. Return (code + state): finish it; the backend creates the account (or
 *    renews the token) and this says what happened.
 * Nobody is signed in here: the owner logs in with the emailed password.
 */
export function ShopifyInstallNotice() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // What this page was opened with, read once: the URL is cleaned at once.
  const [kind] = useState(() => shopifyQueryKind(searchParams));
  const [notice, setNotice] = useState<Notice | null>(() =>
    kind ? busyNotice(kind) : null,
  );
  // Shopify's query works once: handle it once, not again on a re-render.
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const leftForShopify = sessionStorage.getItem(SHOPIFY_INSTALL_PENDING_KEY);
    sessionStorage.removeItem(SHOPIFY_INSTALL_PENDING_KEY);
    if (!kind) {
      // Back on a fresh load after leaving for Shopify without finishing.
      if (leftForShopify) notFinished();
      return;
    }

    const query = new URLSearchParams(window.location.search);
    // Drop the query so a refresh can't replay it and the login form
    // doesn't carry it on to the dashboard.
    router.replace("/login");

    const work =
      kind === "return"
        ? finishShopifyInstall(query.toString()).then((answer) =>
            answer.ok
              ? outcomeNotice(answer.outcome)
              : failed(kind, answer.message),
          )
        : startShopifyInstall(Object.fromEntries(query)).then((answer) => {
            if (!answer.ok) return failed(kind, answer.message);
            if (answer.authorizeUrl) {
              sessionStorage.setItem(SHOPIFY_INSTALL_PENDING_KEY, "1");
              window.location.assign(answer.authorizeUrl);
              return null;
            }
            return {
              tone: "info" as const,
              title: "Log in to open StoreSignal",
              text: "This Shopify store is already connected to StoreSignal.",
            };
          });
    work.then((next) => {
      if (next) setNotice(next);
    });
  }, [kind, router]);

  // Back from Shopify's page restored from the browser's back/forward
  // cache: the "Connecting…" card would stay up forever.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      if (!sessionStorage.getItem(SHOPIFY_INSTALL_PENDING_KEY)) return;
      sessionStorage.removeItem(SHOPIFY_INSTALL_PENDING_KEY);
      setNotice(null);
      notFinished();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  if (!notice) return null;
  const Icon = notice.tone === "busy" ? null : ICONS[notice.tone];
  return (
    <Card className="mb-6" role={notice.tone === "error" ? "alert" : "status"}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {Icon ? (
            <Icon
              className={
                notice.tone === "error"
                  ? "size-5 text-destructive"
                  : "size-5 text-primary"
              }
              aria-hidden
            />
          ) : (
            <Spinner />
          )}
          {notice.title}
        </CardTitle>
        <CardDescription>{notice.text}</CardDescription>
      </CardHeader>
    </Card>
  );
}
