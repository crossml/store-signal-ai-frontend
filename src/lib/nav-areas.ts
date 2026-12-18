import type { ComponentType } from "react";

import {
  IconAdjustmentsSpark,
  IconAutomaticGearbox,
  // IconBrandFacebook,
  // IconBrandInstagram,
  // IconBrandMessenger,
  IconBrandWhatsapp,
  IconMail,
  IconAddressBook,
  IconBrandMeta,
  IconBuildingSkyscraper,
  // IconChecklist,
  IconClockHour4,
  IconClockShield,
  IconImageGeneration,
  IconHeadset,
  IconInbox,
  IconMessageCircle,
  IconMessages,
  IconSocial,
  // IconSend,
  IconSettings,
  IconShield,
  IconBuildingStore,
  IconPlugConnected,
  IconSpeakerphone,
  IconTags,
  IconUserHexagon,
  IconUsers,
  IconUserCheck,
  // IconFlag,
  IconMoodSad,
  IconUserOff,
  IconMailOpened,
  IconUsersGroup,
  IconUserQuestion,
  IconShoppingBag,
  IconVolume,
  type Icon,
  IconChartBar,
  IconCreditCard,
  IconPackage,
  IconReceipt,
} from "@tabler/icons-react";

import { CreateTicketAction } from "@/components/custom/helpdesk/create-ticket-action";

/**
 * One screen inside a multi-screen area.
 *
 * `description` is the short line; `pageDescription` is the longer one under
 * the screen's own heading, which falls back to the short one when a screen
 * doesn't need the distinction.
 */
export type AreaSection = {
  href: string;
  title: string;
  description: string;
  pageDescription?: string;
  icon: Icon;
  items?: AreaSection[];
  /** Only the store owner sees it (billing-like pages), like Django's untagged views. */
  ownerOnly?: boolean;
};

export type NavArea = {
  href: string;
  title: string;
  description: string;
  icon: Icon;
  sections: AreaSection[];
  /** Rendered above the sub-sidebar's entries: an action the whole area shares. */
  action?: ComponentType;
};

/**
 * THE source for every multi-screen area: its sub-sidebar, where its own
 * address redirects (the first screen), and each screen's own heading all
 * read from here.
 *
 * Adding a screen is one entry plus a page file — previously its title,
 * description and icon had to be repeated in the landing array, the page
 * itself, and the sidebar nav, which is how they drifted apart.
 *
 * A section's `href` may carry a query string. Help Desk's sections are
 * filters on one screen rather than separate pages, and the nav treats
 * them the same way as any other section — `activeNavUrl` decides which of
 * a group of siblings is the more specific match.
 */
export const NAV_AREAS = {
  crm: {
    href: "/crm",
    title: "Catalog",
    description:
      "The people who shop with you, and everything you know about them.",
    icon: IconAddressBook,
    sections: [
      {
        href: "/crm/customers",
        title: "Customers",
        description:
          "Every shopper this store has, with spend and contact details.",
        pageDescription:
          "Who your best customers are and who is about to stop buying.",
        icon: IconUsersGroup,
      },
      {
        href: "/crm/guests",
        title: "Guests",
        description:
          "Shoppers who browsed without signing in, and what they did.",
        pageDescription:
          "Every shopper who browsed without signing in: how often they came back, what they looked at and whether they chatted. Once a guest logs in or gives their email in a chat, they move to Customers.",
        icon: IconUserQuestion,
      },
      {
        href: "/crm/orders",
        title: "Orders",
        description: "Every order placed, with payment and delivery state.",
        pageDescription:
          "Every order this store has taken — what was paid, what shipped, and where it got to.",
        icon: IconShoppingBag,
      },
    ],
  },

  helpdesk: {
    href: "/helpdesk",
    title: "Helpdesk",
    description: "Customer tickets, grouped by what needs doing next.",
    icon: IconHeadset,
    action: CreateTicketAction,
    sections: [
      {
        href: "/helpdesk",
        title: "All Inboxes",
        description: "Every ticket for this store.",
        icon: IconInbox,
      },
      {
        href: "/helpdesk?filter=unassigned",
        title: "Unassigned",
        description: "Tickets nobody has picked up yet.",
        icon: IconUserOff,
      },
      {
        href: "/helpdesk?filter=assigned_to_me",
        title: "Assigned To Me",
        description: "Tickets you are working on.",
        icon: IconUserCheck,
      },
      {
        href: "/helpdesk?filter=unread",
        title: "Unread",
        description: "Tickets nobody has opened yet.",
        icon: IconMailOpened,
      },
      // {
      //   href: "/helpdesk?filter=high_priority",
      //   title: "Urgent / High priority",
      //   description: "Tickets filed as urgent or high priority.",
      //   icon: IconFlag,
      // },
      {
        href: "/helpdesk?filter=negative_sentiment",
        title: "Negative Sentiment",
        description: "Tickets from customers who sound unhappy.",
        icon: IconMoodSad,
      },
      // The tag and channel views are not listed here: they come from the
      // store's own data, with their counts (see lib/helpdesk-filters).
    ],
  },

  settings: {
    href: "/settings",
    title: "Settings",
    description: "Manage your company, team, and connected platforms.",
    icon: IconSettings,
    sections: [
      {
        href: "/settings/general",
        title: "General",
        description: "Company profile — name, logo, and identity details.",
        pageDescription: "Your company's contact details, logo, and address.",
        icon: IconBuildingSkyscraper,
        ownerOnly: true,
      },
      {
        href: "/settings/staff-management",
        title: "Staff Management",
        description: "Invite teammates and choose what each one can do.",
        pageDescription:
          "Manage your company's users and their roles. New staff receive an emailed temporary password.",
        icon: IconUsers,
      },
      {
        href: "/settings/store",
        title: "Stores",
        description: "The stores connected to your company.",
        pageDescription:
          "Every store connected to your company. Switch which one the dashboard works on, limit its widget to specific IPs, or deactivate it.",
        icon: IconBuildingStore,
      },
      {
        href: "/settings/tags",
        title: "Helpdesk Tags",
        description: "The labels used to sort tickets.",
        pageDescription:
          "Label support tickets so they can be grouped, filtered and found quickly.",
        icon: IconTags,
      },
      {
        href: "/settings/sla",
        title: "SLA Policies",
        description: "How quickly tickets with a tag should be answered.",
        pageDescription:
          "Set reply and resolution targets per tag. When a ticket has several tags, the policy with the shortest target decides its SLA.",
        icon: IconClockHour4,
      },
      {
        href: "/settings/email",
        title: "Email Channel",
        description: "Turn your support mailbox into helpdesk tickets.",
        pageDescription:
          "Forward your support mailbox to Store Signal and every customer email becomes a ticket you can answer from the helpdesk.",
        icon: IconMail,
      },
      {
        href: "/settings/integrations",
        title: "Integrations",
        description:
          "Connect the tools you already use, and manage them in one place.",
        icon: IconPlugConnected,
      },
      {
        href: "/settings/ai-usage",
        title: "AI Usage",
        description: "Balance left, your plan cycle, and where it went.",
        pageDescription: "AI usage cost for this store by day and capability.",
        icon: IconChartBar,
        ownerOnly: true,
      },
      {
        href: "/settings/billing",
        title: "Plans & Billing",
        description: "Your plan, upgrades, and payments.",
        // No payment provider named here: Shopify merchants must never see
        // another checkout (App Store rule 1.2.1); the dialogs name theirs.
        pageDescription:
          "Your current plan, every plan you can move to, extra balance and past payments.",
        icon: IconCreditCard,
        ownerOnly: true,
      },
      {
        href: "/settings/billing/payments",
        title: "Payment History",
        description: "Every payment, with invoices and retries.",
        pageDescription:
          "Every payment on your account, newest first. Download an invoice for a paid one, or retry a failed one.",
        icon: IconReceipt,
        ownerOnly: true,
      },
      {
        href: "/settings/social-ai",
        title: "Social AI",
        description:
          "Connected accounts, and how the AI answers comments and DMs.",
        pageDescription:
          "The Facebook and Instagram accounts connected to Store Signal AI, and the rules the AI follows when it answers on them.",
        icon: IconBrandMeta,
        items: [
          {
            href: "/settings/social-ai/accounts",
            title: "Connected Accounts",
            description:
              "Facebook and Instagram accounts connected to Store Signal AI.",
            pageDescription:
              "Manage the Facebook and Instagram accounts connected to Store Signal AI.",
            icon: IconSocial,
          },
          // {
          //   href: "/settings/social-ai/comment-handling",
          //   title: "Comment Handling",
          //   description: "How the AI reads, classifies and acts on comments.",
          //   pageDescription:
          //     "How the AI reads, classifies and acts on every comment on your posts and ads. Each comment is tagged by intent, then handled by the rule you set for that intent.",
          //   icon: IconMessageCircle,
          // },
          // {
          //   href: "/settings/social-ai/dm-automation",
          //   title: "DM Automation",
          //   description: "How the AI handles direct messages.",
          //   pageDescription:
          //     "How the AI handles direct messages — the private, higher-trust channel where orders, support and conversions happen. Meta's messaging rules are applied on top of everything set here.",
          //   icon: IconMessages,
          // },
          // {
          //   href: "/settings/social-ai/guardrails",
          //   title: "Guardrails & Limits",
          //   description:
          //     "Rate and pacing ceilings that keep every account safe.",
          //   pageDescription:
          //     "Rate and pacing ceilings, set per connected account, that keep automation well inside spam-safe territory.",
          //   icon: IconClockShield,
          // },
          // {
          //   href: "/settings/social-ai/meta-compliance",
          //   title: "Meta Compliance",
          //   description:
          //     "The platform rails enforced on every connected account.",
          //   pageDescription:
          //     "The Meta rules enforced automatically on every connected account, so nothing you configure can put your accounts at risk.",
          //   icon: IconShield,
          // },
        ],
      },
      {
        href: "/settings/workflows",
        title: "AI Workflows",
        description: "Turn the AI's workflows on or off for this store.",
        pageDescription:
          "Everything your Sales AI and Support AI can do for your customers. Turn one off and the AI stops answering those questions for this store only; workflows that depend on it turn off with it.",
        icon: IconAutomaticGearbox,
        // Order rule screens, switched off for now:
        // items: [
        //     {
        //       href: "/settings/workflows/order-cancellation",
        //       title: "Order Cancellation",
        //       description:
        //         "The rules the AI follows when it cancels an order on your behalf.",
        //       pageDescription:
        //         "The rules and guardrails the AI follows when it cancels an order on your behalf.",
        //       icon: IconPackageOff,
        //     },
        //     {
        //       href: "/settings/workflows/order-modification",
        //       title: "Order Modification",
        //       description:
        //         "The rules the AI follows when it modifies an order on your behalf.",
        //       pageDescription:
        //         "The rules and guardrails the AI follows when it modifies an order on your behalf.",
        //       icon: IconShoppingBagEdit,
        //     },
        //     {
        //       href: "/settings/workflows/order-returns",
        //       title: "Order Returns",
        //       description:
        //         "The rules the AI follows when it processes a return on your behalf.",
        //       pageDescription:
        //         "The rules and guardrails the AI follows when it processes a return on your behalf.",
        //       icon: IconPackageImport,
        //     },
        //   ],
      },
    ],
  },

  brandVoice: {
    href: "/brand-voice",
    title: "Brand Voice",
    description:
      "Everything that shapes how the AI sounds and looks to your customers.",
    icon: IconVolume,
    sections: [
      {
        href: "/brand-voice/persona-identity",
        title: "Persona",
        description: "Who the AI is — its name, role, and how it signs off.",
        pageDescription:
          "Who the assistant is when it talks to your customers.",
        icon: IconUserHexagon,
      },
      {
        href: "/brand-voice/tone-and-style",
        title: "Tone & Style",
        description: "Presets, tone dials, and writing preferences.",
        pageDescription:
          "Define how your assistant communicates. Choose a preset and fine-tune the tone to match your brand and customers.",
        icon: IconAdjustmentsSpark,
      },
      // {
      //   href: "/brand-voice/vocabulary",
      //   title: "Vocabulary",
      //   description:
      //     "Preferred words, banned words, signature phrases, and word swaps.",
      //   pageDescription:
      //     "The specific words that make your brand sound like you — phrases to lean into, words to avoid, and swaps the AI applies.",
      //   icon: IconBook2,
      // },
      // {
      //   href: "/brand-voice/never-say-rules",
      //   title: "Never-Say Rules",
      //   description:
      //     "Language guardrails — phrases, claims, and behaviors the AI avoids.",
      //   pageDescription:
      //     "Language guardrails — the phrases, claims, and behaviors the AI avoids in conversation.",
      //   icon: IconBan,
      // },
      {
        href: "/brand-voice/ai-disclaimer",
        title: "AI Disclaimer",
        description:
          "Manage the transparency notice shown to shoppers when they interact with your AI assistant.",
        pageDescription:
          "Manage the notice that lets shoppers know they're interacting with an AI assistant.",
        icon: IconShield,
      },
      {
        href: "/brand-voice/customisation",
        title: "Widget Customisation",
        description:
          "Colors, logo, messages, and quick links for the chat widget.",
        pageDescription:
          "How the chat widget looks on your storefront — colors, branding, messages, and quick links.",
        icon: IconImageGeneration,
      },
    ],
  },

  // socialAI: {
  //   href: "/social-ai",
  //   title: "Social AI",
  //   description:
  //     "AI-handled comments and messages across your connected social accounts.",
  //   icon: IconBrandMeta,
  //   sections: [
  //     {
  //       href: "/social-ai/facebook-post",
  //       title: "Facebook Posts",
  //       description: "AI replies to comments on your Facebook posts.",
  //       icon: IconBrandFacebook,
  //     },
  //     {
  //       href: "/social-ai/facebook-messages",
  //       title: "Facebook Messages",
  //       description: "AI conversations in your Facebook page inbox.",
  //       icon: IconBrandMessenger,
  //     },
  //     {
  //       href: "/social-ai/instagram-post",
  //       title: "Instagram Posts",
  //       description: "AI replies to comments on your Instagram posts.",
  //       icon: IconBrandInstagram,
  //     },
  //     {
  //       href: "/social-ai/instagram-messages",
  //       title: "Instagram Messages",
  //       description: "AI conversations in your Instagram direct messages.",
  //       icon: IconSend,
  //     },
  //     {
  //       href: "/social-ai/comment-drafts",
  //       title: "Draft Review",
  //       description: "Review AI-drafted comment replies before they go out.",
  //       pageDescription:
  //         "Replies the AI has prepared under your Draft Automatically rules. Edit the texts if needed, then approve to send or discard — nothing is public until someone approves it.",
  //       icon: IconChecklist,
  //     },
  //   ],
  // },

  campaign: {
    href: "/campaign",
    title: "Campaign",
    description: "WhatsApp templates and campaigns for reaching customers.",
    icon: IconSpeakerphone,
    sections: [
      {
        href: "/campaign/post-sale",
        title: "Post Sale Templates",
        description:
          "Import ready-made templates for order placed, shipped, delivered, and review requests.",
        pageDescription:
          "Import Meta-ready WhatsApp templates for your order lifecycle — placed, shipped, delivered, and review requests. Once imported, they go through the same review process as any other template and show up in WhatsApp Templates.",
        icon: IconPackage,
      },
      {
        href: "/campaign/whatsapp-templates",
        title: "WhatsApp Templates",
        description: "Message templates approved for sending on WhatsApp.",
        pageDescription:
          "Manage the message templates Meta has approved — or is reviewing — for your connected WhatsApp number.",
        icon: IconBrandWhatsapp,
      },
      // {
      // href: "/campaign/email-templates",
      // title: "Email Templates",
      // description:
      // "Transactional email templates rendered through a shared HTML shell.",
      // pageDescription:
      // "Create and manage email templates for your store — offers, order updates and support notifications rendered through a branded HTML shell.",
      // icon: IconMail,
      // },
      // {
      // href: "/campaign/segments",
      // title: "Segments",
      // description: "Saved, reusable audiences a campaign can target.",
      // pageDescription:
      // "Saved, reusable audiences. Each segment narrows a platform-wide category (Abandoned Checkout, Total Spent, Last Order Date) with a time window and an optional cart-value floor.",
      // icon: IconUsersGroup,
      // },
      // {
      // href: "/campaign/campaigns",
      // title: "Campaigns",
      // description:
      // "Multi-step journeys — sends, waits and channel splits — targeting a segment.",
      // pageDescription:
      // "Multi-step outbound journeys targeting a saved segment. Each step sends one WhatsApp or email template, and the whole sequence must fit within a 24-hour span.",
      // icon: IconSpeakerphone,
      // },
    ],
  },
} as const satisfies Record<string, NavArea>;

export type NavAreaKey = keyof typeof NAV_AREAS;

/**
 * The section at `href`, with the area it belongs to. Typed as the wide
 * AreaSection so callers see optional fields that `as const` narrows away
 * on the sections which don't set them.
 */
export function findAreaSection(
  href: string,
): { key: NavAreaKey; area: NavArea; section: AreaSection } | undefined {
  for (const [key, area] of Object.entries(NAV_AREAS)) {
    // Depth-first: a section can hold its own screens, and a nested one
    // needs its heading and description found here just as much as a
    // top-level one — AreaSubPage throws when it is not.
    const section = findSection(area.sections, href);
    if (section) return { key: key as NavAreaKey, area, section };
  }
  return undefined;
}

function findSection(
  sections: readonly AreaSection[],
  href: string,
): AreaSection | undefined {
  for (const section of sections) {
    if (section.href === href) return section;
    const nested = section.items && findSection(section.items, href);
    if (nested) return nested;
  }
  return undefined;
}

/**
 * `metadata` for a screen's page file, so the browser tab title and the
 * page heading can never disagree.
 */
export function areaSectionMetadata(href: string) {
  return { title: findAreaSection(href)?.section.title };
}
