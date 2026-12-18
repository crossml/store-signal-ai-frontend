"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IconArrowsSort, IconSearch, IconX } from "@tabler/icons-react";
import type { PaginationState } from "@tanstack/react-table";

import { CountTabs } from "@/components/custom/count-tabs";
import { DataTable } from "@/components/custom/data-table";
import { PAGE_SIZE_OPTIONS } from "@/components/custom/threads-data-table-pagination";
import { getGuestColumns } from "@/components/custom/crm/guests-columns";
import { DateRangePicker } from "@/components/custom/date-range-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce";
import { ACTIVE_FILTER_STYLE } from "@/lib/config";
import { endOfDay, startOfDay } from "@/lib/helpers";
import { cn } from "@/lib/utils";
import {
  FetchGuestSummary,
  FetchGuests,
  type GuestFilter,
  type GuestOrdering,
} from "@/redux/api-slice/guest-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

type GuestTab = "all" | GuestFilter;

const TABS: { key: GuestTab; label: string }[] = [
  { key: "all", label: "All Guests" },
  { key: "returning", label: "Returning" },
];

const SORT_OPTIONS: { value: GuestOrdering; label: string }[] = [
  { value: "-last_seen", label: "Last Seen" },
  { value: "-visits", label: "Visits" },
];

const DEFAULT_ORDERING: GuestOrdering = "-last_seen";

/** A picked last seen date range, as the picker gives it ("" when open). */
type DateRange = { from: string; to: string };

const NO_RANGE: DateRange = { from: "", to: "" };

export default function Guests() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();

  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const { FetchGuestsData, FetchGuestsIsLoading, FetchGuestsIsError } =
    useAppSelector((state) => state.GetGuestReducer.FetchGuestsState);
  const summary = useAppSelector(
    (state) =>
      state.GetGuestReducer.FetchGuestSummaryState.FetchGuestSummaryData,
  );

  // The list's state lives in the URL too, so Back from a guest restores it.
  const [pagination, setPagination] = useState<PaginationState>(() => {
    const page = Number(searchParams?.get("page"));
    const pageSize = Number(searchParams?.get("pageSize"));
    return {
      pageIndex: page > 1 ? Math.floor(page) - 1 : 0,
      pageSize: PAGE_SIZE_OPTIONS.includes(pageSize) ? pageSize : 25,
    };
  });
  const [tab, setTab] = useState<GuestTab>(() =>
    TABS.some((option) => option.key === searchParams?.get("tab"))
      ? (searchParams?.get("tab") as GuestTab)
      : "all",
  );
  const [ordering, setOrdering] = useState<GuestOrdering>(() =>
    SORT_OPTIONS.some(
      (option) => option.value === searchParams?.get("ordering"),
    )
      ? (searchParams?.get("ordering") as GuestOrdering)
      : DEFAULT_ORDERING,
  );
  const [searchInput, setSearchInput] = useState(
    () => searchParams?.get("search")?.trim() ?? "",
  );
  const [lastSeen, setLastSeen] = useState<DateRange>(() => ({
    from: searchParams?.get("last_seen_from") ?? "",
    to: searchParams?.get("last_seen_to") ?? "",
  }));
  // Search waits for typing to pause, so a request isn't fired per keystroke.
  const search = useDebounce(searchInput.trim());

  // Back to page 1 when the store, tab, sort, search or dates change
  // (render-phase, so the fetch never asks for a page past the end).
  const querySignature = JSON.stringify([
    storeCode,
    tab,
    ordering,
    search,
    lastSeen,
  ]);
  const [prevSignature, setPrevSignature] = useState(querySignature);
  if (querySignature !== prevSignature) {
    setPrevSignature(querySignature);
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }

  useEffect(() => {
    if (!storeCode) return;
    dispatch(
      FetchGuests({
        storeCode,
        page: pagination.pageIndex + 1,
        limit: pagination.pageSize,
        filter: tab === "all" ? null : tab,
        ordering,
        search,
        // The picker gives whole days; the range covers all of its last one.
        lastSeenFrom: lastSeen.from ? startOfDay(lastSeen.from) : undefined,
        lastSeenTo: lastSeen.to ? endOfDay(lastSeen.to) : undefined,
      }),
    );
  }, [dispatch, storeCode, pagination, tab, ordering, search, lastSeen]);

  // The tab counts are for the whole store, so they only reload with it.
  useEffect(() => {
    if (!storeCode) return;
    dispatch(FetchGuestSummary({ storeCode }));
  }, [dispatch, storeCode]);

  const tabs = useMemo(
    () =>
      TABS.map((option) => ({
        ...option,
        count: option.key === "all" ? summary?.total : summary?.returning,
      })),
    [summary],
  );

  const hasRange = Boolean(lastSeen.from || lastSeen.to);
  const hasSearch = Boolean(search) || hasRange;

  const listQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (tab !== "all") params.set("tab", tab);
    if (lastSeen.from) params.set("last_seen_from", lastSeen.from);
    if (lastSeen.to) params.set("last_seen_to", lastSeen.to);
    if (ordering !== DEFAULT_ORDERING) params.set("ordering", ordering);
    if (pagination.pageIndex > 0)
      params.set("page", String(pagination.pageIndex + 1));
    if (pagination.pageSize !== 25)
      params.set("pageSize", String(pagination.pageSize));
    return params.toString();
  }, [search, tab, lastSeen, ordering, pagination]);

  useEffect(() => {
    if (listQuery === (searchParams?.toString() ?? "")) return;
    router.replace(listQuery ? `/crm/guests?${listQuery}` : "/crm/guests", {
      scroll: false,
    });
  }, [listQuery, router, searchParams]);

  const columns = useMemo(() => getGuestColumns(), []);

  return (
    <div className="flex flex-col gap-4">
      <CountTabs tabs={tabs} tab={tab} onChange={setTab} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search guest number"
            aria-label="Search guests"
            className="h-8 pl-9"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear guest search"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <IconX className="size-4" />
            </button>
          ) : null}
        </div>

        <DateRangePicker
          from={lastSeen.from}
          to={lastSeen.to}
          placeholder="Last Seen"
          disabled={{ after: new Date() }}
          onRangeChange={(from, to) => setLastSeen({ from, to })}
        />
        {hasRange ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => setLastSeen(NO_RANGE)}
          >
            <IconX />
            Clear
          </Button>
        ) : null}

        <Select
          value={ordering}
          onValueChange={(value) => setOrdering(value as GuestOrdering)}
        >
          {/* Phones keep the default sort, as on Customers. */}
          <SelectTrigger
            size="sm"
            className={cn(
              "w-auto max-sm:hidden",
              ordering !== DEFAULT_ORDERING && ACTIVE_FILTER_STYLE,
            )}
            aria-label="Sort guests"
          >
            <IconArrowsSort className="text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={FetchGuestsData.results}
        totalCount={FetchGuestsData.count}
        pagination={pagination}
        onPaginationChange={setPagination}
        isLoading={FetchGuestsIsLoading}
        noun="guest"
        headerClassName="bg-muted/50 max-md:hidden"
        onRowClick={(guest) => router.push(`/crm/guests/${guest.id}`)}
        emptyTitle={
          FetchGuestsIsError
            ? "Couldn't Load Guests"
            : hasSearch
              ? "No Matching Guests"
              : tab === "returning"
                ? "No Returning Guests"
                : "No Guests Yet"
        }
        emptyDescription={
          FetchGuestsIsError
            ? "Please try again later."
            : hasSearch
              ? "Try a different search or loosen the filters."
              : tab === "returning"
                ? "Guests who come back for a second visit show up here."
                : "Guests appear here once shoppers browse your store without signing in."
        }
      />
    </div>
  );
}
