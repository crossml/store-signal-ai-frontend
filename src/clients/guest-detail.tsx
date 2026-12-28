"use client";

import { usePageTitle } from "@/hooks/use-page-title";
import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  IconArrowLeft,
  IconChevronLeft,
  IconUserQuestion,
} from "@tabler/icons-react";

import { CustomerAvatar } from "@/components/custom/customer-avatar";
import {
  ProductInterestPanel,
  ReturningBadge,
  ShopperInsightsPanel,
  ShoppingJourneyPanel,
  VisitorDetailsPanel,
} from "@/components/custom/crm/shopper-journey";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { goBackOr } from "@/lib/utils";
import {
  FetchShopperJourneySummary,
  type Shopper,
} from "@/redux/api-slice/customer-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

/**
 * One guest's page: the same journey, insights and product interest as a
 * customer's page, read from the guest's own browser. A guest has no name,
 * so the id is the heading.
 */
export default function GuestDetail({ guestId }: { guestId: string }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const guestsHref = `/crm/guests${searchParams?.size ? `?${searchParams}` : ""}`;
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const {
    FetchShopperJourneySummaryData: summary,
    FetchShopperJourneySummaryIsError: summaryError,
  } = useAppSelector(
    (state) => state.GetCustomerReducer.FetchShopperJourneySummaryState,
  );
  const shopper = useMemo<Shopper>(
    () => ({ kind: "visitors", id: guestId }),
    [guestId],
  );

  useEffect(() => {
    if (!storeCode) return;
    dispatch(FetchShopperJourneySummary({ storeCode, shopper }));
  }, [dispatch, storeCode, shopper]);

  usePageTitle(summaryError ? null : `Guest #${guestId}`);

  // The summary 404s for a guest of another store or an unknown id.
  if (summaryError) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <IconUserQuestion />
          </EmptyMedia>
          <EmptyTitle>Guest Not Found</EmptyTitle>
          <EmptyDescription>
            This guest may belong to another store, or couldn&apos;t be loaded
            right now.
          </EmptyDescription>
        </EmptyHeader>
        <Button variant="outline" asChild>
          <Link
            href={guestsHref}
            onClick={(event) => goBackOr(router, guestsHref, event)}
          >
            <IconArrowLeft />
            Back To Guests
          </Link>
        </Button>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Back to the list, as on the customer page: an arrow and the page
          name on smaller screens, a "Guests" link on desktop. */}
      <div className="flex items-center gap-3 lg:hidden">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Back to Guests"
          asChild
        >
          <Link
            href={guestsHref}
            onClick={(event) => goBackOr(router, guestsHref, event)}
          >
            <IconArrowLeft />
          </Link>
        </Button>
        <h1 className="text-xl font-bold">Guests</h1>
      </div>
      <nav aria-label="Breadcrumb" className="hidden text-sm lg:flex">
        <Link
          href={guestsHref}
          onClick={(event) => goBackOr(router, guestsHref, event)}
          className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
        >
          <IconChevronLeft className="size-4" />
          Guests
        </Link>
      </nav>

      <div className="flex min-w-0 items-center gap-3">
        {/* No name, so the avatar shows its plain person icon. */}
        <CustomerAvatar size="size-12" />
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-xl font-semibold">Guest #{guestId}</h2>
          <ReturningBadge summary={summary} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <ShoppingJourneyPanel
            storeCode={storeCode}
            shopper={shopper}
            summary={summary}
            summaryFailed={false}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {summary ? (
            <>
              <VisitorDetailsPanel summary={summary} />
              <ShopperInsightsPanel summary={summary} />
              <ProductInterestPanel summary={summary} />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
