import { can, type SessionIdentity } from "@/lib/access-rules";
import type { StorePlan } from "@/lib/tenant-types";
import { visibleNavItems } from "@/lib/sidebar-navs";

/**
 * The portal tour: what it points at, in order, and what it says.
 *
 * Steps find their element by `data-tour`, so the tour does not depend on
 * class names or layout. Each step lists its targets in order of
 * preference; the first one on screen is highlighted.
 */
export type PortalTourStep = {
  id: string;
  title: string;
  body: string;
  /** Short bullet points under the body. */
  tips?: string[];
  /** `data-tour` values, most specific first. Empty: a centred card. */
  targets: string[];
  /** An extra line, keyed by target, for when that target is the one shown. */
  hints?: Record<string, string>;
  /** Drop the step when none of its targets is on screen. */
  optional?: boolean;
  /** The page the tour opens while this step shows. */
  path?: string;
};

/** The `data-tour` value of the phone's menu button. */
export const MOBILE_MENU_TARGET = "mobile-menu";

/** `/helpdesk?filter=unread` → `/helpdesk`. */
export function pathOf(url: string) {
  return url.split("?")[0] || "/";
}

/**
 * The portal tour: five everyday jobs, each shown on the page where it is
 * done — the tour opens it. Ordered for a new user: the plan that pays for
 * AI replies, what the AI answers from, then chats and tickets, and the SLA
 * targets those tickets are held to. A job is
 * left out when the role can't open its page, or its button isn't there
 * (no permission to create tickets, say), or the store's plan closes it: a
 * paused store keeps only billing, and live chat needs its plan feature.
 * An unknown plan leaves every job in.
 */
export function buildPortalTourSteps(
  user: SessionIdentity | null | undefined,
  plan?: StorePlan,
): PortalTourStep[] {
  const paused = plan !== undefined && plan.plan_name === null;
  const nav = visibleNavItems(user);
  const navItem = (key: string) =>
    nav.find((item) => (item.subSidebarKey ?? item.url) === key);
  const support = navItem("/support");
  const helpdesk = navItem("helpdesk");
  const knowledge = navItem("/knowledge");
  // Settings is the owner's and managers' (the setup permission).
  const settings = navItem("settings");
  // Billing is the store owner's alone.
  const billing = navItem("settings") && can(user, undefined);

  const jobs: PortalTourStep[] = [];
  if (billing) {
    jobs.push({
      id: "billing",
      title: "Plan and balance",
      body: "Your plan adds to your balance every month; AI replies use it.",
      tips: [
        "Choose or change your plan here; “Add Balance” tops up. Unused balance carries forward.",
        "With no balance left, the AI stops replying.",
      ],
      targets: ["billing-plans", "billing-buy-credits"],
      optional: true,
      path: "/settings/billing",
    });
  }
  if (knowledge && !paused) {
    jobs.push({
      id: "add-knowledge",
      title: "Teach the AI",
      body: "Add website pages, documents, FAQs or articles. The AI answers from them.",
      tips: [
        "Once something is added, “Test AI” shows how it would answer a question.",
      ],
      targets: ["knowledge-add"],
      optional: true,
      path: knowledge.url,
    });
  }
  if (support && !paused && plan?.plan_features?.live_chat !== false) {
    jobs.push({
      id: "live-chat",
      title: "Reply to live chats",
      body: "The AI answers shoppers here. Open a chat and press “Take Over” to reply.",
      tips: ["“Hand Back To AI” returns the chat when you're done."],
      targets: ["support-chat-row", "support-empty"],
      // A new store has no chats to open yet.
      hints: {
        "support-empty":
          "No chats yet: they show up here when shoppers message your store.",
      },
      optional: true,
      path: support.url,
    });
  }
  if (helpdesk && !paused) {
    jobs.push({
      id: "create-ticket",
      title: "Create a ticket",
      body: "Raise a ticket on a customer's behalf. It lands in the open queue.",
      tips: [
        "From a live chat, “Create Ticket” raises one for that conversation; “Draft With AI” fills it in.",
      ],
      // Below xl the button sits in the list title's menu instead.
      targets: ["helpdesk-create", "helpdesk-views-menu"],
      hints: {
        "helpdesk-views-menu":
          "Click this dropdown, then “Create Ticket” to create a ticket.",
      },
      optional: true,
      path: helpdesk.url,
    });
  }
  if (settings && !paused && plan?.plan_features?.sla_policies !== false) {
    jobs.push({
      id: "sla-policies",
      title: "Set SLA policies",
      body: "SLAs set how quickly your team must reply to and resolve tickets. The Helpdesk then tracks each ticket's deadlines and flags the ones that are missed.",
      tips: ["“Add SLA Policy” sets reply and resolution targets for a tag."],
      targets: ["sla-add"],
      optional: true,
      path: "/settings/sla",
    });
  }

  return [
    {
      id: "welcome",
      title: "Welcome to StoreSignal",
      body: "A quick look at the things you'll do here. Press Next and we'll take you to each one.",
      targets: [],
    },
    ...jobs,
    {
      id: "user-menu",
      title: "You're all set",
      body: "That's the tour. Want to see it again? Click your profile here and choose “Take the Portal Tour”.",
      targets: ["user-menu", MOBILE_MENU_TARGET],
    },
  ];
}

/** The element to highlight for a step: the first target that is on screen. */
export function findTourTarget(
  step: PortalTourStep,
  root: ParentNode = document,
): { element: HTMLElement; target: string } | null {
  for (const target of step.targets) {
    const candidates = root.querySelectorAll<HTMLElement>(
      `[data-tour="${target}"]`,
    );
    for (const element of candidates) {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return { element, target };
    }
  }
  return null;
}

export type Rect = { top: number; left: number; width: number; height: number };
export type Placement = "right" | "bottom" | "top" | "left" | "center";

/**
 * Where the card goes beside a highlighted rect: the first side it fits on
 * (right first, since most targets are in the left-hand sidebar), clamped
 * into the viewport. With no room on any side, or no target, it is centred.
 */
export function placeTourCard(
  target: Rect | null,
  card: { width: number; height: number },
  viewport: { width: number; height: number },
  { gap = 12, margin = 12 } = {},
): { top: number; left: number; placement: Placement } {
  const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(value, min), Math.max(min, max));
  const centred = {
    top: clamp((viewport.height - card.height) / 2, margin, viewport.height),
    left: clamp((viewport.width - card.width) / 2, margin, viewport.width),
    placement: "center" as const,
  };
  if (!target) return centred;

  const maxTop = viewport.height - card.height - margin;
  const maxLeft = viewport.width - card.width - margin;
  const alignedTop = clamp(target.top, margin, maxTop);
  const alignedLeft = clamp(
    target.left + target.width / 2 - card.width / 2,
    margin,
    maxLeft,
  );

  const right = target.left + target.width + gap;
  if (right + card.width + margin <= viewport.width) {
    return { top: alignedTop, left: right, placement: "right" };
  }
  const below = target.top + target.height + gap;
  if (below + card.height + margin <= viewport.height) {
    return { top: below, left: alignedLeft, placement: "bottom" };
  }
  const above = target.top - gap - card.height;
  if (above >= margin) {
    return { top: above, left: alignedLeft, placement: "top" };
  }
  const left = target.left - gap - card.width;
  if (left >= margin) {
    return { top: alignedTop, left, placement: "left" };
  }
  return centred;
}
