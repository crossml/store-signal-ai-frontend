"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { IconX } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { isAuthPage } from "@/lib/auth-routes";
import {
  buildPortalTourSteps,
  findTourTarget,
  MOBILE_MENU_TARGET,
  pathOf,
  placeTourCard,
  type Placement,
  type Rect,
} from "@/lib/portal-tour";
import { cn } from "@/lib/utils";
import {
  closeTour,
  FetchPortalTour,
  openTour,
  UpdatePortalTour,
  type PortalTourStatus,
} from "@/redux/api-slice/portal-tour-slice";
import { useStorePlan } from "@/hooks/use-plan-feature";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

/** Room left around the highlighted element. */
const SPOTLIGHT_PADDING = 6;
/** How often the tour looks for elements still loading. */
const RESOLVE_INTERVAL_MS = 250;
/** Marks a part of a page still loading what a step points at. */
const PENDING_SELECTOR = "[data-tour-pending]";

/** Whether a page is showing a loading marker (`data-tour-pending`). */
function pagePending() {
  for (const element of document.querySelectorAll<HTMLElement>(
    PENDING_SELECTOR,
  )) {
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return true;
  }
  return false;
}

/**
 * Starts the portal tour the first time it applies, and renders it while
 * it is open.
 *
 * It starts once the user is past onboarding and the portal has loaded, so
 * it begins on the screen they land on after the setup wizard — not over
 * it — and only when they have no recorded outcome. Anyone can replay it
 * from the user menu.
 *
 * Mounted once in the main layout.
 */
export function PortalTour() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { data: session, status: sessionStatus } = useSession();
  const user = session?.user;
  const userId = user?.user_id ?? null;
  const {
    FetchPortalTourIsLoading,
    FetchPortalTourIsSuccess,
    FetchPortalTourData,
    FetchPortalTourUserId,
  } = useAppSelector(
    (state) => state.GetPortalTourReducer.FetchPortalTourState,
  );
  const open = useAppSelector((state) => state.GetPortalTourReducer.TourOpen);
  const { GetStoresIsLoading } = useAppSelector(
    (state) => state.GetStoresReducer.GetStoresState,
  );

  const portalReady =
    sessionStatus === "authenticated" &&
    !!user?.company_code &&
    !user.onboarding_pending &&
    !isAuthPage(pathname) &&
    !GetStoresIsLoading;

  useEffect(() => {
    if (
      !portalReady ||
      FetchPortalTourIsLoading ||
      FetchPortalTourUserId === userId
    ) {
      return;
    }
    void dispatch(FetchPortalTour(userId));
  }, [
    dispatch,
    portalReady,
    FetchPortalTourIsLoading,
    FetchPortalTourUserId,
    userId,
  ]);

  // A new user: no outcome recorded yet.
  const due =
    portalReady && FetchPortalTourIsSuccess && !FetchPortalTourData.status;
  useEffect(() => {
    if (!due) return;
    // Never over a dialog the user is in — a store connect finishing, say:
    // it starts once that is closed.
    const dialogOpen = () =>
      !!document.querySelector('[role="dialog"], [role="alertdialog"]');
    if (!dialogOpen()) {
      dispatch(openTour());
      return;
    }
    const timer = window.setInterval(() => {
      if (dialogOpen()) return;
      window.clearInterval(timer);
      dispatch(openTour());
    }, 500);
    return () => window.clearInterval(timer);
  }, [dispatch, due]);

  if (!open || !portalReady) return null;
  return <PortalTourOverlay pathname={pathname} />;
}

function sameTarget(
  a: { rect: Rect; name: string } | null,
  b: { rect: Rect; name: string } | null,
) {
  if (!a || !b) return a === b;
  return (
    a.name === b.name &&
    a.rect.top === b.rect.top &&
    a.rect.left === b.rect.left &&
    a.rect.width === b.rect.width &&
    a.rect.height === b.rect.height
  );
}

function PortalTourOverlay({ pathname }: { pathname: string | null }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { data: session } = useSession();
  const plan = useStorePlan();
  // Fixed for one run of the tour.
  const [candidates] = useState(() =>
    buildPortalTourSteps(session?.user, plan),
  );
  // Every step shows until the user moves on; none is skipped on a timer.
  const [position, setPosition] = useState(0);

  const [target, setTarget] = useState<{ rect: Rect; name: string } | null>(
    null,
  );
  const [card, setCard] = useState<{
    top: number;
    left: number;
    placement: Placement;
  } | null>(null);
  // The step's page is still loading its element.
  const [pending, setPending] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);

  const step = candidates[position] ?? null;
  const index = position;
  const total = candidates.length;
  const isFirst = position === 0;
  const isLast = position === candidates.length - 1;

  // Load the tour's pages up front, so moving to the next one is quick.
  useEffect(() => {
    for (const item of candidates) {
      if (item.path) router.prefetch(item.path);
    }
  }, [candidates, router]);

  // Open the step's page, if it has one.
  // Once per step: a link that redirects (an area's first page) must not
  // be followed again on every change of page.
  const openedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!step?.path || openedRef.current === step.id) return;
    openedRef.current = step.id;
    if (pathOf(step.path) !== pathname) router.push(step.path);
  }, [step, pathname, router]);

  const measure = useCallback(() => {
    if (!step) return;
    const found = findTourTarget(step);
    const rect = found?.element.getBoundingClientRect();
    const nextTarget =
      found && rect
        ? {
            name: found.target,
            rect: {
              top: rect.top - SPOTLIGHT_PADDING,
              left: rect.left - SPOTLIGHT_PADDING,
              width: rect.width + SPOTLIGHT_PADDING * 2,
              height: rect.height + SPOTLIGHT_PADDING * 2,
            },
          }
        : null;
    setTarget((current) =>
      sameTarget(current, nextTarget) ? current : nextTarget,
    );
    const cardEl = cardRef.current;
    // The step's page is still loading its element: the card stays where
    // it was rather than jumping to the centre, and glides over once the
    // element is there.
    const loading = !!step.optional && !nextTarget && pagePending();
    setPending(loading);
    if (cardEl && !(loading && cardEl.style.top)) {
      const next = placeTourCard(
        nextTarget?.rect ?? null,
        { width: cardEl.offsetWidth, height: cardEl.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      );
      setCard((current) =>
        current &&
        current.top === next.top &&
        current.left === next.left &&
        current.placement === next.placement
          ? current
          : next,
      );
    }
  }, [step]);

  // Bring the step's element on screen, place the spotlight and card, and
  // follow the element as the page loads, resizes, scrolls or re-lays out
  // (a page the tour just opened can still be drawing it).
  useEffect(() => {
    if (!step) return;
    let scrolled = false;
    const track = () => {
      const element = findTourTarget(step)?.element;
      if (element && !scrolled) {
        scrolled = true;
        element.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
      measure();
    };
    const frame = requestAnimationFrame(track);
    const timer = window.setInterval(track, RESOLVE_INTERVAL_MS);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step, measure]);

  const finish = useCallback(
    (outcome: PortalTourStatus) => {
      dispatch(closeTour());
      void dispatch(
        UpdatePortalTour({
          status: outcome,
          last_step: step?.id ?? "",
        }),
      );
    },
    [dispatch, step],
  );

  const goNext = useCallback(() => {
    if (isLast) finish("completed");
    else setPosition(position + 1);
  }, [isLast, finish, position]);
  const goPrevious = useCallback(() => {
    if (!isFirst) setPosition(position - 1);
  }, [isFirst, position]);

  // Keyboard: Esc closes it, the arrow keys move between steps.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish("dismissed");
      } else if (event.key === "ArrowRight") {
        goNext();
      } else if (event.key === "ArrowLeft") {
        goPrevious();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finish, goNext, goPrevious]);

  // Focus moves to the card on every step, and back where it was after.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => previous?.focus?.();
  }, []);
  useEffect(() => {
    if (!step) return;
    // After the frame: a menu that opened the tour returns focus to its
    // trigger as it closes, which would otherwise win.
    const frame = requestAnimationFrame(() =>
      primaryRef.current?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [step]);

  if (!step) return null;

  // An optional step whose page is still loading its element. The card
  // stays up meanwhile — hiding it blinked the tour out and took keyboard
  // focus off "Next". An element that isn't there gets a centred card.
  const waiting = pending;
  const tips = step.tips ?? [];

  // Reached through the phone's menu button rather than the element itself.
  const viaMenu =
    target?.name === MOBILE_MENU_TARGET &&
    step.targets[0] !== MOBILE_MENU_TARGET;

  return createPortal(
    <div className="fixed inset-0 z-[100]" data-portal-tour="">
      {/* Holds the page still while the tour is up: clicks behind the
          card would navigate away from the element being explained. */}
      <div aria-hidden className="absolute inset-0" />
      {target ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-lg ring-2 ring-primary transition-all duration-200 ease-out motion-reduce:transition-none"
          style={{
            top: target.rect.top,
            left: target.rect.left,
            width: target.rect.width,
            height: target.rect.height,
            boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.55)",
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-black/55" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="portal-tour-title"
        aria-describedby="portal-tour-body"
        aria-busy={waiting}
        className={cn(
          "absolute flex w-[min(24rem,calc(100vw-1.5rem))] flex-col gap-3 rounded-xl border bg-popover p-4 text-popover-foreground shadow-2xl",
          "transition-[top,left] duration-200 ease-out motion-reduce:transition-none",
          // Invisible for the first measurement, so it never flashes at 0,0.
          !card && "invisible",
        )}
        style={card ? { top: card.top, left: card.left } : undefined}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              Step {index + 1} of {total}
              {/* The step's page is still loading what it points at. */}
              {waiting && <Spinner className="size-3" />}
            </span>
            <h2 id="portal-tour-title" className="text-base font-semibold">
              {step.title}
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Close tour"
            className="-mr-1 -mt-1"
            onClick={() => finish("dismissed")}
          >
            <IconX />
          </Button>
        </div>

        {/* Scrolls on its own when a step has a lot to say on a short
            screen, so the buttons below always stay in reach. */}
        <div
          id="portal-tour-body"
          className="-mr-2 flex max-h-[min(18rem,45svh)] flex-col gap-2 overflow-y-auto pr-2 text-sm text-muted-foreground"
        >
          <p className="text-foreground/90">{step.body}</p>
          {tips.length > 0 && (
            <ul className="flex list-disc flex-col gap-1 pl-4 marker:text-primary">
              {tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          )}
          {target && step.hints?.[target.name] && (
            <p>{step.hints[target.name]}</p>
          )}
          {viaMenu && <p>Open the menu (top left) to find it.</p>}
        </div>

        <div
          aria-hidden
          className="flex h-1 overflow-hidden rounded-full bg-muted"
          // The progress bar is the step counter above, drawn.
        >
          {/* One bar for the whole tour: a long one has too many steps
              for a segment each. */}
          <span
            className="h-1 rounded-full bg-primary transition-[width] duration-200 motion-reduce:transition-none"
            style={{ width: `${((index + 1) / Math.max(total, 1)) * 100}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          {/* On every step, the last one too: the tour can be left at any
              point. */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 text-muted-foreground"
            onClick={() => finish("skipped")}
          >
            Skip Tour
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isFirst}
              onClick={goPrevious}
            >
              Previous
            </Button>
            <Button ref={primaryRef} type="button" size="sm" onClick={goNext}>
              {isLast ? "Finish" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
