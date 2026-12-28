"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IconArrowsSort, IconSearch, IconX } from "@tabler/icons-react";
import type { PaginationState } from "@tanstack/react-table";

import { CountTabs, type CountTab } from "@/components/custom/count-tabs";
import { DataTable } from "@/components/custom/data-table";
import { PAGE_SIZE_OPTIONS } from "@/components/custom/threads-data-table-pagination";
import { getOrderColumns } from "@/components/custom/crm/orders-columns";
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
  FetchOrderSummary,
  FetchOrders,
  type OrderFilters,
  type OrderOrdering,
  type OrderPayment,
  type OrderTab,
} from "@/redux/api-slice/order-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

const SORT_OPTIONS: { value: OrderOrdering; label: string }[] = [
  { value: "-created_at", label: "Newest First" },
  { value: "created_at", label: "Oldest First" },
  { value: "-total_price", label: "Total: High To Low" },
  { value: "total_price", label: "Total: Low To High" },
];

const PAYMENT_OPTIONS: { value: OrderPayment | "all"; label: string }[] = [
  { value: "all", label: "All Payments" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "refunded", label: "Refunded" },
];

/** A picked placed date range, as the picker gives it ("" when open). */
type DateRange = { from: string; to: string };

const NO_RANGE: DateRange = { from: "", to: "" };

const ORDER_TABS = [
  "all",
  "unfulfilled",
  "partial",
  "fulfilled",
  "cancelled",
] as const;
const ORDER_PAYMENTS = ["all", "paid", "pending", "refunded"] as const;

export default function Orders() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();

  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const { FetchOrdersData, FetchOrdersIsLoading } = useAppSelector(
    (state) => state.GetOrderReducer.FetchOrdersState,
  );
  const summary = useAppSelector(
    (state) =>
      state.GetOrderReducer.FetchOrderSummaryState.FetchOrderSummaryData,
  );

  const [pagination, setPagination] = useState<PaginationState>(() => {
    const page = Number(searchParams?.get("page"));
    const pageSize = Number(searchParams?.get("pageSize"));
    return {
      pageIndex: page > 1 ? Math.floor(page) - 1 : 0,
      pageSize: PAGE_SIZE_OPTIONS.includes(pageSize) ? pageSize : 25,
    };
  });
  // "View All Orders" links (customer page, Live Support, Help Desk) open
  // the list searched by the customer's email.
  const [searchInput, setSearchInput] = useState(
    () => searchParams?.get("search")?.trim() ?? "",
  );
  const [ordering, setOrdering] = useState<OrderOrdering>(
    () =>
      (SORT_OPTIONS.some(
        (option) => option.value === searchParams?.get("ordering"),
      )
        ? searchParams?.get("ordering")
        : "-created_at") as OrderOrdering,
  );
  const [tab, setTab] = useState<OrderTab | "all">(() =>
    ORDER_TABS.includes(searchParams?.get("tab") as OrderTab | "all")
      ? (searchParams?.get("tab") as OrderTab | "all")
      : "all",
  );
  const [payment, setPayment] = useState<OrderPayment | "all">(() =>
    ORDER_PAYMENTS.includes(
      searchParams?.get("payment") as OrderPayment | "all",
    )
      ? (searchParams?.get("payment") as OrderPayment | "all")
      : "all",
  );
  const [placed, setPlaced] = useState<DateRange>(() => ({
    from: searchParams?.get("placed_from") ?? "",
    to: searchParams?.get("placed_to") ?? "",
  }));
  // Search waits for typing to pause, so a request isn't fired per keystroke.
  // An emptied box applies at once, so clearing sends no request with the
  // old search.
  const debouncedSearch = useDebounce(searchInput.trim());
  const search = searchInput.trim() ? debouncedSearch : "";

  // Back to page 1 whenever the selection changes (render-phase, so the
  // fetch below never asks for a page past the end).
  const querySignature = JSON.stringify([
    storeCode,
    search,
    ordering,
    tab,
    payment,
    placed,
  ]);
  const [prevSignature, setPrevSignature] = useState(querySignature);
  if (querySignature !== prevSignature) {
    setPrevSignature(querySignature);
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }

  const requestFilters = useMemo<OrderFilters>(
    () => ({
      ...(search ? { search } : {}),
      ...(tab !== "all" ? { tab } : {}),
      ...(payment !== "all" ? { payment } : {}),
      // The picker gives whole days; the range covers all of its last one.
      ...(placed.from ? { placed_from: startOfDay(placed.from) } : {}),
      ...(placed.to ? { placed_to: endOfDay(placed.to) } : {}),
      ordering,
    }),
    [search, tab, payment, placed, ordering],
  );

  useEffect(() => {
    if (!storeCode) return;
    dispatch(
      FetchOrders({
        storeCode,
        page: pagination.pageIndex + 1,
        limit: pagination.pageSize,
        filters: requestFilters,
      }),
    );
  }, [dispatch, storeCode, pagination, requestFilters]);

  // The tab counts are for the whole store, so they only reload with it.
  useEffect(() => {
    if (!storeCode) return;
    dispatch(FetchOrderSummary({ storeCode }));
  }, [dispatch, storeCode]);

  // A column that would say the same on every row is left out.
  const columns = useMemo(
    () =>
      getOrderColumns({
        // Pending and Refunded each cover several states (authorized,
        // partially refunded…), so only Paid makes the column redundant.
        showPayment: payment !== "paid",
        showFulfillment: tab === "all",
      }),
    [payment, tab],
  );

  const tabs: CountTab<OrderTab | "all">[] = [
    { key: "all", label: "All Orders", count: summary?.total },
    {
      key: "unfulfilled",
      label: "Unfulfilled",
      count: summary?.tabs.unfulfilled,
    },
    {
      key: "partial",
      label: "Partially Fulfilled",
      count: summary?.tabs.partial,
    },
    { key: "fulfilled", label: "Fulfilled", count: summary?.tabs.fulfilled },
    { key: "cancelled", label: "Cancelled", count: summary?.tabs.cancelled },
  ];

  const hasRange = Boolean(placed.from || placed.to);
  const hasQuery =
    Boolean(search) || tab !== "all" || payment !== "all" || hasRange;

  // How many controls are off their default; it picks the button's wording.
  const activeCount = [
    Boolean(searchInput),
    tab !== "all",
    payment !== "all",
    ordering !== "-created_at",
    hasRange,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearchInput("");
    setTab("all");
    setPayment("all");
    setOrdering("-created_at");
    setPlaced(NO_RANGE);
  };

  const listQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (ordering !== "-created_at") params.set("ordering", ordering);
    if (tab !== "all") params.set("tab", tab);
    if (payment !== "all") params.set("payment", payment);
    if (placed.from) params.set("placed_from", placed.from);
    if (placed.to) params.set("placed_to", placed.to);
    if (pagination.pageIndex > 0)
      params.set("page", String(pagination.pageIndex + 1));
    if (pagination.pageSize !== 25)
      params.set("pageSize", String(pagination.pageSize));
    return params.toString();
  }, [search, ordering, tab, payment, placed, pagination]);

  useEffect(() => {
    if (listQuery === (searchParams?.toString() ?? "")) return;
    router.replace(listQuery ? `/crm/orders?${listQuery}` : "/crm/orders", {
      scroll: false,
    });
  }, [listQuery, router, searchParams]);

  return (
    <div className="flex flex-col gap-4">
      <CountTabs tabs={tabs} tab={tab} onChange={setTab} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search order, customer or email"
            aria-label="Search orders"
            className="h-8 pl-9"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear order search"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <IconX className="size-4" />
            </button>
          ) : null}
        </div>

        <DateRangePicker
          from={placed.from}
          to={placed.to}
          placeholder="Placed"
          disabled={{ after: new Date() }}
          onRangeChange={(from, to) => setPlaced({ from, to })}
        />

        <Select
          value={payment}
          onValueChange={(value) => setPayment(value as OrderPayment | "all")}
        >
          <SelectTrigger
            size="sm"
            className={cn("w-auto", payment !== "all" && ACTIVE_FILTER_STYLE)}
            aria-label="Filter by payment"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAYMENT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={ordering}
          onValueChange={(value) => setOrdering(value as OrderOrdering)}
        >
          {/* Phones keep the default sort, as on Customers. */}
          <SelectTrigger
            size="sm"
            className={cn(
              "w-auto max-sm:hidden",
              ordering !== "-created_at" && ACTIVE_FILTER_STYLE,
            )}
            aria-label="Sort orders"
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

        {activeCount > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={clearFilters}
          >
            <IconX />
            {activeCount === 1 ? "Clear Filter" : "Clear Filters"}
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={FetchOrdersData.results}
        totalCount={FetchOrdersData.count}
        pagination={pagination}
        onPaginationChange={setPagination}
        isLoading={FetchOrdersIsLoading}
        noun="order"
        headerClassName="bg-muted/50 max-md:hidden"
        onRowClick={(order) => router.push(`/crm/orders/${order.id}`)}
        emptyTitle={hasQuery ? "No Matching Orders" : "No Orders Yet"}
        emptyDescription={
          hasQuery
            ? "Try a different search or loosen the filters."
            : "Orders appear here once they are synced from your store."
        }
      />
    </div>
  );
}
