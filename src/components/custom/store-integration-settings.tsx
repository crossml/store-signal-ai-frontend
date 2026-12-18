"use client";

import {
  FetchIntegrationSyncSettings,
  UpdateIntegrationSyncSettings,
  type ConnectedStoreIntegration,
  type HelpdeskCreateMode,
  type HelpdeskTicketType,
  type Integration,
  type IntegrationSyncSettings,
  type SavedIntegrationSyncSettings,
} from "@/redux/api-slice/integrations-slice";

import { useAppDispatch } from "@/redux/hooks";
import { useEffect, useId, useState } from "react";
import { useFormik } from "formik";
import { IconCheck } from "@tabler/icons-react";
import { InfoIcon } from "@/components/custom/info-icon";
import { LoadingState } from "@/components/custom/loading-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** Platforms whose tickets sync, and so have settings for how. */
export const SYNC_SETTINGS_PLATFORMS = new Set(["freshdesk"]);

type Option<Value extends string> = {
  value: Value;
  label: string;
  disabled?: boolean;
};

/**
 * A name with a short line of help under it, and an info icon for the longer
 * explanation on hover. The icon sits inside labels too, so a click on it must
 * not pick the option the label belongs to.
 */
function TitleWithInfo({
  title,
  description,
  info,
  id,
  className,
}: {
  title: string;
  description?: string;
  info?: React.ReactNode;
  /** Id the control uses in `aria-labelledby`. */
  id?: string;
  className?: string;
}) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="flex items-center gap-1.5">
        <span id={id} className={cn("text-sm font-medium", className)}>
          {title}
        </span>
        {info && (
          <span onClick={(event) => event.preventDefault()}>
            <InfoIcon text={info} />
          </span>
        )}
      </span>
      {description && (
        <span className="text-xs text-muted-foreground">{description}</span>
      )}
    </span>
  );
}

/**
 * One setting: its name and help, and the control that changes it. The name is plain text named by `id` for the control, not a
 * `<label>`, so only the control itself changes the setting when it is clicked.
 */
function SettingRow({
  title,
  description,
  info,
  id,
  children,
}: {
  title: string;
  description: string;
  info?: React.ReactNode;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <TitleWithInfo
        title={title}
        description={description}
        info={info}
        id={id}
      />
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SelectSetting<Value extends string>({
  title,
  description,
  info,
  value,
  options,
  disabled,
  onChange,
}: {
  title: string;
  description: string;
  info?: React.ReactNode;
  value: Value;
  options: Option<Value>[];
  disabled?: boolean;
  onChange: (value: Value) => void;
}) {
  const id = useId();

  return (
    <SettingRow title={title} description={description} info={info} id={id}>
      <Select
        value={value}
        onValueChange={(next) => onChange(next as Value)}
        disabled={disabled}
      >
        <SelectTrigger aria-labelledby={id} className="w-full sm:w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingRow>
  );
}

function SwitchSetting({
  title,
  description,
  info,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  description: string;
  info?: React.ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();

  return (
    <SettingRow title={title} description={description} info={info} id={id}>
      <Switch
        aria-labelledby={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </SettingRow>
  );
}

type Settings = SavedIntegrationSyncSettings;

const CREATES_HERE: HelpdeskCreateMode[] = ["from_helpdesk", "two_way"];
const CREATES_THERE: HelpdeskCreateMode[] = ["to_helpdesk", "two_way"];

/** What is kept in step. Fixed for now: it follows where tickets are created. */
const SYNC_CHECKLIST = [
  "Status",
  "Priority",
  "Tags",
  "Assignee",
  "Notes",
  "Replies",
];

const TICKET_TYPES: {
  value: HelpdeskTicketType;
  label: string;
  /** What the type is, and what it means when tickets are only created there. */
  description: (name: string, helpdeskOnly: boolean) => string;
  /** Something to know before choosing it. */
  caution?: (name: string) => string;
}[] = [
  {
    value: "ai",
    label: "AI agent",
    description: (name, helpdeskOnly) =>
      helpdeskOnly
        ? `The customer is given the ${name} ticket number.`
        : "Tickets the AI agent creates from chat.",
  },
  {
    value: "agent",
    label: "Agent",
    description: (name, helpdeskOnly) =>
      helpdeskOnly
        ? `The create ticket form asks for the customer email and creates the ticket in ${name}.`
        : "Tickets your team creates in StoreSignal.",
  },
  {
    value: "email",
    label: "From email",
    description: (name, helpdeskOnly) =>
      helpdeskOnly
        ? `Each email is sent on to ${name} as it arrives.`
        : "Tickets created from customer emails.",
    caution: (name) =>
      `Choose this only if StoreSignal is the single inbox for support email. If the same mailbox also forwards to ${name}, one email can create two tickets.`,
  },
];

/** What the store's choices mean in practice, one plain sentence each. */
function describeChoices(values: Settings, name: string, types: string) {
  const mode = values.create_mode;
  const first: Record<HelpdeskCreateMode, string[]> = {
    from_helpdesk: [
      `A new ticket in ${name} is created in StoreSignal.`,
      "A new ticket in StoreSignal stays in StoreSignal only.",
    ],
    to_helpdesk: [
      `A new StoreSignal ticket (${types}) is also created in ${name}.`,
      `A new ticket in ${name} is not created in StoreSignal.`,
    ],
    two_way: [
      `A new StoreSignal ticket (${types}) is also created in ${name}.`,
      `A new ticket in ${name} is created in StoreSignal. It is never sent back, so there are no duplicates.`,
    ],
    helpdesk_only: [
      `A new ticket from ${types} is created in ${name} only. StoreSignal keeps no copy.`,
      `Replies, status and SLA for these tickets are handled in ${name}.`,
      "They do not appear in StoreSignal lists or reports.",
      "Tickets of any other type stay in StoreSignal as before.",
    ],
  };
  const updates: Record<HelpdeskCreateMode, string[]> = {
    from_helpdesk: [
      `Status, priority, tags, assignee, notes and replies in ${name} are updated in StoreSignal.`,
      `Agent replies in StoreSignal become internal notes. Customers are answered from ${name}.`,
    ],
    to_helpdesk: [
      `Status, priority, tags, assignee, notes and agent replies in StoreSignal are sent to ${name}.`,
      `Customer replies made in ${name} are copied back, so agents still see them.`,
    ],
    two_way: [
      "Status, priority, tags, assignee, notes and replies stay in step both ways.",
    ],
    helpdesk_only: [],
  };
  const afterwards =
    mode === "helpdesk_only"
      ? []
      : values.data_sync
        ? updates[mode]
        : ["After the first copy, nothing is updated."];

  return [...first[mode], ...afterwards];
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 py-5 first:pt-0 last:pb-0">
      <TitleWithInfo
        title={title}
        description={description}
        className="font-semibold"
      />
      {children}
    </section>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
      {children}
    </p>
  );
}

/** What is wrong with a field, shown under it as soon as it is wrong. */
function FieldError({ children }: { children?: React.ReactNode }) {
  return (
    children && (
      <p role="alert" className="text-xs font-medium text-destructive">
        {children}
      </p>
    )
  );
}

function SyncSettingsForm({
  name,
  saved,
  paused,
  setup,
  onSave,
}: {
  name: string;
  saved: Settings;
  /** The integration is off, so the choices can be seen but not changed. */
  paused: boolean;
  /** The store has not chosen yet. Saving as it is keeps the defaults. */
  setup: boolean;
  /** Saves the given choices. Resolves once the request has finished. */
  onSave: (changes: Partial<IntegrationSyncSettings>) => Promise<void>;
}) {
  const formik = useFormik<Settings>({
    initialValues: saved,
    enableReinitialize: true,
    validateOnMount: true,
    // Creating on the helpdesk alone does nothing without a type to create.
    validate: (next) =>
      next.create_mode === "helpdesk_only" && !next.create_types.length
        ? {
            create_types: `Select at least one type. Without one, nothing is created in ${name}.`,
          }
        : {},
    onSubmit: (values) => {
      // Only what was changed, so a save never re-sends a choice that
      // somebody else has changed in the meantime.
      const changes = Object.fromEntries(
        Object.entries(values).filter(
          ([key, value]) =>
            JSON.stringify(value) !==
            JSON.stringify(saved[key as keyof Settings]),
        ),
      );
      return onSave(changes);
    },
  });
  const { values } = formik;
  const mode = values.create_mode;
  const helpdeskOnly = mode === "helpdesk_only";
  const createsHere = CREATES_HERE.includes(mode);
  const createsThere = CREATES_THERE.includes(mode);
  const syncOn = values.data_sync && !helpdeskOnly;
  const typeError =
    typeof formik.errors.create_types === "string"
      ? formik.errors.create_types
      : undefined;
  const pushes = createsThere && syncOn;
  const types = TICKET_TYPES.filter((type) =>
    values.create_types.includes(type.value),
  )
    .map((type) => type.label)
    .join(", ");

  // A choice can leave others without meaning, so they are put back to off.
  const choose = (change: Partial<Settings>) => {
    const next = { ...values, ...change };
    const nextPushes =
      CREATES_THERE.includes(next.create_mode) &&
      next.data_sync &&
      next.create_mode !== "helpdesk_only";
    return formik.setValues({
      ...next,
      import_tickets: CREATES_HERE.includes(next.create_mode)
        ? next.import_tickets
        : "none",
      close_on_auto_close: nextPushes && next.close_on_auto_close,
      email_replies: nextPushes && next.email_replies,
    });
  };

  const toggleType = (type: HelpdeskTicketType, checked: boolean) =>
    choose({
      create_types: checked
        ? [...values.create_types, type]
        : values.create_types.filter((item) => item !== type),
    });

  const modes: { value: HelpdeskCreateMode; title: string; text: string }[] = [
    {
      value: "from_helpdesk",
      title: `${name} → StoreSignal`,
      text: `New ${name} tickets are created in StoreSignal. New StoreSignal tickets stay in StoreSignal.`,
    },
    {
      value: "to_helpdesk",
      title: `StoreSignal → ${name}`,
      text: `New StoreSignal tickets are also created in ${name}. ${name} tickets are not created in StoreSignal.`,
    },
    {
      value: "two_way",
      title: "Two-way",
      text: "New tickets on either side are created on the other side too.",
    },
    {
      value: "helpdesk_only",
      title: `Create in ${name} only`,
      text: `Tickets of the types chosen below are created in ${name} only. StoreSignal keeps no copy.`,
    },
  ];
  const direction: Record<HelpdeskCreateMode, string> = {
    from_helpdesk: `${name} → StoreSignal`,
    to_helpdesk: `StoreSignal → ${name}`,
    two_way: "Two-way",
    helpdesk_only: "Not available",
  };
  // Why the options that change tickets in the helpdesk are off.
  const needsPush = !createsThere
    ? `Off because StoreSignal doesn't send tickets to ${name} in this mode. Choose StoreSignal → ${name} or Two-way in Ticket create.`
    : `Off because Sync ticket updates is off. Turn it on to use this.`;
  // A card that can't be clicked says so with the pointer.
  const cardCursor = paused ? "cursor-not-allowed" : "cursor-pointer";

  return (
    <form onSubmit={formik.handleSubmit} className="flex flex-col gap-5">
      {paused && (
        <Notice>
          {`${name} is off. Turn it on to ${setup ? "continue" : "change these settings"}.`}
        </Notice>
      )}
      {/* A disabled fieldset disables every control inside it at once. */}
      <fieldset
        disabled={paused}
        className="m-0 flex min-w-0 flex-col divide-y border-0 p-0"
      >
        <Section
          title="Ticket create"
          description="Where a new ticket is created."
        >
          <RadioGroup
            value={mode}
            onValueChange={(value) =>
              choose({ create_mode: value as HelpdeskCreateMode })
            }
            aria-label="Ticket create"
            className="grid gap-2 sm:grid-cols-2"
          >
            {modes.map((option) => (
              <label
                key={option.value}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-3",
                  cardCursor,
                  mode === option.value && "border-primary bg-primary/5",
                )}
              >
                <RadioGroupItem value={option.value} className="mt-0.5" />
                <TitleWithInfo title={option.title} description={option.text} />
              </label>
            ))}
          </RadioGroup>

          {(createsThere || helpdeskOnly) && (
            <div className="flex flex-col gap-2">
              <TitleWithInfo
                title="Created by"
                description={
                  helpdeskOnly
                    ? `Tickets of these types are created in ${name} only. They are not saved in StoreSignal.`
                    : `Only StoreSignal tickets of these types are also created in ${name}.`
                }
              />
              <div className="grid gap-2 sm:grid-cols-3">
                {TICKET_TYPES.map((type) => (
                  <label
                    key={type.value}
                    className={cn(
                      "flex items-start gap-2 rounded-lg border p-3",
                      cardCursor,
                      values.create_types.includes(type.value) &&
                        "border-primary bg-primary/5",
                      typeError && "border-destructive",
                    )}
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={values.create_types.includes(type.value)}
                      onCheckedChange={(checked) =>
                        toggleType(type.value, checked === true)
                      }
                    />
                    <TitleWithInfo
                      title={type.label}
                      description={type.description(name, helpdeskOnly)}
                      info={type.caution?.(name)}
                    />
                  </label>
                ))}
              </div>
              <FieldError>{typeError}</FieldError>
              {!helpdeskOnly && !values.create_types.length && (
                <Notice>
                  {mode === "two_way"
                    ? `No type selected, so StoreSignal tickets are not created in ${name}. Only ${name} tickets are created here.`
                    : `No type selected, so StoreSignal tickets are not created in ${name}.`}
                </Notice>
              )}
            </div>
          )}
        </Section>

        <Section
          title="Data sync"
          description="Keep ticket updates in step after the ticket exists. The direction follows Ticket create."
        >
          <SwitchSetting
            title="Sync ticket updates"
            description={
              helpdeskOnly
                ? `Not available. The ticket is saved only in ${name}, so there is nothing in StoreSignal to sync.`
                : values.data_sync
                  ? "Tickets are kept up to date in the direction below."
                  : "Each ticket is copied once and never updated after that."
            }
            info={
              helpdeskOnly || values.data_sync
                ? undefined
                : "The link is kept, so a ticket is never duplicated."
            }
            checked={syncOn}
            disabled={helpdeskOnly}
            onChange={(checked) => choose({ data_sync: checked })}
          />
          {syncOn && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <TitleWithInfo
                  title="Direction"
                  description="Set by Ticket create."
                />
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {direction[mode]}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                <TitleWithInfo
                  title="Kept in step"
                  description="Fixed for now. These always sync together."
                />
                <ul className="flex flex-wrap gap-2">
                  {SYNC_CHECKLIST.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-1 rounded-full border bg-muted/30 px-2.5 py-0.5 text-xs"
                    >
                      <IconCheck className="size-3 text-muted-foreground" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </Section>

        <Section
          title="Other settings"
          description="These turn on or off depending on the choices above."
        >
          <div className="flex flex-col divide-y">
            <SelectSetting
              title="Import existing tickets"
              description={
                createsHere
                  ? `Bring in tickets opened in ${name} before you connected it.`
                  : `Needs ${name} → StoreSignal or Two-way in Ticket create.`
              }
              info={
                createsHere
                  ? "They come in over time, in the background."
                  : undefined
              }
              value={values.import_tickets}
              disabled={!createsHere}
              onChange={(value) => choose({ import_tickets: value })}
              options={[
                { value: "none", label: "Don't import" },
                { value: "30_days", label: "Last 30 days" },
                { value: "60_days", label: "Last 60 days" },
                { value: "90_days", label: "Last 90 days" },
                { value: "all", label: "All tickets" },
              ]}
            />
            <SwitchSetting
              title="Close on auto-close"
              description={
                pushes
                  ? `When StoreSignal closes a resolved ticket automatically, close it in ${name} too.`
                  : needsPush
              }
              checked={values.close_on_auto_close}
              disabled={!pushes}
              onChange={(checked) => choose({ close_on_auto_close: checked })}
            />
            <SwitchSetting
              title="Email replies from StoreSignal too"
              description={
                pushes
                  ? `${name} already emails your replies to the customer. If this is on, the customer gets a duplicate email of each reply, one from ${name} and one from StoreSignal.`
                  : needsPush
              }
              checked={values.email_replies}
              disabled={!pushes}
              onChange={(checked) => choose({ email_replies: checked })}
            />
          </div>
        </Section>

        <Section title="What this means" description="Updates as you choose.">
          <ul className="flex flex-col gap-2">
            {describeChoices(values, name, types || "no type selected").map(
              (line) => (
                <li key={line} className="flex gap-2 text-sm">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  {line}
                </li>
              ),
            )}
          </ul>
        </Section>
      </fieldset>

      <div className="flex justify-end gap-2 border-t pt-4">
        {!setup && !paused && formik.dirty && (
          <Button
            type="button"
            variant="outline"
            disabled={formik.isSubmitting}
            onClick={() => formik.resetForm()}
          >
            Discard
          </Button>
        )}
        <Button
          type="submit"
          disabled={
            paused ||
            formik.isSubmitting ||
            !formik.isValid ||
            !(setup || formik.dirty)
          }
        >
          {formik.isSubmitting && <Spinner data-icon="inline-start" />}
          {setup ? "Save and continue" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

/**
 * How a connected helpdesk syncs with StoreSignal, for the store to choose.
 *
 * Until the store has chosen (or accepted the defaults) this is the only step
 * shown, so nothing starts syncing before it has. After that it follows the
 * webhook setup, which is passed in.
 */
export function SyncSettingsSection({
  integration,
  connection,
  storeCode,
  webhook,
}: {
  integration: Integration;
  connection: ConnectedStoreIntegration;
  storeCode: string;
  webhook: React.ReactNode;
}) {
  const dispatch = useAppDispatch();
  const [saved, setSaved] = useState<SavedIntegrationSyncSettings | null>(null);
  const [error, setError] = useState("");
  const connectionId = connection.id;

  useEffect(() => {
    let stale = false;
    dispatch(
      FetchIntegrationSyncSettings({ store_code: storeCode, id: connectionId }),
    ).then((result) => {
      if (stale) return;
      if (FetchIntegrationSyncSettings.fulfilled.match(result)) {
        setSaved(result.payload);
        setError("");
      } else {
        setError(result.payload ?? "Couldn't load the sync settings.");
      }
    });
    return () => {
      stale = true;
    };
  }, [dispatch, connectionId, storeCode]);

  const save = async (changes: Partial<IntegrationSyncSettings>) => {
    const result = await dispatch(
      UpdateIntegrationSyncSettings({
        store_code: storeCode,
        id: connectionId,
        changes,
      }),
    );
    if (UpdateIntegrationSyncSettings.fulfilled.match(result)) {
      setSaved(result.payload);
    }
  };

  if (!saved && !error) {
    return (
      <Card>
        <CardContent>
          <LoadingState label="Loading sync settings…" className="py-4" />
        </CardContent>
      </Card>
    );
  }

  // If the settings can't be loaded they must not hold the webhook back.
  const setup = saved ? !saved.configured : false;

  return (
    <>
      {!setup && webhook}
      <Card>
        <CardHeader>
          <CardTitle>
            {setup ? "Choose how to sync" : "Sync settings"}
          </CardTitle>
          {setup && (
            <CardDescription>
              {`Nothing syncs until you continue. Continue as it is to keep these defaults. You can change them later.`}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          {saved ? (
            <SyncSettingsForm
              name={integration.name}
              saved={saved}
              paused={connection.status !== "connected"}
              setup={setup}
              onSave={save}
            />
          ) : (
            <p className="text-sm text-destructive">{error}</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
