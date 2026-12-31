"use client";

import {
  FetchHelpdeskImport,
  FetchHelpdeskImportPreview,
  FetchIntegrationSyncSettings,
  FetchIntegrationWebhook,
  ResetHelpdeskImport,
  StartHelpdeskImport,
  UpdateIntegrationSyncSettings,
  type ConnectedStoreIntegration,
  type HelpdeskCreateMode,
  type HelpdeskImportPreview,
  type HelpdeskPreviewParams,
  type HelpdeskImportRun,
  type HelpdeskTicketType,
  type Integration,
  type IntegrationRuleEvent,
  type IntegrationSyncSettings,
  type SavedIntegrationSyncSettings,
} from "@/redux/api-slice/integrations-slice";

import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { useEffect, useId, useState } from "react";
import { useFormik } from "formik";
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
import { Progress } from "@/components/ui/progress";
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

type Option<Value extends string> = {
  value: Value;
  label: string;
};

/** A name with a short line of help under it. */
function TitleWithHelp({
  title,
  description,
  id,
}: {
  title: string;
  description?: string;
  /** Id the control uses in `aria-labelledby`. */
  id?: string;
}) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span id={id} className="text-sm font-medium">
        {title}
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
  id,
  children,
}: {
  title: string;
  description: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <TitleWithHelp title={title} description={description} id={id} />
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SelectSetting<Value extends string>({
  title,
  description,
  value,
  options,
  onChange,
}: {
  title: string;
  description: string;
  value: Value;
  options: Option<Value>[];
  onChange: (value: Value) => void;
}) {
  const id = useId();

  return (
    <SettingRow title={title} description={description} id={id}>
      <Select value={value} onValueChange={(next) => onChange(next as Value)}>
        <SelectTrigger aria-labelledby={id} className="w-full sm:w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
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
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();

  return (
    <SettingRow title={title} description={description} id={id}>
      <Switch
        aria-labelledby={id}
        checked={checked}
        onCheckedChange={onChange}
      />
    </SettingRow>
  );
}

type Settings = SavedIntegrationSyncSettings;

/** How far back existing tickets are synced, by the setting's value. */
const IMPORT_PERIODS: Record<Settings["import_tickets"], string> = {
  none: "Don't sync",
  "30_days": "Last 30 days",
  "60_days": "Last 60 days",
  "90_days": "Last 90 days",
  all: "All tickets",
};

/** An import in this state is still moving, so its progress is polled. */
const IMPORT_ACTIVE: HelpdeskImportRun["status"][] = ["pending", "in_progress"];
const IMPORT_POLL_MS = 5000;

const CREATES_HERE: HelpdeskCreateMode[] = ["from_helpdesk", "two_way"];
const CREATES_THERE: HelpdeskCreateMode[] = ["to_helpdesk", "two_way"];

/**
 * The automation rules the choices need, as the server works it out: new
 * tickets where the helpdesk's are created here, and changes to tickets where
 * they are kept up to date.
 */
const rulesFor = ({
  create_mode,
  data_sync,
}: Settings): IntegrationRuleEvent[] =>
  CREATES_HERE.includes(create_mode)
    ? data_sync
      ? ["created", "updated"]
      : ["created"]
    : [];

/** Ticket types chosen when the store first sets up, so the defaults can be saved. */
const DEFAULT_CREATE_TYPES: HelpdeskTicketType[] = ["ai", "agent"];

const TICKET_TYPES: {
  value: HelpdeskTicketType;
  label: string;
}[] = [
  { value: "ai", label: "From the AI agent" },
  { value: "agent", label: "From your team" },
  { value: "email", label: "From customer emails" },
];

/**
 * Whether a setting is on screen with the other choices as they are. One that is
 * not has no effect, so it is left as it was saved.
 */
function isShown(setting: string, { create_mode, data_sync }: Settings) {
  switch (setting) {
    case "create_types":
      return create_mode !== "from_helpdesk";
    case "data_sync":
      return create_mode !== "helpdesk_only";
    case "close_on_auto_close":
    case "email_replies":
      return CREATES_THERE.includes(create_mode) && data_sync;
    case "import_tickets":
      return create_mode !== "helpdesk_only";
    default:
      return true;
  }
}

/**
 * What a save sends: only what was changed and is on screen. It neither carries
 * an edit the store can no longer see, nor re-sends a choice that somebody else
 * has changed in the meantime.
 */
const changesToSave = (
  values: Settings,
  saved: Settings,
): Partial<IntegrationSyncSettings> =>
  Object.fromEntries(
    Object.entries(values).filter(
      ([key, value]) =>
        isShown(key, values) &&
        JSON.stringify(value) !== JSON.stringify(saved[key as keyof Settings]),
    ),
  );

/**
 * Whether a save imports the helpdesk's tickets. A saved period is imported
 * again when tickets start to be created here again.
 */
const importsOnSave = (values: Settings, saved: Settings) =>
  CREATES_HERE.includes(values.create_mode) &&
  values.import_tickets !== "none" &&
  (values.import_tickets !== saved.import_tickets ||
    !CREATES_HERE.includes(saved.create_mode));

/** Whether the choices send our existing tickets to the helpdesk at all. */
const sendsTickets = ({
  create_mode,
  create_types,
  import_tickets,
}: Settings) =>
  CREATES_THERE.includes(create_mode) &&
  create_types.length > 0 &&
  import_tickets !== "none";

/**
 * Whether a save sends our existing tickets to the helpdesk: when they start to
 * be sent, or the period or the kinds of ticket change.
 */
const exportsOnSave = (values: Settings, saved: Settings, setup: boolean) =>
  sendsTickets(values) &&
  (setup ||
    !sendsTickets(saved) ||
    values.import_tickets !== saved.import_tickets ||
    JSON.stringify(values.create_types) !== JSON.stringify(saved.create_types));

/** The choices to count for, or null if a save would not sync anything old. */
const previewParams = (
  values: Settings,
  saved: Settings,
  setup: boolean,
): HelpdeskPreviewParams | null =>
  importsOnSave(values, saved) || exportsOnSave(values, saved, setup)
    ? {
        import_tickets: values.import_tickets,
        create_mode: values.create_mode,
        create_types: values.create_types,
      }
    : null;

/** How the existing tickets section reads, by where new tickets are created. */
const describeExisting = (
  mode: HelpdeskCreateMode,
  name: string,
): { title: string; text: string; none: string } =>
  ({
    two_way: {
      title: "Sync existing tickets",
      text: `${name} tickets come into StoreSignal, and StoreSignal tickets of the types chosen above go to ${name}. This happens gradually, in the background.`,
      none: "Don't sync",
    },
    from_helpdesk: {
      title: `Import from ${name}`,
      text: "Tickets opened before you connected. They come in gradually, in the background.",
      none: "Don't import",
    },
    to_helpdesk: {
      title: `Send to ${name}`,
      text: `StoreSignal tickets of the types chosen above are created in ${name}. They go gradually, in the background.`,
      none: "Don't send",
    },
    helpdesk_only: { title: "", text: "", none: "" },
  })[mode];

/** What keeping tickets updated does, by where they are created. */
const describeUpdates = (mode: HelpdeskCreateMode, name: string): string =>
  ({
    two_way:
      "Status, priority, tags, assignee, notes and replies stay the same in both.",
    from_helpdesk: `Changes in ${name} show up in StoreSignal. Customers are answered from ${name}, so agent replies here become internal notes.`,
    to_helpdesk: `Changes in StoreSignal go to ${name}. Customer replies made in ${name} still come back here.`,
    helpdesk_only: "",
  })[mode];

export function Section({
  title,
  aside,
  ref,
  children,
}: {
  title: string;
  /** Shown at the end of the heading, such as a status. */
  aside?: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
  children: React.ReactNode;
}) {
  return (
    <section
      ref={ref}
      className="flex scroll-mt-4 flex-col gap-3 py-5 first:pt-0 last:pb-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{title}</h4>
        {aside}
      </div>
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

type ImportCount = {
  preview: HelpdeskImportPreview | null;
  error: string | null;
};

/**
 * Counts what saving the chosen period would bring in and send out, as soon as
 * it is picked. `params` is null when a save would sync nothing old, since
 * saving the same choices again does nothing.
 *
 * @returns The count, null while it is being made, and whether it is.
 */
function useImportCount(
  params: HelpdeskPreviewParams | null,
  storeCode: string,
  connectionId: number,
) {
  const dispatch = useAppDispatch();
  const {
    FetchHelpdeskImportPreviewData: preview,
    FetchHelpdeskImportPreviewIsError: error,
    counted,
  } = useAppSelector(
    (state) => state.GetIntegrationReducer.FetchHelpdeskImportPreviewState,
  );
  const key = params && JSON.stringify(params);

  useEffect(() => {
    if (!key) return;
    dispatch(
      FetchHelpdeskImportPreview({
        store_code: storeCode,
        id: connectionId,
        ...(JSON.parse(key) as HelpdeskPreviewParams),
      }),
    );
  }, [dispatch, key, storeCode, connectionId]);

  const result: ImportCount | null =
    key && JSON.stringify(counted) === key && (preview || error)
      ? { preview, error }
      : null;

  return { result, counting: !!key && !result };
}

const countTickets = (count: number, more = "") =>
  `${count.toLocaleString()}${more} ticket${count === 1 && !more ? "" : "s"}`;

/** What saving the chosen period would bring in and send out; see `useImportCount`. */
function ImportPreview({
  importing,
  sending,
  result,
  name,
}: {
  /** Whether the save imports the helpdesk's tickets. */
  importing: boolean;
  /** Whether the save sends StoreSignal's tickets to the helpdesk. */
  sending: boolean;
  result: ImportCount | null;
  name: string;
}) {
  if (!importing && !sending) return null;
  const preview = result?.preview;
  const more = preview?.capped ? "+" : "";

  return (
    <div
      role="status"
      className={cn(
        "flex flex-col gap-1 rounded-md border px-3 py-2 text-sm",
        result?.error
          ? "border-destructive/40 bg-destructive/5 text-destructive"
          : "border-primary/30 bg-primary/5",
      )}
    >
      {!result && (
        <span className="flex items-center gap-2 text-muted-foreground">
          <Spinner className="size-3.5" />
          {`Counting the tickets…`}
        </span>
      )}
      {result?.error}
      {preview && importing && (
        <p>
          {preview.to_import ? (
            <>
              <strong className="font-semibold">
                {countTickets(preview.to_import, more)}
              </strong>
              {` from ${name} will be imported into StoreSignal.`}
            </>
          ) : (
            <strong className="font-semibold">
              {`No new tickets to import from ${name}.`}
            </strong>
          )}
          {preview.already_here ? (
            <span className="text-muted-foreground">
              {` ${preview.already_here.toLocaleString()}${more} already in StoreSignal will be left as they are.`}
            </span>
          ) : null}
        </p>
      )}
      {preview && sending && (
        <p>
          {preview.to_export ? (
            <>
              <strong className="font-semibold">
                {countTickets(preview.to_export)}
              </strong>
              {` from StoreSignal will be sent to ${name}.`}
            </>
          ) : (
            <strong className="font-semibold">
              {`No StoreSignal tickets to send to ${name}.`}
            </strong>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * How far the latest import has got, as a bar above the rest of the page.
 * Imported and failed over the total give the percentage, so the figures never
 * disagree. A failed import says why and can be started again.
 */
function ImportProgress({
  run,
  canRestart,
  restarting,
  onRestart,
}: {
  run: HelpdeskImportRun;
  /** The connection is on, so an import can be started again. */
  canRestart: boolean;
  restarting: boolean;
  onRestart: () => void;
}) {
  const done = run.imported + run.failed;
  const percent =
    run.status === "completed"
      ? 100
      : run.total
        ? Math.round((done / run.total) * 100)
        : 0;
  const notImported = run.failed
    ? ` · ${run.failed.toLocaleString()} couldn't be imported`
    : "";

  if (run.status === "failed") {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm"
      >
        <span className="font-medium text-destructive">
          {run.last_error || "The import failed."}
          <span className="font-normal text-muted-foreground">
            {` ${run.imported.toLocaleString()} of ${run.total.toLocaleString()} imported${notImported}.`}
          </span>
        </span>
        {canRestart && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={restarting}
            onClick={onRestart}
          >
            {restarting && <Spinner data-icon="inline-start" />}
            Import again
          </Button>
        )}
      </div>
    );
  }

  const label =
    run.status === "pending"
      ? "Counting tickets to import…"
      : run.status === "completed"
        ? `Import complete · ${run.imported.toLocaleString()} of ${run.total.toLocaleString()} imported${notImported}`
        : `Importing tickets… ${done.toLocaleString()} of ${run.total.toLocaleString()} (${percent}%) · ${run.remaining.toLocaleString()} left`;

  return (
    <div className="flex flex-col gap-1.5" aria-live="polite">
      <p className="text-sm font-medium">{label}</p>
      <Progress value={percent} aria-label="Import progress" />
    </div>
  );
}

function SyncSettingsForm({
  name,
  saved,
  paused,
  setup,
  onSave,
  storeCode,
  connectionId,
  liveUpdates,
  rulesPending,
}: {
  name: string;
  saved: Settings;
  /** The integration is off, so the choices can be seen but not changed. */
  paused: boolean;
  /** The store has not chosen yet. Saving as it is keeps the defaults. */
  setup: boolean;
  /** Saves the given choices. Resolves once the request has finished. */
  onSave: (
    changes: Partial<IntegrationSyncSettings>,
    /** Whether the save starts an import, and of how many tickets if known. */
    imports: { starts: boolean; count?: number },
  ) => Promise<void>;
  storeCode: string;
  connectionId: number;
  /** The live updates of the connection, given the rules the choices need. */
  liveUpdates: (rules: IntegrationRuleEvent[]) => React.ReactNode;
  /** Saving has rules to add, even if no choice changed. */
  rulesPending: boolean;
}) {
  const formik = useFormik<Settings>({
    initialValues:
      // Ready for when the choice is shown: at first, or on leaving a mode
      // that does not have it.
      (setup || saved.create_mode === "from_helpdesk") &&
      !saved.create_types.length
        ? { ...saved, create_types: DEFAULT_CREATE_TYPES }
        : saved,
    enableReinitialize: true,
    validateOnMount: true,
    // Creating tickets in the helpdesk does nothing without a type to create.
    validate: (next) =>
      next.create_mode !== "from_helpdesk" && !next.create_types.length
        ? { create_types: `Select at least one type to create in ${name}.` }
        : {},
    onSubmit: (values): Promise<void> =>
      onSave(changesToSave(values, saved), {
        starts: importsOnSave(values, saved),
        count: importCount?.preview?.to_import,
      }),
  });
  const { values } = formik;
  const changed = Object.keys(changesToSave(values, saved)).length > 0;
  const mode = values.create_mode;
  const helpdeskOnly = mode === "helpdesk_only";
  const createsThere = CREATES_THERE.includes(mode);
  const importing = importsOnSave(values, saved);
  const sending = exportsOnSave(values, saved, setup);
  const rules = rulesFor(values);
  const existing = describeExisting(mode, name);
  const { result: importCount, counting } = useImportCount(
    previewParams(values, saved, setup),
    storeCode,
    connectionId,
  );
  const { UpdateIntegrationSyncSettingsIsLoading: saving } = useAppSelector(
    (state) => state.GetIntegrationReducer.UpdateIntegrationSyncSettingsState,
  );
  const typeError =
    typeof formik.errors.create_types === "string"
      ? formik.errors.create_types
      : undefined;
  const pushes = isShown("email_replies", values);
  const choose = (change: Partial<Settings>) =>
    formik.setValues({ ...values, ...change });

  const toggleType = (type: HelpdeskTicketType, checked: boolean) =>
    choose({
      create_types: checked
        ? [...values.create_types, type]
        : values.create_types.filter((item) => item !== type),
    });

  const modes: { value: HelpdeskCreateMode; title: string; text: string }[] = [
    {
      value: "two_way",
      title: "In both",
      text: `A new ticket in StoreSignal or ${name} also appears in the other.`,
    },
    {
      value: "from_helpdesk",
      title: `Bring ${name} tickets into StoreSignal`,
      text: "New StoreSignal tickets stay in StoreSignal.",
    },
    {
      value: "to_helpdesk",
      title: `Send StoreSignal tickets to ${name}`,
      text: `New ${name} tickets stay in ${name}.`,
    },
    {
      value: "helpdesk_only",
      title: `Only in ${name}`,
      text: `New StoreSignal tickets are created in ${name} instead, with no copy here.`,
    },
  ];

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
        <Section title="Where should new tickets go?">
          <RadioGroup
            value={mode}
            onValueChange={(value) =>
              choose({ create_mode: value as HelpdeskCreateMode })
            }
            aria-label="Where should new tickets go?"
            className="gap-0 divide-y overflow-hidden rounded-lg border"
          >
            {modes.map((option) => (
              <label
                key={option.value}
                className={cn(
                  "flex items-start gap-3 px-4 py-3",
                  paused ? "cursor-not-allowed" : "cursor-pointer",
                  mode === option.value && "bg-primary/5",
                )}
              >
                <RadioGroupItem value={option.value} className="mt-0.5" />
                <TitleWithHelp title={option.title} description={option.text} />
              </label>
            ))}
          </RadioGroup>
          {helpdeskOnly && (
            <Notice>
              {`Replies, status and SLA for these tickets are handled in ${name}. They won't appear in StoreSignal lists or reports.`}
            </Notice>
          )}
        </Section>

        {(createsThere || helpdeskOnly) && (
          <Section title={`Which StoreSignal tickets go to ${name}?`}>
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              {TICKET_TYPES.map((type) => (
                <label
                  key={type.value}
                  className={cn(
                    "flex items-center gap-2 text-sm",
                    paused ? "cursor-not-allowed" : "cursor-pointer",
                  )}
                >
                  <Checkbox
                    checked={values.create_types.includes(type.value)}
                    aria-invalid={!!typeError}
                    onCheckedChange={(checked) =>
                      toggleType(type.value, checked === true)
                    }
                  />
                  {type.label}
                </label>
              ))}
            </div>
            <FieldError>{typeError}</FieldError>
            {values.create_types.includes("email") && (
              <Notice>
                {`If your support mailbox also forwards to ${name}, one email can create two tickets there.`}
              </Notice>
            )}
          </Section>
        )}

        {!helpdeskOnly && (
          <Section title="After a ticket is created">
            <div className="flex flex-col divide-y">
              <SwitchSetting
                title="Keep tickets updated"
                description={
                  values.data_sync
                    ? describeUpdates(mode, name)
                    : "Each ticket is copied once and never updated after that."
                }
                checked={values.data_sync}
                onChange={(checked) => choose({ data_sync: checked })}
              />
              {pushes && (
                <>
                  <SwitchSetting
                    title={`Auto-close in ${name} too`}
                    description={`When StoreSignal closes a resolved ticket automatically, close it in ${name} as well.`}
                    checked={values.close_on_auto_close}
                    onChange={(checked) =>
                      choose({ close_on_auto_close: checked })
                    }
                  />
                  <SwitchSetting
                    title="Also email replies from StoreSignal"
                    description={`${name} already emails replies you write in StoreSignal. If this is on, customers also get a duplicate email from StoreSignal.`}
                    checked={values.email_replies}
                    onChange={(checked) => choose({ email_replies: checked })}
                  />
                </>
              )}
            </div>
          </Section>
        )}

        {!helpdeskOnly && (
          <Section title="Existing tickets">
            <SelectSetting
              title={existing.title}
              description={existing.text}
              value={values.import_tickets}
              onChange={(value) => choose({ import_tickets: value })}
              options={Object.entries(IMPORT_PERIODS).map(([value, label]) => ({
                value: value as Settings["import_tickets"],
                label: value === "none" ? existing.none : label,
              }))}
            />
            <ImportPreview
              importing={importing}
              sending={sending}
              result={importCount}
              name={name}
            />
          </Section>
        )}

        {rules.length > 0 && liveUpdates(rules)}
      </fieldset>

      <div className="flex justify-end gap-2 border-t pt-4">
        {!setup && !paused && changed && (
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => formik.resetForm()}
          >
            Discard
          </Button>
        )}
        <Button
          type="submit"
          disabled={
            paused ||
            counting ||
            saving ||
            !formik.isValid ||
            !(setup || changed || rulesPending)
          }
        >
          {saving && <Spinner data-icon="inline-start" />}
          {setup ? "Save and continue" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

/**
 * How a connected helpdesk syncs with StoreSignal, for the store to choose.
 *
 * A new connection chooses first; nothing syncs before it has. The live updates
 * setup, which is passed in, is part of the choices that bring the helpdesk's
 * tickets in.
 */
export function SyncSettingsSection({
  integration,
  connection,
  storeCode,
  liveUpdates,
  rulesPending,
}: {
  integration: Integration;
  connection: ConnectedStoreIntegration;
  storeCode: string;
  liveUpdates: (rules: IntegrationRuleEvent[]) => React.ReactNode;
  rulesPending: boolean;
}) {
  const dispatch = useAppDispatch();
  const connectionId = connection.id;
  const settings = useAppSelector(
    (state) => state.GetIntegrationReducer.FetchIntegrationSyncSettingsState,
  );
  // Until this connection is asked about, the state may be another one's.
  const loaded = settings.connectionId === connectionId;
  const saved = loaded ? settings.FetchIntegrationSyncSettingsData : null;
  const error = loaded ? settings.FetchIntegrationSyncSettingsIsError : null;

  useEffect(() => {
    dispatch(
      FetchIntegrationSyncSettings({ store_code: storeCode, id: connectionId }),
    );
  }, [dispatch, connectionId, storeCode]);

  // The latest import, polled while it is moving. Bumping `importCheck` reads
  // it again at once, as after a save or a restart, which can start one.
  const { FetchHelpdeskImportData: importRun } = useAppSelector(
    (state) => state.GetIntegrationReducer.FetchHelpdeskImportState,
  );
  const { StartHelpdeskImportIsLoading: restarting } = useAppSelector(
    (state) => state.GetIntegrationReducer.StartHelpdeskImportState,
  );
  const [importCheck, setImportCheck] = useState(0);
  // Whether an import was seen moving on this page. One that finished earlier
  // is not shown again; one that finishes while it is watched shows as done
  // until the page is left or refreshed, unless there was nothing to import.
  const [watched, setWatched] = useState(false);
  // The last save was already known to import nothing, so its import is only
  // shown if it finds a ticket after all, or fails.
  const [nothingToImport, setNothingToImport] = useState(false);
  const showImport =
    !!importRun &&
    (importRun.status === "failed" ||
      (importRun.status === "completed"
        ? watched && importRun.total > 0
        : !nothingToImport || importRun.total > 0));

  // One of an earlier visit, or of another connection.
  useEffect(() => {
    dispatch(ResetHelpdeskImport());
  }, [dispatch, connectionId]);

  useEffect(() => {
    let stale = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      const result = await dispatch(
        FetchHelpdeskImport({ store_code: storeCode, id: connectionId }),
      );
      if (stale || !FetchHelpdeskImport.fulfilled.match(result)) return;
      const run = result.payload;
      if (!run || !IMPORT_ACTIVE.includes(run.status)) return;
      setWatched(true);
      timer = setTimeout(load, IMPORT_POLL_MS);
    };
    load();
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [dispatch, connectionId, storeCode, importCheck]);

  const save = async (
    changes: Partial<IntegrationSyncSettings>,
    imports: { starts: boolean; count?: number },
  ) => {
    const result = await dispatch(
      UpdateIntegrationSyncSettings({
        store_code: storeCode,
        id: connectionId,
        changes,
      }),
    );
    // The choices decide whether live updates need our rules.
    if (UpdateIntegrationSyncSettings.fulfilled.match(result)) {
      dispatch(
        FetchIntegrationWebhook({ store_code: storeCode, id: connectionId }),
      );
    }
    // A save that starts no import must not bring back an earlier one's result.
    if (
      UpdateIntegrationSyncSettings.fulfilled.match(result) &&
      imports.starts
    ) {
      dispatch(ResetHelpdeskImport());
      setWatched(true);
      setNothingToImport(imports.count === 0);
      setImportCheck((count) => count + 1);
    }
  };

  const restartImport = async () => {
    const result = await dispatch(
      StartHelpdeskImport({ store_code: storeCode, id: connectionId }),
    );
    if (StartHelpdeskImport.fulfilled.match(result)) {
      setNothingToImport(false);
      setWatched(true);
      setImportCheck((count) => count + 1);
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
      {!setup && showImport && (
        <ImportProgress
          run={importRun}
          canRestart={connection.status === "connected"}
          restarting={restarting}
          onRestart={restartImport}
        />
      )}
      <Card>
        <CardHeader>
          <CardTitle>
            {setup ? "Choose how to sync" : "Sync settings"}
          </CardTitle>
          {setup && (
            <CardDescription>
              Nothing syncs until you save. You can change these later.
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
              storeCode={storeCode}
              connectionId={connectionId}
              liveUpdates={liveUpdates}
              rulesPending={rulesPending}
            />
          ) : (
            <p className="text-sm text-destructive">{error}</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
