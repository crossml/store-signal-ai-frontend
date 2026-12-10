"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ColumnDef, PaginationState } from "@tanstack/react-table";
import {
  IconDownload,
  IconExternalLink,
  IconInfoCircle,
  IconRefresh,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";

import {
  PAYMENT_STATUS,
  formatDate,
  formatMoney,
  paymentLabel,
} from "@/components/custom/billing/billing-format";
import { DataTable } from "@/components/custom/data-table";
import { PageHeading } from "@/components/custom/page-heading";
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
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import { ACTIVE_FILTER_STYLE } from "@/lib/config";
import {
  CheckoutDismissed,
  openRazorpayCheckout,
} from "@/lib/razorpay-checkout";
import { cn } from "@/lib/utils";
import {
  fetchPaymentHistory,
  fetchPaymentInvoice,
  retryBillingPayment,
  verifyBillingPayment,
  type BillingPayment,
} from "@/redux/api-slice/billing-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

const PAGE_SIZE = 15;

type StatusFilter = "all" | "paid" | "failed" | "needs_review";

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All Payments" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "needs_review", label: "Under Review" },
];

/**
 * The full, paginated payment history on its own page, built on the shared
 * DataTable so it reads like every other list screen. Filter by status,
 * download invoices for paid payments and retry failed ones. Owner only.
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
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });
  const [status, setStatus] = useState<StatusFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  // Wait for typing to pause so a request isn't fired per keystroke.
  const search = useDebounce(searchInput.trim());
  const [loading, setLoading] = useState(true);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  // Set before the first await so a fast double click can't start two payments.
  const paying = useRef(false);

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
          status: status === "all" ? undefined : status,
          search: search || undefined,
        }),
      ).unwrap();
      setData(res.results);
      setCount(res.count);
      setMoneyHelp(res.money_help ?? "");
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
    search,
  ]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading state is set inside the async fetch
    load();
  }, [load]);

  // Jump back to the first page whenever a filter or the search changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- guarded no-op when already on the first page
    setPagination((prev) =>
      prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 },
    );
  }, [search, status]);

  const onStatusChange = (value: StatusFilter) => setStatus(value);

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
        id: "for",
        header: "For",
        cell: ({ row }) => paymentLabel(row.original),
      },
      {
        accessorKey: "amount",
        header: () => <span className="block text-right">Amount</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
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
        accessorKey: "razorpay_payment_id",
        header: "Payment ID",
        meta: {
          headClassName: "hidden md:table-cell",
          cellClassName:
            "hidden font-mono text-xs text-muted-foreground md:table-cell",
        },
        cell: ({ row }) =>
          row.original.razorpay_payment_id ??
          // Shopify's id is a long gid; its last part is the charge number.
          row.original.shopify_charge_id?.split("/").pop() ??
          "–",
      },
      {
        id: "actions",
        header: () => <span className="block text-right">Invoice</span>,
        meta: { cellClassName: "text-right" },
        cell: ({ row }) => {
          const payment = row.original;
          // Shopify bills these on the merchant's own Shopify invoice: open
          // the shop's billing page, where the bill's PDF is downloaded.
          if (payment.provider === "shopify") {
            return payment.billing_url ? (
              <Button variant="ghost" size="sm" asChild>
                <a
                  href={payment.billing_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <IconExternalLink className="size-4" />
                  View in Shopify billing
                </a>
              </Button>
            ) : (
              <span className="text-muted-foreground">–</span>
            );
          }
          if (payment.status === "paid") {
            return (
              <Button
                variant="ghost"
                size="sm"
                disabled={invoiceId !== null}
                title={payment.invoice_number ?? undefined}
                onClick={() => downloadInvoice(payment)}
              >
                {invoiceId === payment.id ? (
                  <Spinner className="size-4" />
                ) : (
                  <IconDownload className="size-4" />
                )}
                Download
              </Button>
            );
          }
          if (payment.can_retry) {
            return (
              <Button
                variant="outline"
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
          return <span className="text-muted-foreground">–</span>;
        },
      },
    ],
    // downloadInvoice/onRetry are stable enough for the row lifetime; the ids
    // drive the spinner state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invoiceId, retryingId],
  );

  return (
    <div className="flex flex-col gap-4 p-4">
      <PageHeading
        title={title}
        description={description}
        action={loading && <Spinner className="size-4" />}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search payment ID, invoice or plan"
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

        <Select
          value={status}
          onValueChange={(value) => onStatusChange(value as StatusFilter)}
        >
          <SelectTrigger
            size="sm"
            className={cn("w-auto", status !== "all" && ACTIVE_FILTER_STYLE)}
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
      </div>

      <DataTable
        columns={columns}
        data={data}
        totalCount={count}
        pagination={pagination}
        onPaginationChange={setPagination}
        isLoading={loading}
        noun="payment"
        emptyTitle="No Payments Yet"
        emptyDescription="Payments show here once you buy a plan or add balance."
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
