"use client";

import {
  ChooseConnectionGroups,
  ConnectStoreIntegration,
  DisconnectStoreIntegration,
  FetchConnectionGroups,
  FetchIntegrations,
  FetchHelpdeskAccounts,
  FetchHelpdeskGroups,
  FetchStoreIntegrations,
  ResetConnectionGroups,
  ResetHelpdeskAccounts,
  ResetHelpdeskGroups,
  SetStoreIntegrationEnabled,
  type ConnectedStoreIntegration,
  type HelpdeskGroup,
  type Integration,
  type IntegrationAttribute,
} from "@/redux/api-slice/integrations-slice";
import {
  IconArrowLeft,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconLock,
  IconPlugConnectedX,
} from "@tabler/icons-react";

import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { applyServerFieldErrors, serverFieldErrors } from "@/lib/form-errors";
import { useEffect, useState } from "react";
import { useFormik } from "formik";
import Link from "next/link";
import { InfoIcon } from "@/components/custom/info-icon";
import { LoadingState } from "@/components/custom/loading-state";
import { SyncSettingsSection } from "@/components/custom/store-integration-settings";
import {
  AUTOMATED_PLATFORMS,
  LiveUpdates,
  rulesPending,
  WebhookCard,
  useWebhookSetup,
} from "@/components/custom/store-integration-webhook";
import {
  HELPDESK_SLUGS,
  IntegrationLogo,
  StatusBadge,
  integrationSlug,
} from "@/components/custom/store-integrations-tab-content";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

const LIST_HREF = "/settings/integrations";

// What the merchant should have at hand before they start, keyed by slug.
const REQUIREMENTS: Record<string, string[]> = {
  freshdesk: [
    "The API key of a Freshdesk admin",
    "The Growth plan or higher, which Freshdesk requires for webhooks",
  ],
  zendesk: [
    "Admin access to your Zendesk account",
    "A confidential OAuth client, created in Admin Center",
    "That client's ID and secret",
  ],
  gorgias: [
    "Admin access to your Gorgias account",
    "Your Gorgias email and REST API key",
  ],
  intercom: [
    "Admin access to your Intercom workspace",
    "An app in the Intercom Developer Hub",
    "That app's access token and client secret",
  ],
};

// Platforms whose account can be shared by several stores of a company, each
// handling its own groups, with what the platform calls them.
// TODO: add zendesk ("groups"), gorgias ("teams") and intercom ("teams") once
// their adapters support sharing an account (see the TODO on each adapter).
const GROUPS_TERM: Record<string, string> = { freshdesk: "groups" };

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

// Saved attributes worth showing to the merchant, in display order.
const ACCOUNT_DETAILS = [
  { key: "account_name", label: "Account" },
  { key: "username", label: "Email" },
];

// The names of the groups a connection handles; none means only tickets in no group.
function savedGroups(connection: ConnectedStoreIntegration | undefined) {
  const saved = connection?.attributes.find((a) => a.key === "groups")?.value;
  try {
    return (JSON.parse(saved ?? "[]") as { name: string }[]).map(
      (group) => group.name,
    );
  } catch {
    return [];
  }
}

const howItWorks = (name: string, automated: boolean) => [
  {
    title: "Connect your account",
    text: `Add your ${name} details once. We check that they work before saving them.`,
  },
  automated
    ? {
        title: "Turn on live updates",
        text: `We add 2 automation rules in ${name} for you, and you test them with one ticket.`,
      }
    : {
        title: "Add the webhook",
        text: `We give you a link to paste into ${name}. It lets ${name} tell us the moment something happens. Takes about 5 minutes.`,
      },
  {
    title: "A customer writes in",
    text: `Their ticket in ${name} shows up in your StoreSignal help desk, along with new messages.`,
  },
  {
    title: "Your team responds",
    text: `Reply or resolve from StoreSignal and ${name} is updated too, so both places show the same thing.`,
  },
];

// Attributes vary per integration, so form values are keyed by attribute `code`.
type IntegrationFormValues = Record<string, string>;

/** What is wrong with a detail's length or form, if anything. */
function limitError(attr: IntegrationAttribute, value: string) {
  const { min_length, pattern, pattern_message } = attr.limits ?? {};
  if (min_length && value.length < min_length) {
    return `${attr.display_name} must be at least ${min_length} characters`;
  }
  if (pattern && !new RegExp(`^${pattern}$`, "i").test(value)) {
    return pattern_message;
  }
  return undefined;
}

/** A detail's input, with an eye to show or hide it when it is a secret. */
function CredentialInput({
  secret,
  ...props
}: React.ComponentProps<"input"> & { secret: boolean }) {
  const [shown, setShown] = useState(false);

  if (!secret) return <Input {...props} />;
  return (
    <InputGroup>
      <InputGroupInput {...props} type={shown ? "text" : "password"} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          type="button"
          size="icon-xs"
          aria-label={shown ? "Hide" : "Show"}
          onClick={() => setShown((visible) => !visible)}
        >
          {shown ? <IconEyeOff /> : <IconEye />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}

function inputTypeFor(type: IntegrationAttribute["type"]): string {
  if (type === "password") return "password";
  if (type === "url") return "url";
  return "text";
}

// The groups of an account to tick. A group another store handles is shown but
// can't be chosen.
function GroupChoices({
  groups,
  chosen,
  term,
  onToggle,
}: {
  groups: HelpdeskGroup[];
  chosen: string[];
  term: string;
  onToggle: (id: string, checked: boolean) => void;
}) {
  if (groups.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        This account has no {term}.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {groups.map((group) => (
        <li key={group.id}>
          <label
            className={`flex w-fit items-center gap-2 text-sm ${group.used_by ? "cursor-not-allowed" : "cursor-pointer"}`}
          >
            <Checkbox
              className="cursor-[inherit]"
              checked={chosen.includes(group.id)}
              disabled={Boolean(group.used_by)}
              onCheckedChange={(checked) =>
                onToggle(group.id, checked === true)
              }
            />
            <span>{group.name}</span>
            {group.used_by && (
              <span className="text-xs text-muted-foreground">
                Handled by {group.used_by}
              </span>
            )}
          </label>
        </li>
      ))}
    </ul>
  );
}

// Lets a connected store that has no groups choose them. The
// tickets it has stay as they are and keep syncing; only the ones created
// from now on have to be in a chosen group. It can't be changed afterwards.
function ChooseGroups({
  connection,
  storeCode,
  term,
}: {
  connection: ConnectedStoreIntegration;
  storeCode: string;
  term: string;
}) {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const {
    FetchConnectionGroupsListData: groups,
    FetchConnectionGroupsIsError: loadError,
  } = useAppSelector(
    (state) => state.GetIntegrationReducer.FetchConnectionGroupsState,
  );
  const {
    ChooseConnectionGroupsIsLoading: saving,
    ChooseConnectionGroupsIsError: saveError,
  } = useAppSelector(
    (state) => state.GetIntegrationReducer.ChooseConnectionGroupsState,
  );

  const reason = (payload: unknown, fallback: string) =>
    Object.values(serverFieldErrors(payload))[0] ??
    (payload as { message?: string } | undefined)?.message ??
    fallback;

  const error = loadError
    ? reason(loadError, `Couldn't load the ${term}.`)
    : saveError && reason(saveError, `Couldn't save the ${term}.`);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setChosen([]);
    dispatch(ResetConnectionGroups());
    dispatch(
      FetchConnectionGroups({ store_code: storeCode, id: connection.id }),
    );
  };

  const save = async () => {
    const result = await dispatch(
      ChooseConnectionGroups({
        store_code: storeCode,
        id: connection.id,
        group_ids: chosen,
      }),
    );
    if (ChooseConnectionGroups.fulfilled.match(result)) {
      setOpen(false);
      dispatch(FetchStoreIntegrations(storeCode));
    }
  };

  return (
    <>
      <Button variant="outline" onClick={() => onOpenChange(true)}>
        Choose {term}
      </Button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Choose {term} for this store</DialogTitle>
            <DialogDescription>
              From now on, only new tickets in these {term} are added to this
              store. Tickets it already has stay as they are and keep syncing.
              Once chosen, the {term} can&apos;t be changed.
            </DialogDescription>
          </DialogHeader>

          {groups ? (
            <GroupChoices
              groups={groups}
              chosen={chosen}
              term={term}
              onToggle={(id, checked) =>
                setChosen((current) =>
                  checked
                    ? [...current, id]
                    : current.filter((item) => item !== id),
                )
              }
            />
          ) : (
            !error && <LoadingState label={`Loading ${term}…`} />
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button disabled={saving || chosen.length === 0} onClick={save}>
              {saving && <Spinner data-icon="inline-start" />}
              Save {term}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ConnectCard({
  integration,
  storeCode,
}: {
  integration: Integration;
  storeCode: string;
}) {
  const dispatch = useAppDispatch();

  const { ConnectStoreIntegrationIsLoading } = useAppSelector(
    (state) => state.GetIntegrationReducer.ConnectStoreIntegrationState,
  );

  // Attributes come back ordered from the API; sort defensively so the form
  // renders deterministically regardless of payload order.
  const attributes = [...integration.attributes].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );

  // A platform with groups connects in two steps: the credentials, which are
  // verified by looking the account's groups up, then the groups the store
  // handles. `groups` is null on the first step.
  const groupsTerm = GROUPS_TERM[integrationSlug(integration)];
  const {
    FetchHelpdeskGroupsData,
    FetchHelpdeskGroupsIsLoading: loadingGroups,
  } = useAppSelector(
    (state) => state.GetIntegrationReducer.FetchHelpdeskGroupsState,
  );
  const groups = FetchHelpdeskGroupsData?.groups ?? null;
  // The store that already handles the tickets in no group, if one does.
  const ungroupedBy = FetchHelpdeskGroupsData?.ungrouped_used_by ?? null;
  const [chosenGroups, setChosenGroups] = useState<string[]>([]);

  // Other stores of the company may already use an account on this helpdesk.
  // One of them can be used again without typing its details: the server
  // reads them from that store's connection. `usedAccount` is that
  // connection, or null for typing the details of another account. The first
  // is suggested until the merchant picks one.
  const { FetchHelpdeskAccountsListData: accounts } = useAppSelector(
    (state) => state.GetIntegrationReducer.FetchHelpdeskAccountsState,
  );
  const [pickedAccount, setPickedAccount] = useState<number | null>();
  const usedAccount =
    pickedAccount === undefined ? (accounts[0]?.id ?? null) : pickedAccount;

  useEffect(() => {
    if (groupsTerm) {
      dispatch(
        FetchHelpdeskAccounts({
          store_code: storeCode,
          integration: integration.id,
        }),
      );
    }
    // They belong to this form, so the next one starts without them.
    return () => {
      dispatch(ResetHelpdeskAccounts());
      dispatch(ResetHelpdeskGroups());
    };
  }, [dispatch, groupsTerm, storeCode, integration.id]);

  const toAttribute = (values: IntegrationFormValues) =>
    usedAccount === null
      ? attributes.map((attr) => ({
          key: attr.code,
          value: values[attr.code]?.trim() ?? "",
        }))
      : [];

  const backToCredentials = () => {
    dispatch(ResetHelpdeskGroups());
    setChosenGroups([]);
    formik.setStatus(undefined);
  };

  // Credentials are only ever wrong according to the server, so its verdict
  // has to land on the field it rejected. What names no field (the helpdesk
  // can't be reached) is shown over the button instead.
  const showServerError = (payload: unknown, fallback: string) => {
    applyServerFieldErrors(formik, payload);
    const named = serverFieldErrors(payload);
    formik.setStatus(
      attributes.some((a) => named[a.code])
        ? undefined
        : (named.integration ??
            (payload as { message?: string } | undefined)?.message ??
            fallback),
    );
  };

  const formik = useFormik<IntegrationFormValues>({
    initialValues: Object.fromEntries(attributes.map((a) => [a.code, ""])),
    // So the button is off from the start, while the fields are still empty.
    validateOnMount: true,
    validate: (values) => {
      const errors: Record<string, string> = {};
      if (usedAccount !== null) return errors;
      for (const attr of attributes) {
        const value = values[attr.code]?.trim() ?? "";
        const error = value
          ? limitError(attr, value)
          : attr.is_required && `${attr.display_name} is required`;
        if (error) errors[attr.code] = error;
      }
      return errors;
    },
    onSubmit: async (values) => {
      if (groupsTerm && groups === null) {
        await loadGroups(values);
        return;
      }
      const result = await dispatch(
        ConnectStoreIntegration({
          store_code: storeCode,
          integration: integration.id,
          attribute: toAttribute(values),
          group_ids: chosenGroups,
          use_account_of: usedAccount ?? undefined,
        }),
      );

      if (ConnectStoreIntegration.fulfilled.match(result)) {
        dispatch(FetchStoreIntegrations(storeCode));
        return;
      }
      // The credentials were fine a step ago, so the groups step shows the
      // reason as it is; on the one step it lands on the field.
      showServerError(
        result.payload,
        `Couldn't connect ${integration.name}. Please try again.`,
      );
    },
  });

  // None of the details asked for (account name, keys, tokens) has a space in
  // it, so none is let in, whether typed or pasted.
  const onChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    formik.setStatus(undefined);
    formik.setFieldValue(
      event.target.name,
      event.target.value.replace(/\s/g, ""),
    );
  };

  // Verifies the credentials by asking the account for its groups.
  const loadGroups = async (values: IntegrationFormValues) => {
    const result = await dispatch(
      FetchHelpdeskGroups({
        store_code: storeCode,
        integration: integration.id,
        attribute: toAttribute(values),
        use_account_of: usedAccount ?? undefined,
      }),
    );
    if (FetchHelpdeskGroups.fulfilled.match(result)) return;
    showServerError(
      result.payload,
      `Couldn't check your ${integration.name} details. Please try again.`,
    );
  };

  // Stores share an account without overlapping: each group goes to one store,
  // and the tickets in no group to one store too. So a store may skip its
  // groups only while no other store has.
  const groupsRequired = ungroupedBy !== null;
  // Required, yet every group is taken: one has to be made on the helpdesk.
  const noFreeGroup =
    groupsRequired && Boolean(groups?.every((group) => group.used_by));

  const toggleGroup = (id: string, checked: boolean) =>
    setChosenGroups((current) =>
      checked ? [...current, id] : current.filter((item) => item !== id),
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Connect {integration.name}
          <InfoIcon text="Enter your account details. We'll check them before anything is saved." />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-5">
          {!groups && accounts.length > 0 && (
            <RadioGroup
              value={usedAccount === null ? "new" : String(usedAccount)}
              onValueChange={(value) => {
                formik.setStatus(undefined);
                setPickedAccount(value === "new" ? null : Number(value));
              }}
              className="flex flex-col gap-2"
            >
              {accounts.map((account) => (
                <label
                  key={account.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${usedAccount === account.id ? "border-primary bg-primary/5" : ""}`}
                >
                  <RadioGroupItem
                    value={String(account.id)}
                    className="mt-0.5"
                  />
                  <span className="flex flex-col gap-0.5 text-sm">
                    <span className="font-medium">
                      Use the same account as {account.stores.join(", ")}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {account.account}. No need to enter the details again.
                    </span>
                  </span>
                </label>
              ))}
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${usedAccount === null ? "border-primary bg-primary/5" : ""}`}
              >
                <RadioGroupItem value="new" className="mt-0.5" />
                <span className="flex flex-col gap-0.5 text-sm">
                  <span className="font-medium">
                    Use a different {integration.name} account
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Enter the details of that account.
                  </span>
                </span>
              </label>
            </RadioGroup>
          )}

          {!groups && usedAccount === null && integration.steps_for_creds && (
            <div className="rounded-lg bg-primary/5 p-3 text-sm break-words">
              <div
                className="editor-container__editor flex flex-col gap-2 leading-relaxed"
                dangerouslySetInnerHTML={{
                  __html: integration.steps_for_creds,
                }}
              />
            </div>
          )}

          {!groups &&
            usedAccount === null &&
            attributes.map((attribute) => {
              const error =
                formik.touched[attribute.code] && formik.errors[attribute.code];

              return (
                <Field key={attribute.code} className="w-full gap-1.5">
                  <FieldLabel htmlFor={attribute.code}>
                    {attribute.display_name}
                  </FieldLabel>

                  {attribute.type === "select" ? (
                    <Select
                      value={formik.values[attribute.code] ?? ""}
                      onValueChange={(value) => {
                        formik.setStatus(undefined);
                        formik.setFieldValue(attribute.code, value);
                        formik.setFieldTouched(attribute.code, true, false);
                      }}
                    >
                      <SelectTrigger
                        id={attribute.code}
                        className="w-full"
                        aria-invalid={Boolean(error)}
                      >
                        <SelectValue placeholder={attribute.display_name} />
                      </SelectTrigger>
                      <SelectContent>
                        {(attribute.options ?? []).map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <CredentialInput
                      secret={attribute.type === "password"}
                      id={attribute.code}
                      name={attribute.code}
                      type={inputTypeFor(attribute.type)}
                      placeholder={
                        attribute.placeholder ?? attribute.display_name
                      }
                      autoComplete="off"
                      maxLength={attribute.limits?.max_length}
                      aria-invalid={Boolean(error)}
                      value={formik.values[attribute.code] ?? ""}
                      onChange={onChange}
                      onBlur={formik.handleBlur}
                    />
                  )}

                  {error && (
                    <p className="text-xs text-destructive">
                      {formik.errors[attribute.code]}
                    </p>
                  )}
                </Field>
              );
            })}

          {groups && groupsTerm && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">
                  {capitalize(groupsTerm)}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({groupsRequired ? "required" : "optional"})
                  </span>
                </span>
                <p className="text-xs text-muted-foreground">
                  {groupsRequired
                    ? `${ungroupedBy} already receives the tickets of this ${integration.name} account that are in no group, so this store must handle some ${groupsTerm}. Each one can be handled by one store only.`
                    : `Choose the ${groupsTerm} this store handles. Each one can be handled by one store only. Leave it empty to receive only the tickets that are in no group.`}
                </p>
                {noFreeGroup && (
                  <p className="text-xs font-medium text-destructive">
                    {`Every ${groupsTerm.replace(/s$/, "")} is handled by another store. Create one for this store in ${integration.name}, then go back and continue again.`}
                  </p>
                )}
              </div>
              <GroupChoices
                groups={groups}
                chosen={chosenGroups}
                term={groupsTerm}
                onToggle={toggleGroup}
              />
            </div>
          )}

          {formik.status && (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {formik.status}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <IconLock className="size-3.5" />
              Your keys are stored encrypted.
            </span>
            <div className="flex items-center gap-2">
              {groups && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={ConnectStoreIntegrationIsLoading}
                  onClick={backToCredentials}
                >
                  Back
                </Button>
              )}
              <Button
                type="submit"
                disabled={
                  ConnectStoreIntegrationIsLoading ||
                  loadingGroups ||
                  (usedAccount === null && !formik.isValid) ||
                  (Boolean(groups) &&
                    groupsRequired &&
                    chosenGroups.length === 0)
                }
              >
                {(ConnectStoreIntegrationIsLoading || loadingGroups) && (
                  <Spinner data-icon="inline-start" />
                )}
                {groupsTerm && !groups
                  ? "Continue"
                  : `Connect ${integration.name}`}
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function OnOffSwitch({
  integration,
  connection,
  storeCode,
}: {
  integration: Integration;
  connection: ConnectedStoreIntegration;
  storeCode: string;
}) {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const { SetStoreIntegrationEnabledIsLoading } = useAppSelector(
    (state) => state.GetIntegrationReducer.SetStoreIntegrationEnabledState,
  );
  const { FetchStoreIntegrationsIsLoading } = useAppSelector(
    (state) => state.GetIntegrationReducer.FetchStoreIntegrationsState,
  );
  // Until the page shows the new status, so it can't be confirmed twice.
  const saving =
    SetStoreIntegrationEnabledIsLoading || FetchStoreIntegrationsIsLoading;
  // What the dialog asks about. Set when it opens and kept while it closes,
  // so its text doesn't flip as the new status arrives.
  const [turningOn, setTurningOn] = useState(false);
  const enabled = connection.status === "connected";
  const { name } = integration;
  const automated = AUTOMATED_PLATFORMS.has(integrationSlug(integration));

  const ask = (checked: boolean) => {
    setTurningOn(checked);
    setOpen(true);
  };

  const confirm = async () => {
    const result = await dispatch(
      SetStoreIntegrationEnabled({
        store_code: storeCode,
        id: connection.id,
        enabled: turningOn,
      }),
    );
    if (SetStoreIntegrationEnabled.fulfilled.match(result)) {
      await dispatch(FetchStoreIntegrations(storeCode));
      setOpen(false);
    }
  };

  return (
    <>
      <label className="flex items-center gap-3 rounded-lg border bg-card px-4 py-2.5">
        <span className="text-sm font-medium">{enabled ? "On" : "Off"}</span>
        <Switch
          checked={enabled}
          onCheckedChange={ask}
          aria-label="Turn this integration on or off"
        />
      </label>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Turn {turningOn ? "on" : "off"} {name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {turningOn
                ? `Tickets and replies will sync with ${name} again.${automated ? " We'll also bring in what changed while it was off." : " You don't need to set up the webhook again."}`
                : `Tickets and replies will stop syncing with ${name}. Your setup and existing tickets stay, so you can turn it back on anytime.${automated ? ` Any rules we added in ${name} are turned off too.` : ""}`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              // Stays open while the request runs; closed on success.
              onClick={(event) => {
                event.preventDefault();
                confirm();
              }}
            >
              {saving && <Spinner data-icon="inline-start" />}
              Turn {turningOn ? "on" : "off"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function DisconnectButton({
  integration,
  connection,
  storeCode,
}: {
  integration: Integration;
  connection: ConnectedStoreIntegration;
  storeCode: string;
}) {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);

  const { DisconnectStoreIntegrationIsLoading } = useAppSelector(
    (state) => state.GetIntegrationReducer.DisconnectStoreIntegrationState,
  );

  const disconnect = async () => {
    const result = await dispatch(
      DisconnectStoreIntegration({ store_code: storeCode, id: connection.id }),
    );
    if (DisconnectStoreIntegration.fulfilled.match(result)) {
      setOpen(false);
      dispatch(FetchStoreIntegrations(storeCode));
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="w-full text-destructive">
          <IconPlugConnectedX data-icon="inline-start" />
          Disconnect
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect {integration.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Syncing with {integration.name} will stop and your saved keys will
            be deleted
            {AUTOMATED_PLATFORMS.has(integrationSlug(integration))
              ? ", along with any rules we added there"
              : ""}
            . Tickets that already came in will stay. If you only want to pause
            it, turn it off instead.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={DisconnectStoreIntegrationIsLoading}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={DisconnectStoreIntegrationIsLoading}
            // Stays open while the request runs; closed on success.
            onClick={(event) => {
              event.preventDefault();
              disconnect();
            }}
          >
            {DisconnectStoreIntegrationIsLoading && (
              <Spinner data-icon="inline-start" />
            )}
            Disconnect
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** What a connected store sets up: live updates first, then how to sync. */
function ConnectedSetup({
  integration,
  connection,
  storeCode,
}: {
  integration: Integration;
  connection: ConnectedStoreIntegration;
  storeCode: string;
}) {
  const webhook = useWebhookSetup(connection, storeCode);

  if (!AUTOMATED_PLATFORMS.has(integrationSlug(integration))) {
    return (
      <WebhookCard
        integration={integration}
        paused={connection.status === "paused"}
        {...webhook}
      />
    );
  }

  return (
    <SyncSettingsSection
      integration={integration}
      connection={connection}
      storeCode={storeCode}
      rulesPending={rulesPending(webhook.setup)}
      liveUpdates={(rules) => (
        <LiveUpdates
          integration={integration}
          connection={connection}
          storeCode={storeCode}
          groups={savedGroups(connection)}
          rules={rules}
          {...webhook}
        />
      )}
    />
  );
}

function BackLink() {
  return (
    <Button variant="ghost" size="sm" className="-ml-2 self-start" asChild>
      <Link href={LIST_HREF}>
        <IconArrowLeft data-icon="inline-start" />
        Integrations
      </Link>
    </Button>
  );
}

export default function StoreIntegrationDetail({ slug }: { slug: string }) {
  const dispatch = useAppDispatch();
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const stores = useAppSelector(
    (state) => state.GetStoresReducer.GetStoresState.GetStoresListData,
  );
  const integrations = useAppSelector(
    (state) =>
      state.GetIntegrationReducer.FetchIntegrationsState
        .FetchIntegrationsListData,
  );
  const connections = useAppSelector(
    (state) =>
      state.GetIntegrationReducer.FetchStoreIntegrationsState
        .FetchStoreIntegrationsListData,
  );

  // The store the data on screen belongs to. Until it matches, the lists in
  // Redux may still be empty or another store's. Later refetches (after a
  // connect or a switch) don't reset it, so the page doesn't flash.
  const [loadedFor, setLoadedFor] = useState("");

  useEffect(() => {
    if (!storeCode) return;
    let stale = false;
    Promise.all([
      dispatch(FetchIntegrations()),
      dispatch(FetchStoreIntegrations(storeCode)),
    ]).then(() => {
      if (!stale) setLoadedFor(storeCode);
    });
    return () => {
      stale = true;
    };
  }, [storeCode, dispatch]);

  if (!storeCode || loadedFor !== storeCode) {
    return <LoadingState className="w-full" />;
  }

  const integration = integrations.find(
    (item) => integrationSlug(item) === slug,
  );

  if (!integration) {
    return (
      <div className="flex flex-col gap-6 p-4">
        <BackLink />
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <IconPlugConnectedX />
            </EmptyMedia>
            <EmptyTitle>Integration not found</EmptyTitle>
            <EmptyDescription>
              This integration doesn&apos;t exist or isn&apos;t available right
              now.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  const connection = connections.find(
    (item) => item.integration === integration.id,
  );
  // A store uses one helpdesk at a time; the backend enforces it.
  const otherHelpdesk = integrations.find(
    (item) =>
      item.id !== integration.id &&
      HELPDESK_SLUGS.has(integrationSlug(item)) &&
      connections.some((c) => c.integration === item.id),
  );
  const storeName =
    stores.find((store) => store.code === storeCode)?.name ?? storeCode;
  const requirements = REQUIREMENTS[slug] ?? [];
  const groupsTerm = GROUPS_TERM[slug];
  const handledGroups = savedGroups(connection);
  const details = [
    { label: "Store", value: storeName },
    ...ACCOUNT_DETAILS.flatMap(({ key, label }) => {
      const value = connection?.attributes.find((a) => a.key === key)?.value;
      return value ? [{ label, value }] : [];
    }),
    ...(groupsTerm
      ? [
          {
            label: capitalize(groupsTerm),
            value: handledGroups.join(", ") || "Tickets in no group",
          },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-full w-full flex-col gap-6 p-4">
      <BackLink />

      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <IntegrationLogo integration={integration} className="size-16" />
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold">{integration.name}</h1>
              {connection && <StatusBadge status={connection.status} />}
            </div>
            <p className="text-sm text-muted-foreground">
              {integration.description}
            </p>
          </div>
        </div>
        {connection && (
          <OnOffSwitch
            integration={integration}
            connection={connection}
            storeCode={storeCode}
          />
        )}
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {connection ? (
            <ConnectedSetup
              key={connection.id}
              integration={integration}
              connection={connection}
              storeCode={storeCode}
            />
          ) : otherHelpdesk ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  {otherHelpdesk.name} is connected to this store
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                A store can use one helpdesk at a time. Disconnect{" "}
                {otherHelpdesk.name} first to connect {integration.name}.
              </CardContent>
            </Card>
          ) : (
            <ConnectCard
              key={`${integration.id}-${storeCode}`}
              integration={integration}
              storeCode={storeCode}
            />
          )}
        </div>

        <aside className="flex flex-col gap-6">
          {connection ? (
            <Card>
              <CardHeader>
                <CardTitle>Connection</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <dl className="flex flex-col gap-3 text-sm">
                  {details.map(({ label, value }) => (
                    <div key={label} className="flex flex-col gap-0.5">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="font-medium break-all">{value}</dd>
                    </div>
                  ))}
                </dl>
                {groupsTerm && handledGroups.length === 0 && (
                  <ChooseGroups
                    key={connection.id}
                    connection={connection}
                    storeCode={storeCode}
                    term={groupsTerm}
                  />
                )}
                <DisconnectButton
                  integration={integration}
                  connection={connection}
                  storeCode={storeCode}
                />
              </CardContent>
            </Card>
          ) : (
            requirements.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    What you&apos;ll need
                    <InfoIcon
                      text={
                        <ol className="flex list-decimal flex-col gap-1.5 pl-4">
                          {howItWorks(
                            integration.name,
                            AUTOMATED_PLATFORMS.has(slug),
                          ).map((step) => (
                            <li key={step.title}>
                              <span className="font-medium">{step.title}.</span>{" "}
                              {step.text}
                            </li>
                          ))}
                        </ol>
                      }
                    />
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="flex flex-col gap-3 text-sm">
                    {requirements.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <IconCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span className="text-muted-foreground">{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )
          )}
        </aside>
      </div>
    </div>
  );
}
