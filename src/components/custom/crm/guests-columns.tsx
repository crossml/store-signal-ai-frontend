"use client";

import { type ColumnDef } from "@tanstack/react-table";
import { IconMessageChatbot } from "@tabler/icons-react";

import { Typography } from "@/components/ui/typography";
import { CustomerAvatar } from "@/components/custom/customer-avatar";
import { TonePill, activityTime } from "@/components/custom/crm/detail-panels";
import { formatEngaged } from "@/components/custom/crm/shopper-journey";
import type { GuestRow } from "@/redux/api-slice/guest-slice";

function Muted({ children }: { children: React.ReactNode }) {
  return <Typography variant="muted">{children}</Typography>;
}

// The phone keeps the guest and when they were last seen; the tablet adds
// visits and time on site; the desktop shows everything.
const FROM_TABLET = "max-md:hidden";
const FROM_DESKTOP = "max-xl:hidden";
const NUMBER_COLUMN = "w-28 text-right";

export function getGuestColumns(): ColumnDef<GuestRow>[] {
  return [
    {
      id: "guest",
      header: "Guest",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          {/* No name, so the avatar shows its plain person icon. */}
          <CustomerAvatar size="size-8" />
          <Typography variant="small" as="p" className="truncate">
            {row.original.label}
          </Typography>
        </div>
      ),
    },
    {
      id: "first_seen",
      header: "First Seen",
      meta: { headClassName: FROM_DESKTOP, cellClassName: FROM_DESKTOP },
      cell: ({ row }) =>
        row.original.first_seen ? (
          activityTime(row.original.first_seen)
        ) : (
          <Muted>—</Muted>
        ),
    },
    {
      id: "last_seen",
      header: "Last Seen",
      cell: ({ row }) =>
        row.original.last_seen ? (
          activityTime(row.original.last_seen)
        ) : (
          <Muted>—</Muted>
        ),
    },
    {
      id: "visits",
      header: "Visits",
      meta: {
        headClassName: `${NUMBER_COLUMN} ${FROM_TABLET}`,
        cellClassName: `text-right tabular-nums ${FROM_TABLET}`,
      },
      cell: ({ row }) => row.original.visits.toLocaleString(),
    },
    {
      id: "time_on_site",
      header: "Time On Site",
      meta: {
        headClassName: `${NUMBER_COLUMN} ${FROM_TABLET}`,
        cellClassName: `text-right tabular-nums ${FROM_TABLET}`,
      },
      cell: ({ row }) => formatEngaged(row.original.engaged_ms),
    },
    {
      id: "cart_adds",
      header: "Cart Adds",
      meta: {
        headClassName: `${NUMBER_COLUMN} ${FROM_DESKTOP}`,
        cellClassName: `text-right tabular-nums ${FROM_DESKTOP}`,
      },
      cell: ({ row }) => row.original.cart_adds.toLocaleString(),
    },
    {
      id: "chat",
      header: "Chat",
      meta: { headClassName: FROM_DESKTOP, cellClassName: FROM_DESKTOP },
      cell: ({ row }) =>
        row.original.has_chat ? (
          <TonePill tone="topic">
            <IconMessageChatbot />
            Chatted
          </TonePill>
        ) : (
          <Muted>—</Muted>
        ),
    },
  ];
}
