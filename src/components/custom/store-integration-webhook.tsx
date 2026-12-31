"use client";

import {
  AddIntegrationRules,
  CheckIntegrationRules,
  FetchIntegrationWebhook,
  ResetAddIntegrationRules,
  type ConnectedStoreIntegration,
  type Integration,
  type IntegrationRuleEvent,
  type IntegrationWebhookSetup,
} from "@/redux/api-slice/integrations-slice";
import {
  IconChevronDown,
  IconChevronUp,
  IconCircleCheckFilled,
  IconCopy,
  IconExternalLink,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { RULE_PURPOSES, RULES_PATHS } from "@/lib/config";
import { InfoIcon } from "@/components/custom/info-icon";
import { LoadingState } from "@/components/custom/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { cn } from "@/lib/utils";
import { Section } from "@/components/custom/store-integration-settings";
import { integrationSlug } from "@/components/custom/store-integrations-tab-content";

/** Platforms where we can add the rules that send webhooks ourselves. */
export const AUTOMATED_PLATFORMS = new Set(["freshdesk"]);

// Where a new ticket is created on the merchant's own helpdesk.
const NEW_TICKET_PATHS: Record<string, string> = {
  freshdesk: "/a/tickets/new",
};

// How often to ask whether a webhook has arrived, while the setup is open.
const WEBHOOK_POLL_MS = 5000;

function NumberedList({
  items,
}: {
  items: { title?: string; text: string }[];
}) {
  return (
    <ol className="flex flex-col gap-4">
      {items.map((item, index) => (
        <li key={item.text} className="flex items-start gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
            {index + 1}
          </span>
          <div className="flex flex-col gap-0.5 pt-0.5 text-sm">
            {item.title && <span className="font-medium">{item.title}</span>}
            <span className="text-muted-foreground">{item.text}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it yourself.");
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1 rounded-lg border bg-muted/40 py-1 pr-1 pl-3">
        <code className="min-w-0 flex-1 text-xs break-all select-all">
          {value}
        </code>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Copy ${label}`}
          onClick={copy}
        >
          <IconCopy />
        </Button>
      </div>
    </div>
  );
}

function LiveBadge() {
  return (
    <Badge
      variant="outline"
      className="border-emerald-600/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
    >
      <span aria-hidden className="relative flex size-2">
        <span className="absolute inline-flex size-full rounded-full bg-emerald-500 opacity-75 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
      </span>
      Live
    </Badge>
  );
}

function WebhookGuides({
  guides,
}: {
  guides: IntegrationWebhookSetup["guides"];
}) {
  const list = (steps: string[]) => (
    <NumberedList items={steps.map((text) => ({ text }))} />
  );

  if (guides.length === 1) return list(guides[0].steps);

  return (
    <Tabs defaultValue={guides[0]?.title} className="gap-5">
      <TabsList className="h-auto! max-w-full flex-wrap justify-start">
        {guides.map((guide) => (
          <TabsTrigger
            key={guide.title}
            value={guide.title}
            className="flex-none px-3"
          >
            {guide.title}
          </TabsTrigger>
        ))}
      </TabsList>
      {guides.map((guide) => (
        <TabsContent key={guide.title} value={guide.title}>
          {list(guide.steps)}
        </TabsContent>
      ))}
    </Tabs>
  );
}

/** Whether rules made by hand, before we could tell them apart, are working. */
const isOlderSetup = ({ rules, last_event_at }: IntegrationWebhookSetup) =>
  !!last_event_at &&
  !!rules &&
  !rules.added &&
  !rules.created &&
  !rules.updated;

function isWaiting(setup: IntegrationWebhookSetup | null) {
  if (!setup) return true;
  return setup.rules
    ? setup.rules.needed.length > 0 &&
        !setup.rules.ready &&
        !isOlderSetup(setup)
    : !setup.last_event_at;
}

/** Whether a store has both rules, as the words about them are in the plural. */
const many = (events: IntegrationRuleEvent[]) => events.length > 1;

/** Whether saving the sync settings has rules to add or turn back on. */
export const rulesPending = (setup: IntegrationWebhookSetup | null) =>
  !!setup?.rules?.needed.length &&
  (setup.rules.added ? !setup.rules.active : isWaiting(setup));

/**
 * How a connection's webhooks are set up. Keeps checking until they are seen
 * working, so the page updates by itself.
 */
export function useWebhookSetup(
  connection: ConnectedStoreIntegration,
  storeCode: string,
) {
  const dispatch = useAppDispatch();
  const { id, status } = connection;
  const {
    FetchIntegrationWebhookData,
    FetchIntegrationWebhookIsError: error,
    connectionId,
  } = useAppSelector(
    (state) => state.GetIntegrationReducer.FetchIntegrationWebhookState,
  );
  // Until this connection is asked about, the state may be another one's.
  const setup = connectionId === id ? FetchIntegrationWebhookData : null;
  const polling = status !== "paused" && isWaiting(setup);

  useEffect(() => {
    const load = () =>
      dispatch(FetchIntegrationWebhook({ store_code: storeCode, id }));

    load();
    const timer = polling ? setInterval(load, WEBHOOK_POLL_MS) : undefined;
    return () => clearInterval(timer);
  }, [dispatch, id, storeCode, polling, status]);

  return { setup, error };
}

type WebhookState = ReturnType<typeof useWebhookSetup>;

/** The values to copy and the steps to follow in the helpdesk. */
function ManualSteps({
  name,
  setup,
}: {
  name: string;
  setup: IntegrationWebhookSetup;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <h4 className="text-sm font-medium">1. Copy these values</h4>
        {setup.fields.map((field) => (
          <CopyField key={field.label} {...field} />
        ))}
      </div>
      <div className="flex flex-col gap-4 border-t pt-5">
        <h4 className="text-sm font-medium">2. Add them in {name}</h4>
        <WebhookGuides guides={setup.guides} />
      </div>
    </div>
  );
}

/** The webhook the merchant has to add in their helpdesk by hand. */
export function WebhookCard({
  integration,
  paused,
  setup,
  error,
}: { integration: Integration; paused: boolean } & WebhookState) {
  // Once it works the steps are only needed again if the store asks to see them.
  const [showSteps, setShowSteps] = useState<boolean | null>(null);
  const stepsOpen = showSteps ?? !setup?.last_event_at;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            Webhook setup
            <InfoIcon
              text={
                paused
                  ? `This integration is off, so we ignore anything ${integration.name} sends. Turn it on to continue.`
                  : `Add this in ${integration.name} so it can tell us the moment something happens. This page updates by itself once it works.`
              }
            />
          </CardTitle>
          <div className="flex items-center gap-2">
            {setup &&
              (paused ? (
                <Badge variant="secondary">Turned off</Badge>
              ) : setup.last_event_at ? (
                <LiveBadge />
              ) : (
                <Badge variant="secondary">
                  <Spinner data-icon="inline-start" />
                  Waiting for the first event
                </Badge>
              ))}
            {setup?.last_event_at && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={stepsOpen}
                onClick={() => setShowSteps(!stepsOpen)}
              >
                {stepsOpen ? (
                  <IconChevronUp data-icon="inline-start" />
                ) : (
                  <IconChevronDown data-icon="inline-start" />
                )}
                {stepsOpen ? "Hide setup steps" : "Show setup steps"}
              </Button>
            )}
          </div>
        </div>
        {setup?.last_event_at && (
          <CardDescription>
            {`Last heard from ${integration.name} on ${new Date(setup.last_event_at).toLocaleString()}.`}
          </CardDescription>
        )}
      </CardHeader>
      {stepsOpen && (
        <CardContent>
          {setup ? (
            <ManualSteps name={integration.name} setup={setup} />
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : (
            <LoadingState label="Loading webhook details…" className="py-4" />
          )}
        </CardContent>
      )}
    </Card>
  );
}

/** Something the merchant does in the helpdesk; `waiting` shows it is their turn. */
function TestStep({
  number,
  title,
  text,
  done,
  waiting,
  action,
}: {
  number: number;
  title: string;
  text: React.ReactNode;
  done: boolean;
  waiting?: string;
  action?: React.ReactNode;
}) {
  return (
    <li
      aria-current={waiting ? "step" : undefined}
      className={cn(
        "flex items-start gap-3 rounded-lg border p-4 text-sm",
        waiting && "border-primary/40 bg-primary/5",
      )}
    >
      {done ? (
        <IconCircleCheckFilled
          role="img"
          aria-label="Done"
          className="size-6 shrink-0 text-emerald-600 dark:text-emerald-400"
        />
      ) : (
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium",
            waiting
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          {number}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 pt-0.5">
        <span
          className={cn(
            "font-medium",
            !done && !waiting && "text-muted-foreground",
          )}
        >
          {title}
        </span>
        {!done && <span className="text-muted-foreground">{text}</span>}
        {waiting && (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            {action}
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <Spinner aria-hidden className="size-3.5" />
              {waiting}
            </span>
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * Live updates from a helpdesk whose automation rules we can add ourselves:
 * saving the sync settings adds the rules the choices need, the store tests
 * each, and is then live. A section of the sync settings, which says what will
 * be added until the choices are saved.
 */
export function LiveUpdates({
  integration,
  connection,
  storeCode,
  groups,
  rules: chosen,
  setup,
  error,
}: {
  integration: Integration;
  connection: ConnectedStoreIntegration;
  storeCode: string;
  groups: string[];
  /** The rules the choices on screen need, which a save will add. */
  rules: IntegrationRuleEvent[];
} & WebhookState) {
  const dispatch = useAppDispatch();
  // A store whose own rules already work sees the choice only if it asks.
  const [choosing, setChoosing] = useState(false);
  const {
    AddIntegrationRulesIsLoading: saving,
    AddIntegrationRulesIsError: saveError,
  } = useAppSelector(
    (state) => state.GetIntegrationReducer.AddIntegrationRulesState,
  );

  const { name } = integration;
  const { id } = connection;
  const paused = connection.status === "paused";
  const rules = setup?.rules;
  // The rules the saved choices need, which are listed once they are there.
  const needed = rules?.needed ?? [];
  const added = !!rules?.added;
  const working = !!setup && !isWaiting(setup);
  const broken = added && !rules.active;
  // The choices are not saved yet, or don't need our rules.
  const preview = !!rules && !needed.length;
  const several = many(needed);
  // The choices on screen need other rules than the saved ones do.
  const changing =
    !preview &&
    (chosen.length !== needed.length ||
      chosen.some((event) => !needed.includes(event)));
  const sectionRef = useRef<HTMLElement>(null);
  const wasAdded = useRef<boolean>(undefined);

  useEffect(() => {
    dispatch(ResetAddIntegrationRules());
  }, [dispatch, id]);

  // Saving added the rules: bring the tests into view, as the merchant is
  // looking at the Save button, far above them.
  useEffect(() => {
    if (!setup) return;
    if (wasAdded.current === false && added && !working) {
      toast.success(
        `${several ? "Rules" : "Rule"} added to ${name}. Now test ${
          several ? "them" : "it"
        } below.`,
      );
      sectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
    wasAdded.current = added;
  }, [setup, added, working, name, several]);

  // Someone may have turned our rules off or deleted them in the helpdesk.
  useEffect(() => {
    if (!added || paused) return;
    dispatch(CheckIntegrationRules({ store_code: storeCode, id }));
  }, [dispatch, added, paused, storeCode, id]);

  const addRules = async () => {
    const result = await dispatch(
      AddIntegrationRules({ store_code: storeCode, id }),
    );
    if (AddIntegrationRules.fulfilled.match(result)) setChoosing(false);
  };

  const badge = paused ? (
    <Badge variant="secondary">Turned off</Badge>
  ) : broken ? (
    <Badge variant="destructive">Action needed</Badge>
  ) : working ? (
    <LiveBadge />
  ) : (
    <Badge variant="secondary">{added ? "Test needed" : "Not set up"}</Badge>
  );

  const failure = saveError && (
    <p role="alert" className="text-sm text-destructive">
      {saveError}
    </p>
  );

  const rulesPath = RULES_PATHS[integrationSlug(integration)];
  const ruleList = (events: IntegrationRuleEvent[]) =>
    rules && (
      <div className="flex flex-col gap-2">
        <ul className="divide-y overflow-hidden rounded-lg border">
          {events.map((event) => (
            <li key={event} className="flex flex-col gap-0.5 px-4 py-3">
              <span className="text-sm font-medium">{rules.names[event]}</span>
              <span className="text-xs text-muted-foreground">
                {RULE_PURPOSES[event]}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          {rulesPath
            ? `You can find ${many(events) ? "them" : "it"} in ${name} under ${rulesPath}. `
            : `You can find ${many(events) ? "them" : "it"} in ${name}'s automation rules. `}
          Your other rules won&apos;t change.
        </p>
      </div>
    );

  const theRules = (events: IntegrationRuleEvent[]) =>
    many(events) ? "these 2 automation rules" : "this automation rule";

  // What saving the settings will do, until the rules are there.
  const pendingBody = (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-muted-foreground">
        {`When you save, we'll add ${theRules(chosen)} to ${name}, so ${
          many(chosen)
            ? "tickets and replies reach us as they happen"
            : "new tickets reach us as they are created"
        }.`}
      </p>
      {ruleList(chosen)}
    </div>
  );

  // What saving the changed choices will leave on the helpdesk.
  const afterSave = (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-muted-foreground">
        {`After you save, ${name} will have ${theRules(chosen)}.${
          chosen.length < needed.length
            ? " The ticket updates rule is turned off."
            : ""
        }`}
      </p>
      {ruleList(chosen)}
    </div>
  );

  // Rules made by hand, which the store may ask us to take over.
  const takeOver = (
    <div className="flex flex-col items-start gap-4 text-sm">
      <p className="text-muted-foreground">
        {`We'll update ${theRules(needed)} in ${name}, not add ${
          many(needed) ? "them" : "it"
        } twice:`}
      </p>
      {ruleList(needed)}
      {failure}
      <Button type="button" disabled={saving} onClick={addRules}>
        {saving && <Spinner data-icon="inline-start" />}
        Update the rules
      </Button>
    </div>
  );

  const newTicketPath = NEW_TICKET_PATHS[integrationSlug(integration)];
  const account = connection.attributes.find(
    (attribute) => attribute.key === "account_name",
  )?.value;

  const test = rules && (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h4 className="text-sm font-medium">Your turn: test it in {name}</h4>
        <p className="text-sm text-muted-foreground">
          {many(needed)
            ? `The rules are added. Do these 2 steps in ${name}. We'll tick each one off here when it reaches us, usually within a minute.`
            : `The rule is added. Do this step in ${name}. We'll tick it off here when it reaches us, usually within a minute.`}
        </p>
      </div>
      {ruleList(needed)}
      <ol className="flex flex-col gap-3">
        <TestStep
          number={1}
          title="Create a test ticket"
          text={
            groups.length > 0 ? (
              <>
                Set its group to{" "}
                <span className="font-medium text-foreground">
                  {groups.join(" or ")}
                </span>
                .
              </>
            ) : (
              "Leave its group empty."
            )
          }
          done={rules.created}
          waiting={rules.created ? undefined : "Waiting for your ticket"}
          action={
            account &&
            newTicketPath && (
              <Button size="sm" asChild>
                <a
                  href={`https://${account}${newTicketPath}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Create ticket in {name}
                  <IconExternalLink data-icon="inline-end" />
                </a>
              </Button>
            )
          }
        />
        {needed.includes("updated") && (
          <TestStep
            number={2}
            title="Change that ticket's priority"
            text="Open the same ticket, pick another priority and save it."
            done={rules.updated}
            waiting={
              rules.created && !rules.updated
                ? "Waiting for your change"
                : undefined
            }
          />
        )}
      </ol>
      {rules.updated && !rules.created && (
        <p role="alert" className="rounded-lg border bg-muted/40 p-3 text-sm">
          Your change reached us, but the new ticket didn&apos;t. Another rule
          in {name} may be running first. In Admin &gt; Automations &gt; Ticket
          creation, choose &ldquo;Execute all matching rules&rdquo;, then create
          a new test ticket.
        </p>
      )}
    </div>
  );

  const content = () => {
    if (!setup) {
      return error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <LoadingState label="Loading live updates…" className="py-4" />
      );
    }
    if (preview) return pendingBody;
    if (changing && !paused) return afterSave;
    if (paused) {
      return working ? null : (
        <p className="text-sm text-muted-foreground">
          Turn the integration on to finish the setup.
        </p>
      );
    }
    if (broken) {
      return (
        <div className="flex flex-col gap-3 text-sm">
          <p className="text-muted-foreground">
            {`${many(needed) ? "Our rules in" : "Our rule in"} ${name} ${many(needed) ? "are" : "is"} off or missing, so updates may arrive late. Save to turn ${many(needed) ? "them" : "it"} back on:`}
          </p>
          {ruleList(needed)}
        </div>
      );
    }
    if (working && !choosing) {
      return added ? (
        <div className="flex flex-col gap-3 text-sm">
          <p className="text-muted-foreground">
            {`We added ${theRules(needed)} to ${name}:`}
          </p>
          {ruleList(needed)}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          You added the rules in {name} yourself.
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setChoosing(true)}
          >
            Let us manage them
          </Button>
        </div>
      );
    }
    if (added) return test;
    return choosing ? takeOver : pendingBody;
  };
  const body = content();

  return (
    <Section
      ref={sectionRef}
      title="Live updates"
      aside={setup && !preview && badge}
    >
      {working && !preview && setup.last_event_at && (
        <p className="text-xs text-muted-foreground">
          {`Last heard from ${name} on ${new Date(setup.last_event_at).toLocaleString()}.`}
        </p>
      )}
      {body}
    </Section>
  );
}
