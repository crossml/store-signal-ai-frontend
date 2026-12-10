"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ColumnDef, PaginationState } from "@tanstack/react-table";
import {
  IconAlertTriangle,
  IconCopy,
  IconDownload,
  IconExternalLink,
  IconInfoCircle,
  IconReceipt,
  IconRefresh,
  IconSearch,
  IconWallet,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import { toast } from "sonner";

import {
  PAYMENT_STATUS,
  formatDate,
  formatMoney,
} from "@/components/custom/billing/billing-format";
import { DataTable } from "@/components/custom/data-table";
import { DateRangePicker } from "@/components/custom/date-range-picker";
import { PageHeading } from "@/components/custom/page-heading";
import { PAGE_SIZE_OPTIONS } from "@/components/custom/threads-data-table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useDebounce } from "@/hooks/use-debounce";
import { BADGE_TONE_STYLES, type BadgeTone } from "@/lib/badge-tones";
import { ACTIVE_FILTER_STYLE } from "@/lib/config";
import {
  CheckoutDismissed,
  openRazorpayCheckout,
} from "@/lib/razorpay-checkout";
import { cn } from "@/lib/utils";
import {
  fetchBillingPlans,
  fetchPaymentHistory,
  fetchPaymentInvoice,
  retryBillingPayment,
  verifyBillingPayment,
  type BillingPayment,
  type PaginatedPayments,
} from "@/redux/api-slice/billing-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

// The table's smallest page size, so the Rows Per Page box shows it.
const PAGE_SIZE = PAGE_SIZE_OPTIONS[0];

const ALL = "all";

const STATUS_OPTIONS = [
  { value: ALL, label: "All Statuses" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "needs_review", label: "Under Review" },
];

/** How each payment purpose reads in the Billing Cycle column and filter. */
const CYCLES: Record<
  BillingPayment["purpose"],
  { label: string; tone: BadgeTone }
> = {
  monthly_plan: { label: "Monthly", tone: "info" },
  yearly_plan: { label: "Yearly", tone: "topic" },
  top_up: { label: "One-Time", tone: "neutral" },
};

const NO_RANGE = { from: "", to: "" };

/** One figure in the summary strip above the table. */
function SummaryTile({
  icon: TileIcon,
  label,
  value,
  detail,
  warn = false,
}: {
  icon: Icon;
  label: string;
  value: string;
  detail: string;
  warn?: boolean;
}) {
  return (
    <div className="flex items-start gap-3 bg-background px-5 py-4">
      <div
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          warn
            ? "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300"
            : "bg-primary/10 text-primary",
        )}
      >
        <TileIcon className="size-[18px]" aria-hidden />
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="truncate text-2xl font-semibold tracking-tight tabular-nums">
          {value}
        </p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

/**
 * The full, paginated payment history on its own page, built on the shared
 * DataTable so it reads like every other list screen. A summary strip on
 * top; filter by date, plan, billing cycle and status; download invoices for
 * paid payments and retry failed ones. Owner only.
 */
export default function PaymentHistoryClient({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const dispatch = useAppDispatch();
  const [data, setData] = useState<BillingPayment[]>([]);
  const [count, setCount] = useState(0);
  const [moneyHelp, setMoneyHelp] = useState("");
  const [summary, setSummary] = useState<PaginatedPayments["summary"]>();
  const [plans, setPlans] = useState<{ code: string; name: string }[]>([]);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });
  const [status, setStatus] = useState(ALL);
  const [purpose, setPurpose] = useState(ALL);
  const [plan, setPlan] = useState(ALL);
  const [range, setRange] = useState(NO_RANGE);
  const [searchInput, setSearchInput] = useState("");
  // Wait for typing to pause so a request isn't fired per keystroke.
  const search = useDebounce(searchInput.trim());
  const [loading, setLoading] = useState(true);
  const [invoiceId, setInvoiceId] = useState<number | null>(null);
  const [retryingId, setRetryingId] = useState<number | null>(null);
  // Set before the first await so a fast double click can't start two payments.
  const paying = useRef(false);

  const hasFilters =
    Boolean(searchInput) ||
    status !== ALL ||
    purpose !== ALL ||
    plan !== ALL ||
    Boolean(range.from || range.to);

  const clearFilters = () => {
    setSearchInput("");
    setStatus(ALL);
    setPurpose(ALL);
    setPlan(ALL);
    setRange(NO_RANGE);
  };

  // Payments of the picked store; reloaded when it changes.
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const load = useCallback(async () => {
    if (!storeCode) return;
    setLoading(true);
    try {
      const res = await dispatch(
        fetchPaymentHistory({
          page: pagination.pageIndex + 1,
          pageSize: pagination.pageSize,
          status: status === ALL ? undefined : status,
          purpose: purpose === ALL ? undefined : purpose,
          plan: plan === ALL ? undefined : plan,
          dateFrom: range.from,
          dateTo: range.to,
          search,
        }),
      ).unwrap();
      setData(res.results);
      setCount(res.count);
      setMoneyHelp(res.money_help ?? "");
      setSummary(res.summary);
    } catch {
      // The thunk already shows a toast.
    } finally {
      setLoading(false);
    }
  }, [
    dispatch,
    storeCode,
    pagination.pageIndex,
    pagination.pageSize,
    status,
    purpose,
    plan,
    range,
    search,
  ]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading state is set inside the async fetch
    load();
  }, [load]);

  // The plans for the Plan filter.
  useEffect(() => {
    if (!storeCode) return;
    dispatch(fetchBillingPlans())
      .unwrap()
      .then((list) => setPlans(list.map(({ code, name }) => ({ code, name }))))
      .catch(() => {
        // The thunk already shows a toast.
      });
  }, [dispatch, storeCode]);

  // Jump back to the first page whenever a filter or the search changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- guarded no-op when already on the first page
    setPagination((prev) =>
      prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 },
    );
  }, [search, status, purpose, plan, range]);

  /** Get the invoice link (the backend builds the PDF once) and download it. */
  const downloadInvoice = async (payment: BillingPayment) => {
    setInvoiceId(payment.id);
    try {
      const invoice = await dispatch(fetchPaymentInvoice(payment.id)).unwrap();
      const link = document.createElement("a");
      link.href = invoice.url;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      toast.error("Couldn't download the invoice.", {
        description: typeof error === "string" ? error : undefined,
      });
    } finally {
      setInvoiceId(null);
    }
  };

  /** Retry a failed order: new Razorpay order, Checkout, then confirm. */
  const onRetry = async (payment: BillingPayment) => {
    if (paying.current) return;
    paying.current = true;
    setRetryingId(payment.id);
    let approvedInRazorpay = false;
    try {
      const options = await dispatch(retryBillingPayment(payment.id)).unwrap();
      const result = await openRazorpayCheckout(options);
      approvedInRazorpay = true;
      const verified = await dispatch(verifyBillingPayment(result)).unwrap();
      toast.success(verified.message);
    } catch (error) {
      const message =
        typeof error === "string"
          ? error
          : error instanceof Error
            ? error.message
            : "Something went wrong.";
      if (error instanceof CheckoutDismissed) {
        toast.info("Payment window closed.");
      } else if (approvedInRazorpay) {
        toast.warning("Payment received. We're still confirming it.", {
          description: "Please don't pay again. This page updates shortly.",
        });
      } else {
        toast.error("Couldn't retry the payment.", { description: message });
      }
    } finally {
      await load();
      paying.current = false;
      setRetryingId(null);
    }
  };

  const copyPaymentId = async (paymentId: string) => {
    try {
      await navigator.clipboard.writeText(paymentId);
      toast.success("Payment ID copied.");
    } catch {
      toast.error("Couldn't copy the payment ID.");
    }
  };

  const columns = useMemo<ColumnDef<BillingPayment>[]>(
    () => [
      {
        accessorKey: "created_at",
        header: "Date",
        cell: ({ row }) => (
          <span className="whitespace-nowrap">
            {formatDate(row.original.created_at)}
          </span>
        ),
      },
      {
        accessorKey: "invoice_number",
        header: "Invoice No.",
        meta: {
          headClassName: "hidden md:table-cell",
          cellClassName: "hidden md:table-cell",
        },
        cell: ({ row }) =>
          row.original.invoice_number ? (
            <span className="font-mono text-xs whitespace-nowrap">
              {row.original.invoice_number}
            </span>
          ) : (
            <span className="text-muted-foreground">–</span>
          ),
      },
      {
        id: "plan",
        header: "Plan",
        cell: ({ row }) => {
          const payment = row.original;
          if (payment.purpose === "top_up") {
            return (
              <div className="flex flex-col">
                <span className="font-medium">Balance Top-Up</span>
                {payment.credits ? (
                  <span className="text-xs text-muted-foreground">
                    {payment.credits.toLocaleString("en-IN")} credits
                  </span>
                ) : null}
              </div>
            );
          }
          return (
            <span className="font-medium">{payment.plan_name ?? "Plan"}</span>
          );
        },
      },
      {
        id: "cycle",
        header: "Billing Cycle",
        cell: ({ row }) => {
          const payment = row.original;
          const cycle = CYCLES[payment.purpose];
          return (
            <div className="flex flex-col items-start gap-1">
              <Badge className={BADGE_TONE_STYLES[cycle.tone]}>
                {cycle.label}
              </Badge>
              {/* The period this payment covers. */}
              {payment.period_start && payment.period_end ? (
                <span className="text-xs whitespace-nowrap text-muted-foreground">
                  {formatDate(payment.period_start)} –{" "}
                  {formatDate(payment.period_end)}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        accessorKey: "amount",
        header: () => <span className="block text-right">Amount</span>,
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums">
            {formatMoney(row.original.amount, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const tone = PAYMENT_STATUS[row.original.status];
          return (
            <div className="flex flex-col items-start gap-1">
              <Badge
                className={BADGE_TONE_STYLES[tone.tone]}
                title={row.original.error_message || undefined}
              >
                {tone.label}
              </Badge>
              {/* The gateway told us it sent this money back. */}
              {row.original.money_note ? (
                <span className="max-w-56 text-xs text-muted-foreground">
                  {row.original.money_note}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "payment_id",
        header: "Payment ID",
        meta: {
          headClassName: "hidden lg:table-cell",
          cellClassName: "hidden lg:table-cell",
        },
        cell: ({ row }) => {
          const paymentId =
            row.original.razorpay_payment_id ??
            // Shopify's id is a long gid; its last part is the charge number.
            row.original.shopify_charge_id?.split("/").pop();
          if (!paymentId) {
            return <span className="text-muted-foreground">–</span>;
          }
          return (
            <span className="group/id inline-flex items-center gap-1">
              <span className="font-mono text-xs text-muted-foreground">
                {paymentId}
              </span>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Copy payment ID"
                className="opacity-0 group-hover/id:opacity-100 focus-visible:opacity-100"
                onClick={() => copyPaymentId(paymentId)}
              >
                <IconCopy className="size-3.5" />
              </Button>
            </span>
          );
        },
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        meta: { cellClassName: "text-right" },
        cell: ({ row }) => {
          const payment = row.original;
          // Shopify bills these on the merchant's own Shopify invoice: open
          // the shop's billing page, where the bill's PDF is downloaded.
          if (payment.provider === "shopify") {
            return payment.billing_url ? (
              <Button variant="outline" size="sm" asChild>
                <a
                  href={payment.billing_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <IconExternalLink className="size-4" />
                  Shopify Bill
                </a>
              </Button>
            ) : null;
          }
          if (payment.status === "paid") {
            return (
              <Button
                variant="outline"
                size="sm"
                disabled={invoiceId !== null}
                onClick={() => downloadInvoice(payment)}
              >
                {invoiceId === payment.id ? (
                  <Spinner className="size-4" />
                ) : (
                  <IconDownload className="size-4" />
                )}
                Invoice
              </Button>
            );
          }
          if (payment.can_retry) {
            return (
              <Button
                size="sm"
                disabled={retryingId !== null}
                onClick={() => onRetry(payment)}
              >
                {retryingId === payment.id ? (
                  <Spinner className="size-4" />
                ) : (
                  <IconRefresh className="size-4" />
                )}
                Retry
              </Button>
            );
          }
          return null;
        },
      },
    ],
    // downloadInvoice/onRetry are stable enough for the row lifetime; the ids
    // drive the spinner state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invoiceId, retryingId],
  );

  const paidTotal = summary?.paid_totals.length
    ? summary.paid_totals
        .map((total) => formatMoney(total.amount, total.currency))
        .join(" + ")
    : "–";
  const attention = summary?.attention_count ?? 0;

  return (
    <div className="flex flex-col gap-5 p-4">
      <PageHeading
        title={title}
        description={description}
        action={loading && <Spinner className="size-4" />}
      />

      {/* Totals over every page that matches the filters. */}
      <div className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">
        <SummaryTile
          icon={IconWallet}
          label="Total Paid"
          value={paidTotal}
          detail={hasFilters ? "Matching your filters" : "All time"}
        />
        <SummaryTile
          icon={IconReceipt}
          label="Paid Payments"
          value={(summary?.paid_count ?? 0).toLocaleString("en-IN")}
          detail="Successful charges"
        />
        <SummaryTile
          icon={IconAlertTriangle}
          label="Needs Attention"
          value={attention.toLocaleString("en-IN")}
          detail={
            attention ? "Failed or under review" : "Every payment went through"
          }
          warn={attention > 0}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search payment ID or invoice no."
            aria-label="Search payments"
            className={cn("h-8 pl-9", searchInput && ACTIVE_FILTER_STYLE)}
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear payment search"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <IconX className="size-4" />
            </button>
          ) : null}
        </div>

        <DateRangePicker
          from={range.from}
          to={range.to}
          placeholder="Date Range"
          align="start"
          disabled={{ after: new Date() }}
          onRangeChange={(from, to) => setRange({ from, to })}
        />

        <Select value={plan} onValueChange={setPlan}>
          <SelectTrigger
            size="sm"
            className={cn("w-auto", plan !== ALL && ACTIVE_FILTER_STYLE)}
            aria-label="Filter by plan"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Plans</SelectItem>
            {plans.map((option) => (
              <SelectItem key={option.code} value={option.code}>
                {option.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={purpose} onValueChange={setPurpose}>
          <SelectTrigger
            size="sm"
            className={cn("w-auto", purpose !== ALL && ACTIVE_FILTER_STYLE)}
            aria-label="Filter by billing cycle"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Billing Cycles</SelectItem>
            {Object.entries(CYCLES).map(([value, cycle]) => (
              <SelectItem key={value} value={value}>
                {value === "top_up" ? "Balance Top-Up" : cycle.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger
            size="sm"
            className={cn("w-auto", status !== ALL && ACTIVE_FILTER_STYLE)}
            aria-label="Filter by status"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={clearFilters}
          >
            <IconX />
            Clear Filters
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={data}
        totalCount={count}
        pagination={pagination}
        onPaginationChange={setPagination}
        isLoading={loading}
        noun="payment"
        emptyTitle={hasFilters ? "No Matching Payments" : "No Payments Yet"}
        emptyDescription={
          hasFilters
            ? "Try another date range or clear the filters."
            : "Payments show here once you buy a plan or add balance."
        }
      />

      {/* Where to get help if a failed payment's money left the account. */}
      {moneyHelp ? (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {moneyHelp}
        </p>
      ) : null}
    </div>
  );
}
