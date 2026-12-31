"use client";

import { useEffect, useRef, useState } from "react";
import { useFormik } from "formik";
import { z } from "zod";
import {
  IconSparkles,
  IconTicket,
  IconUserPlus,
  IconX,
} from "@tabler/icons-react";

import { CreditLabel } from "@/components/custom/credit-label";
import { CustomerAvatar } from "@/components/custom/customer-avatar";
import { LoadingState } from "@/components/custom/loading-state";
import { MultiSelectCombobox } from "@/components/custom/multi-select-combobox";
import { SearchInput } from "@/components/custom/search-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { Typography } from "@/components/ui/typography";
import {
  applyServerFieldErrors,
  formikErrorsFromZod,
  serverFieldErrors,
} from "@/lib/form-errors";
import {
  HAS_LETTER,
  TICKET_DESCRIPTION_MAX_LENGTH,
  TICKET_DESCRIPTION_MIN_LENGTH,
  TICKET_SUBJECT_MAX_LENGTH,
  TICKET_SUBJECT_MIN_LENGTH,
} from "@/lib/config";
import { formatDate, formatPrice } from "@/lib/helpers";
import { cn } from "@/lib/utils";
import {
  DEFAULT_TICKET_LANGUAGE,
  SUPPORTED_LANGUAGES,
  type TicketLanguage,
} from "@/lib/ticket-options";
import { SearchCustomers } from "@/redux/api-slice/customer-slice";
import {
  FetchCustomerTicketOrders,
  SyncCustomerOrders,
} from "@/redux/api-slice/order-slice";
import {
  CreateHelpdeskOnlyTicket,
  FetchHelpdeskOnlyOptions,
  FetchSupportTicketTags,
  type CreateSupportTicketPayload,
  type HelpdeskOnlyOptions,
  type SupportTicketDraft,
  type SupportTicketPriority,
} from "@/redux/api-slice/support-ticket-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

/** Cheap sanity check — the server is the authority on what it accepts. */
function looksLikeEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function displayName(customer: {
  first_name?: string | null;
  last_name?: string | null;
  email: string;
}) {
  const full =
    `${customer.first_name ?? ""} ${customer.last_name ?? ""}`.trim();
  return full || customer.email;
}

const PRIORITIES: { value: SupportTicketPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

/** No order chosen. A Select cannot hold "" as a value, so absence needs a word. */
const NO_ORDER = "none";

/**
 * Who the ticket is for, in whichever of the two states the agent is in.
 *
 * A shopper the store already knows is a record; one it does not is an
 * email address and nothing more. Both are legitimate — refusing to raise
 * a ticket until a record exists would make an agent stop mid-conversation
 * to create one — so the field carries either, and says plainly which it
 * is holding rather than showing a bare string both times.
 */
export type TicketCustomer =
  // Identity only. The callers that seed this — a live chat, a social DM —
  // hold a name and an email, not a directory record, and requiring the
  // full record would make them fetch one just to open a dialog.
  | { kind: "record"; id: number; name: string; email: string }
  | { kind: "email"; email: string }
  | null;

type FormValues = {
  subject: string;
  description: string;
  priority: SupportTicketPriority;
  orderId: string;
  tagNames: string[];
  language: TicketLanguage;
};

const schema = z.object({
  subject: z
    .string()
    .trim()
    .min(
      TICKET_SUBJECT_MIN_LENGTH,
      `Give the ticket a subject of at least ${TICKET_SUBJECT_MIN_LENGTH} characters.`,
    )
    .max(
      TICKET_SUBJECT_MAX_LENGTH,
      `Keep the subject to ${TICKET_SUBJECT_MAX_LENGTH} characters.`,
    )
    // Only once something is typed: an empty field gets the length message.
    .refine(
      (value) => !value || HAS_LETTER.test(value),
      "The subject must contain letters, not only numbers or symbols.",
    ),
  description: z
    .string()
    .trim()
    .min(
      TICKET_DESCRIPTION_MIN_LENGTH,
      `Describe the problem in at least ${TICKET_DESCRIPTION_MIN_LENGTH} characters.`,
    )
    .max(
      TICKET_DESCRIPTION_MAX_LENGTH,
      `Keep the description to ${TICKET_DESCRIPTION_MAX_LENGTH} characters.`,
    )
    .refine(
      (value) => !value || HAS_LETTER.test(value),
      "The description must contain letters, not only numbers or symbols.",
    ),
  priority: z.enum(["low", "normal", "high", "urgent"]),
  orderId: z.string(),
  tagNames: z.array(z.string()).min(1, "Select at least one tag."),
  language: z.string(),
});

/** The same form for a ticket that is kept only on the helpdesk: tags are optional. */
const helpdeskOnlySchema = schema.extend({ tagNames: z.array(z.string()) });

/**
 * "42/100" just under the input's right edge, as on the tag form.
 *
 * Pinned rather than given a row of its own, so it sits in the gap the
 * form already leaves between fields instead of widening it. The parent
 * must be `relative` around the input alone.
 */
function CharacterCount({ length, max }: { length: number; max: number }) {
  return (
    <Typography
      variant="caption"
      as="p"
      className={cn(
        "absolute top-full right-0 mt-1 text-muted-foreground tabular-nums",
        // The field stops at the limit, so reaching it is what turns red.
        length >= max && "text-destructive",
      )}
    >
      {length}/{max}
    </Typography>
  );
}

/**
 * A field's error, on the counter's line: pulled up to the same 4px under
 * the input, and kept clear of the counter on the right.
 */
function CountedFieldError({ children }: { children: React.ReactNode }) {
  return (
    <Typography
      variant="caption"
      as="p"
      className="-mt-2 pr-16 text-destructive"
      data-field-error
    >
      {children}
    </Typography>
  );
}

/** The chosen customer, or the search that finds one. */
function CustomerField({
  value,
  onChange,
  storeCode,
  disabled,
}: {
  value: TicketCustomer;
  onChange: (next: TicketCustomer) => void;
  storeCode: string;
  disabled?: boolean;
}) {
  const dispatch = useAppDispatch();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  const { SearchCustomersData, SearchCustomersIsLoading } = useAppSelector(
    (state) => state.GetCustomerReducer.SearchCustomersState,
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!storeCode || debounced.length < 2) return;
    dispatch(SearchCustomers({ storeCode, search: debounced }));
  }, [dispatch, storeCode, debounced]);

  // Chosen: show who, not a search box they might edit by accident.
  if (value) {
    const name = value.kind === "record" ? value.name : value.email;

    return (
      <div className="flex items-center gap-3 rounded-lg border border-border p-2.5">
        <CustomerAvatar name={name} size="size-8" />
        <div className="min-w-0 flex-1">
          <Typography variant="small" as="p" className="truncate">
            {name}
          </Typography>
          <Typography variant="muted" className="truncate">
            {/* The distinction matters at submit time — one goes as an id,
                the other as an address to match or create — so it is said
                here rather than left for the agent to infer. */}
            {value.kind === "record"
              ? value.email
              : "New customer — will be created from this email"}
          </Typography>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Clear customer"
          disabled={disabled}
          onClick={() => {
            onChange(null);
            setSearch("");
            setDebounced("");
          }}
        >
          <IconX className="size-4" />
        </Button>
      </div>
    );
  }

  const results = SearchCustomersData ?? [];
  const canUseEmail =
    looksLikeEmail(debounced) &&
    !results.some((c) => c.email.toLowerCase() === debounced.toLowerCase());

  return (
    // `relative` anchors the results, which float over the fields below
    // instead of sitting in the flow — Subject and the rest must not jump
    // down every time a search returns.
    <div className="relative">
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="name@example.com"
        label="Search customers by email"
      />
      {debounced.length < 2 ? null : (
        <div className="absolute inset-x-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-lg border border-border bg-popover text-popover-foreground shadow-md">
          {SearchCustomersIsLoading ? (
            <LoadingState label="Searching…" className="py-3" />
          ) : results.length > 0 ? (
            <div className="flex flex-col p-1">
              {results.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      kind: "record",
                      id: customer.id,
                      name: displayName(customer),
                      email: customer.email,
                    })
                  }
                  className="flex items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-muted"
                >
                  <CustomerAvatar name={displayName(customer)} size="size-8" />
                  <div className="min-w-0">
                    <Typography variant="small" as="p" className="truncate">
                      {displayName(customer)}
                    </Typography>
                    <Typography variant="muted" className="truncate">
                      {customer.email}
                    </Typography>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 p-2.5">
              <Typography variant="muted">
                {canUseEmail
                  ? "No record yet — raise the ticket against this address."
                  : "Enter a full email address to use it."}
              </Typography>
              {canUseEmail ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => onChange({ kind: "email", email: debounced })}
                >
                  <IconUserPlus className="size-4" />
                  Use {debounced}
                </Button>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Raise a support ticket from a conversation the agent is already in.
 *
 * Live chat and social DMs are where a problem surfaces, but the help desk
 * is where it gets worked and tracked — so an agent had to leave, find the
 * shopper again and retype what they had just been told. This closes that
 * gap without leaving the conversation.
 */
export function CreateTicketDialog({
  open,
  onOpenChange,
  storeCode,
  /** Who the conversation is with, so the agent does not search for someone already on screen. */
  initialCustomer = null,
  initialSubject = "",
  onDraft,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storeCode: string;
  initialCustomer?: TicketCustomer;
  initialSubject?: string;
  /**
   * Read the conversation and suggest the ticket. Optional — a screen with
   * no conversation behind it simply does not offer the button. Like
   * `onSubmit`, the caller owns the request: the two inboxes draft from
   * different routes.
   */
  onDraft?: () => Promise<SupportTicketDraft | null>;
  /**
   * Send the ticket. The caller owns the request because the two inboxes
   * post to different routes — a DM goes to its social contact's own
   * endpoint, a live chat to the help desk's — and the form is the same
   * either way. Resolve `ok: false` with the rejection payload and the
   * server's field errors land on the right inputs.
   */
  onSubmit: (
    payload: CreateSupportTicketPayload,
  ) => Promise<{ ok: boolean; payload?: unknown }>;
}) {
  const dispatch = useAppDispatch();
  const [customer, setCustomer] = useState<TicketCustomer>(initialCustomer);
  // State, not a ref: the tag dropdown portals into this element, and the
  // portal target is read during render — a ref would still be null on the
  // render that matters.
  const [contentEl, setContentEl] = useState<HTMLElement | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [helpdeskOptions, setHelpdeskOptions] =
    useState<HelpdeskOnlyOptions | null>(null);
  // Set when the store's sync settings create its agents' tickets on the
  // helpdesk alone. The ticket is then not kept in StoreSignal, so the
  // order and language are not asked for.
  const helpdeskOnly = helpdeskOptions?.enabled ? helpdeskOptions : null;
  const formRef = useRef<HTMLFormElement>(null);

  const { CreateSupportTicketIsLoading } = useAppSelector(
    (state) => state.GetSupportTicketsReducer.CreateSupportTicketState,
  );
  const { FetchSupportTicketTagsData, FetchSupportTicketTagsIsLoading } =
    useAppSelector(
      (state) => state.GetSupportTicketsReducer.FetchSupportTicketTagsState,
    );
  const {
    FetchCustomerTicketOrdersData,
    FetchCustomerTicketOrdersIsLoading,
    storeCode: ticketOrdersStoreCode,
    customerId: ticketOrdersCustomerId,
  } = useAppSelector(
    (state) => state.GetOrderReducer.FetchCustomerTicketOrdersState,
  );
  const { SyncCustomerOrdersIsLoading } = useAppSelector(
    (state) => state.GetOrderReducer.SyncCustomerOrdersState,
  );

  const customerId = customer?.kind === "record" ? customer.id : null;

  const formik = useFormik<FormValues>({
    initialValues: {
      subject: initialSubject,
      description: "",
      priority: "normal",
      orderId: NO_ORDER,
      tagNames: [],
      language: DEFAULT_TICKET_LANGUAGE,
    },
    validate: (values) => {
      const result = (helpdeskOnly ? helpdeskOnlySchema : schema).safeParse(
        values,
      );
      if (result.success) return {};
      return formikErrorsFromZod(result.error.issues);
    },
    onSubmit: async (values) => {
      if (!storeCode || !customer) return;

      if (helpdeskOnly) {
        const created = await dispatch(
          CreateHelpdeskOnlyTicket({
            storeCode,
            payload: {
              customer: customer.email,
              subject: values.subject.trim(),
              description: values.description.trim(),
              priority: values.priority,
              tags: values.tagNames,
            },
          }),
        );
        if (CreateHelpdeskOnlyTicket.fulfilled.match(created)) {
          onOpenChange(false);
        } else {
          applyServerFieldErrors(formik, created.payload);
        }
        return;
      }

      const payload: CreateSupportTicketPayload = {
        // Both cases send an address: a picked shopper contributes theirs,
        // a typed one is the address itself. The server resolves it either
        // way, creating a record when the address is new — so there is no
        // branch here.
        customer: customer.email,
        subject: values.subject.trim(),
        description: values.description.trim(),
        priority: values.priority,
        language: values.language,
        ...(values.tagNames.length
          ? { tags: values.tagNames.map((name) => ({ name })) }
          : {}),
        ...(values.orderId !== NO_ORDER
          ? { order: Number(values.orderId) }
          : {}),
      };

      const result = await onSubmit(payload);

      if (result.ok) {
        onOpenChange(false);
        return;
      }
      applyServerFieldErrors(formik, result.payload);
      // The API names the field `tags`; on this form it is `tagNames`.
      const tagsError = serverFieldErrors(result.payload).tags;
      if (tagsError) {
        formik.setFieldError("tagNames", tagsError);
        formik.setFieldTouched("tagNames", true, false);
      }
    },
  });

  // Reopening starts clean rather than on the last attempt. Adjusted during
  // render against a sentinel, the endorsed alternative to setting state
  // from an effect.
  const [lastOpen, setLastOpen] = useState(open);
  if (lastOpen !== open) {
    setLastOpen(open);
    if (open) {
      formik.resetForm({
        values: {
          subject: initialSubject,
          description: "",
          priority: "normal",
          orderId: NO_ORDER,
          tagNames: [],
          language: DEFAULT_TICKET_LANGUAGE,
        },
      });
      setCustomer(initialCustomer);
    }
  }

  useEffect(() => {
    if (!open || !storeCode) return;
    dispatch(FetchSupportTicketTags({ storeCode, page: 1, limit: 100 }));
    // Asked each time the form opens, so a change in the store's sync
    // settings shows without a reload.
    dispatch(FetchHelpdeskOnlyOptions({ storeCode })).then((result) =>
      setHelpdeskOptions(
        FetchHelpdeskOnlyOptions.fulfilled.match(result)
          ? result.payload
          : null,
      ),
    );
  }, [dispatch, open, storeCode]);

  // Refresh from the store first, then list what is held.
  //
  // A ticket is often raised about an order placed minutes ago, and the
  // stored history is only as fresh as the last sync — offering a list
  // that does not contain the order being complained about is worse than
  // waiting a moment for it. The list runs whatever the sync did, so a
  // platform that is down or slow costs freshness, not the dropdown.
  //
  // Re-runs when the chosen shopper changes: an agent who switches
  // customer must not be offered the previous one's orders.
  useEffect(() => {
    if (!open || !storeCode || !customerId) return;

    let cancelled = false;
    const loadOrders = async () => {
      await dispatch(SyncCustomerOrders({ storeCode, customerId }));
      if (cancelled) return;
      dispatch(
        FetchCustomerTicketOrders({
          storeCode,
          customerId,
          page: 1,
          limit: 50,
          filters: { ordering: "-created_at" },
        }),
      );
    };
    loadOrders();

    return () => {
      cancelled = true;
    };
  }, [dispatch, open, storeCode, customerId]);

  // The form scrolls inside the dialog and the footer button sits outside
  // it, so a failed submit can leave the error out of sight — bring the first
  // one into view. Waits a frame so the error has rendered.
  const handleCreate = async () => {
    try {
      await formik.submitForm();
    } finally {
      requestAnimationFrame(() => {
        formRef.current
          ?.querySelector("[data-field-error]")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  };

  const handleDraft = async () => {
    if (!onDraft) return;
    setDrafting(true);
    try {
      const draft = await onDraft();
      // An empty conversation comes back with blank fields rather than a
      // guessed ticket, so there is nothing to write and the agent types.
      if (!draft?.subject && !draft?.description) return;

      formik.setValues({
        ...formik.values,
        subject: draft.subject,
        description: draft.description,
        priority: draft.priority,
        tagNames: draft.tags.map((tag) => tag.name),
      });
    } finally {
      setDrafting(false);
    }
  };

  // Keyed by name, not id: the API matches a tag to the store's own by
  // name, so a name is the value that survives the round trip. Only the
  // store's existing tags can be chosen; the API refuses any other name.
  //
  // A chosen tag is merged in even when it is not on the loaded page of the
  // store's list, so it still shows as a chip the agent can see and remove.
  const tagOptions = [
    ...new Set([
      ...(FetchSupportTicketTagsData?.results ?? []).map((tag) => tag.name),
      ...formik.values.tagNames,
    ]),
  ].map((name) => ({ value: name, label: name }));

  const orders =
    ticketOrdersStoreCode === storeCode && ticketOrdersCustomerId === customerId
      ? FetchCustomerTicketOrdersData.results
      : [];
  // One spinner for the pair: the agent asked for "this shopper's orders",
  // not for two separate requests.
  const ordersLoading =
    SyncCustomerOrdersIsLoading || FetchCustomerTicketOrdersIsLoading;
  const busy = CreateSupportTicketIsLoading || formik.isSubmitting;
  const helpdeskOnlyChosen = Boolean(helpdeskOnly);
  const canSubmit =
    Boolean(customer) &&
    (helpdeskOnlyChosen ? helpdeskOnlySchema : schema).safeParse(formik.values)
      .success;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Closes only through Cancel: a stray click or Escape would throw
          away a half-written ticket. */}
      <DialogContent
        ref={setContentEl}
        showCloseButton={false}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        className="max-h-[calc(100dvh-1rem)] gap-4 overflow-hidden p-3 sm:max-w-lg sm:gap-6 sm:p-6"
      >
        <DialogHeader>
          <DialogTitle>Create Ticket</DialogTitle>
          <DialogDescription>
            {onDraft
              ? "Raise a helpdesk ticket from this conversation. It lands in the open queue."
              : "Raise a helpdesk ticket on a customer's behalf. It lands in the open queue."}
          </DialogDescription>
        </DialogHeader>

        <form
          ref={formRef}
          onSubmit={formik.handleSubmit}
          className="flex max-h-[calc(100dvh-12rem)] min-h-0 flex-col gap-5 overflow-y-auto px-1 sm:max-h-[60vh] sm:gap-6"
        >
          {/* Above the fields it writes, and separated by a rule rather
              than sitting in a box of its own — it is an action on this
              form, not a section of it. */}
          {onDraft ? (
            <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <Typography variant="small" as="p">
                  Draft From Conversation
                </Typography>
                <Typography variant="muted">
                  Reads the recent messages and fills in the subject,
                  description, priority and tags. Everything stays editable.
                </Typography>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full shrink-0 sm:w-auto"
                disabled={drafting || busy}
                onClick={handleDraft}
              >
                {drafting ? (
                  <Spinner className="size-4" />
                ) : (
                  <IconSparkles className="size-4" />
                )}
                {drafting ? (
                  "Drafting…"
                ) : (
                  <CreditLabel>Draft With AI</CreditLabel>
                )}
              </Button>
            </div>
          ) : null}

          <Field>
            <FieldLabel>
              Customer
              <span className="-ml-1 text-xs text-destructive">*</span>
            </FieldLabel>
            <FieldDescription>
              Pick an existing shopper, or raise it against an email address.
            </FieldDescription>
            <CustomerField
              value={customer}
              onChange={(nextCustomer) => {
                setCustomer(nextCustomer);
                formik.setFieldValue("orderId", NO_ORDER);
              }}
              storeCode={storeCode}
              disabled={busy}
            />
          </Field>

          {helpdeskOnly && (
            <p className="rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              {`This ticket is created in ${helpdeskOnly.platform} only and is not saved in StoreSignal. Replies, status and SLA are handled there.`}
            </p>
          )}

          <Field>
            <FieldLabel htmlFor="ticket-subject">
              Subject
              <span className="-ml-1 text-xs text-destructive">*</span>
            </FieldLabel>
            {/* A one-line field that wraps and grows, so a long subject
                stays readable in full. Line breaks are kept out: a subject
                is a single line everywhere it is shown. */}
            <div className="relative">
              <Textarea
                id="ticket-subject"
                name="subject"
                rows={1}
                maxLength={TICKET_SUBJECT_MAX_LENGTH}
                value={formik.values.subject}
                onChange={(event) =>
                  formik.setFieldValue(
                    "subject",
                    event.target.value.replace(/[\r\n]+/g, " "),
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
                onBlur={formik.handleBlur}
                placeholder="Refund not received for order #1042"
                className="min-h-9 resize-none"
              />
              <CharacterCount
                length={formik.values.subject.length}
                max={TICKET_SUBJECT_MAX_LENGTH}
              />
            </div>
            {formik.touched.subject && formik.errors.subject && (
              <CountedFieldError>{formik.errors.subject}</CountedFieldError>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="ticket-description">
              Description
              <span className="-ml-1 text-xs text-destructive">*</span>
            </FieldLabel>
            <div className="relative">
              <Textarea
                id="ticket-description"
                name="description"
                rows={4}
                maxLength={TICKET_DESCRIPTION_MAX_LENGTH}
                value={formik.values.description}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="What the customer asked for, and anything the next agent needs to know."
                // Grows with the text, and can be dragged taller, up to a cap;
                // past that it scrolls, so the dialog keeps its shape.
                className="max-h-60 resize-y overflow-y-auto"
              />
              <CharacterCount
                length={formik.values.description.length}
                max={TICKET_DESCRIPTION_MAX_LENGTH}
              />
            </div>
            {formik.touched.description && formik.errors.description && (
              <CountedFieldError>{formik.errors.description}</CountedFieldError>
            )}
          </Field>

          {!helpdeskOnlyChosen && (
            <Field>
              <FieldLabel htmlFor="ticket-order">Order</FieldLabel>
              <FieldDescription>
                {customerId
                  ? "The order this is about, if it is about one."
                  : "Pick a customer first — orders belong to a shopper."}
              </FieldDescription>
              <Select
                value={formik.values.orderId}
                onValueChange={(value) =>
                  formik.setFieldValue("orderId", value)
                }
                disabled={!customerId || ordersLoading || busy}
              >
                <SelectTrigger id="ticket-order" className="w-full">
                  <SelectValue
                    placeholder={ordersLoading ? "Loading orders…" : "No order"}
                  />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-72">
                  <SelectItem value={NO_ORDER}>No Order</SelectItem>
                  {orders.map((order) => (
                    <SelectItem key={order.id} value={String(order.id)}>
                      {order.name || `#${order.order_number}`} ·{" "}
                      {formatPrice(
                        Number(order.total_price ?? 0),
                        order.currency,
                      )}{" "}
                      · {formatDate(order.created_at)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="ticket-priority">Priority</FieldLabel>
              <Select
                value={formik.values.priority}
                onValueChange={(value) =>
                  formik.setFieldValue("priority", value)
                }
                disabled={busy}
              >
                <SelectTrigger id="ticket-priority" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((priority) => (
                    <SelectItem key={priority.value} value={priority.value}>
                      {priority.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {!helpdeskOnlyChosen && (
              <Field>
                <FieldLabel htmlFor="ticket-language">Language</FieldLabel>
                <Select
                  value={formik.values.language}
                  onValueChange={(value) =>
                    formik.setFieldValue("language", value)
                  }
                  disabled={busy}
                >
                  <SelectTrigger id="ticket-language" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  {/* Opens below the field and scrolls, like the translate menu,
                    instead of stretching to fit all the languages. */}
                  <SelectContent position="popper" className="max-h-72">
                    {SUPPORTED_LANGUAGES.map((language) => (
                      <SelectItem key={language.code} value={language.code}>
                        {language.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          </div>

          <Field>
            <FieldLabel>
              Tags
              {!helpdeskOnlyChosen && (
                <span className="-ml-1 text-xs text-destructive">*</span>
              )}
            </FieldLabel>
            <FieldDescription>
              {helpdeskOnlyChosen
                ? `Optional. The tags are put on the ticket in ${helpdeskOnly?.platform}.`
                : "Choose at least one of the store's tags."}
            </FieldDescription>
            <MultiSelectCombobox
              options={tagOptions}
              value={formik.values.tagNames}
              onValueChange={(value) => formik.setFieldValue("tagNames", value)}
              placeholder="Add tags…"
              emptyMessage="No matching tags."
              isLoading={FetchSupportTicketTagsIsLoading}
              portalContainer={contentEl}
            />
            {formik.touched.tagNames &&
              typeof formik.errors.tagNames === "string" && (
                <Typography
                  variant="caption"
                  as="p"
                  className="text-destructive"
                  data-field-error
                >
                  {formik.errors.tagNames}
                </Typography>
              )}
          </Field>
        </form>

        {/* One row on a phone too: stacked, the two buttons push Cancel
            past the bottom of the screen. */}
        <DialogFooter className="flex-row justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            type="button"
            // Keep it unavailable until both the customer and required
            // ticket fields are ready.
            disabled={!canSubmit || busy}
            onClick={handleCreate}
          >
            {busy ? (
              <Spinner className="size-4" />
            ) : (
              <IconTicket className="size-4" />
            )}
            Create Ticket
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
