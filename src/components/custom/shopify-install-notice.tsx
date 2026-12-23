"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  IconAlertTriangle,
  IconBuildingStore,
  IconCircleCheck,
  IconInfoCircle,
} from "@tabler/icons-react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
      kind === "return" ? "Setting Up StoreSignal" : "Connecting To Shopify",
    text: "This takes a few seconds.",
  };
}

/** The page's words for what the install did. */
function outcomeNotice(outcome: ShopifyInstallOutcome): Notice {
  switch (outcome?.result) {
    case "created":
      return {
        tone: "done",
        title: "Your StoreSignal Account Is Ready",
        text: `We're emailing your login details to ${outcome.email}. Use them to log in below. Didn't get the email? Use Forgot Password.`,
      };
    case "email_exists":
      return {
        tone: "info",
        title: "You Already Have A StoreSignal Account",
        text: `${outcome.email} already has an account. Log in below, then open StoreSignal again from your Shopify admin to connect ${outcome.store_name}.`,
      };
    case "reconnected":
      return {
        tone: "done",
        title: `${outcome.store_name} Is Connected Again`,
        text: "Log in below to continue.",
      };
    default:
      return {
        tone: "info",
        title: "Log In To Continue",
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
        ? "Couldn't Finish With Shopify"
        : "Couldn't Start With Shopify",
    text: message,
  };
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
 * While the backend works, a setup screen takes the place of the login
 * form (children); the form comes in once the work is done.
 */
export function ShopifyInstallNotice({
  children,
}: {
  children: React.ReactNode;
}) {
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
    sessionStorage.removeItem(SHOPIFY_INSTALL_PENDING_KEY);
    // Back on a fresh load after leaving for Shopify without finishing:
    // nothing to say, the login page is all they need.
    if (!kind) return;

    const query = new URLSearchParams(window.location.search);
    // Drop the query so a refresh can't replay it and the login form
    // doesn't carry it on to the dashboard.
    router.replace("/login");

    const work =
      kind === "return"
        ? finishShopifyInstall(query.toString()).then((answer) => {
            if (!answer.ok) return failed(kind, answer.message);
            // A reinstall: Shopify asks the owner to approve the store's
            // plan again, then sends them back to log in.
            if (
              answer.outcome.result === "reconnected" &&
              answer.outcome.plan_approval_url
            ) {
              window.location.assign(answer.outcome.plan_approval_url);
              return null;
            }
            return outcomeNotice(answer.outcome);
          })
        : startShopifyInstall(Object.fromEntries(query)).then((answer) => {
            if (!answer.ok) return failed(kind, answer.message);
            if (answer.authorizeUrl) {
              sessionStorage.setItem(SHOPIFY_INSTALL_PENDING_KEY, "1");
              window.location.assign(answer.authorizeUrl);
              return null;
            }
            return {
              tone: "info" as const,
              title: "Log In To Open StoreSignal",
              text: "This Shopify store is already connected to StoreSignal.",
            };
          });
    work.then((next) => {
      if (next) setNotice(next);
    });
  }, [kind, router]);

  // Back from Shopify's page restored from the browser's back/forward
  // cache: the setup screen would stay up forever.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      if (!sessionStorage.getItem(SHOPIFY_INSTALL_PENDING_KEY)) return;
      sessionStorage.removeItem(SHOPIFY_INSTALL_PENDING_KEY);
      setNotice(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const busy = notice?.tone === "busy";
  const Icon = notice && notice.tone !== "busy" ? ICONS[notice.tone] : null;
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        {busy ? (
          <motion.div
            key="setup"
            role="status"
            className="flex flex-col items-center gap-6 py-10 text-center"
            exit={{ opacity: 0, y: -12, transition: { duration: 0.15 } }}
          >
            {/* Store icon inside a turning ring while the backend works. */}
            <div className="relative flex size-24 items-center justify-center rounded-full bg-primary/5">
              <span
                className="absolute inset-0 animate-spin rounded-full border-2 border-primary/15 border-t-primary"
                aria-hidden
              />
              <div className="flex size-16 items-center justify-center rounded-full bg-primary/10">
                <IconBuildingStore
                  className="size-7 text-primary"
                  aria-hidden
                />
              </div>
            </div>
            <div className="flex flex-col items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {notice.title}
              </h1>
              <p className="text-sm text-muted-foreground">{notice.text}</p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="login"
            initial={{ opacity: 0, y: 12 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { type: "spring", bounce: 0, duration: 0.4 },
            }}
          >
            {notice && (
              <Card
                className="mb-6"
                role={notice.tone === "error" ? "alert" : "status"}
              >
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    {Icon && (
                      <Icon
                        className={
                          notice.tone === "error"
                            ? "size-5 text-destructive"
                            : "size-5 text-primary"
                        }
                        aria-hidden
                      />
                    )}
                    {notice.title}
                  </CardTitle>
                  <CardDescription>{notice.text}</CardDescription>
                </CardHeader>
              </Card>
            )}
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
