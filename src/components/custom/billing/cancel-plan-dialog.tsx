"use client";

import { useState } from "react";
import { IconAlertTriangle, IconHeartHandshake } from "@tabler/icons-react";

import { formatDate } from "@/components/custom/billing/billing-format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { Typography } from "@/components/ui/typography";
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import { cn } from "@/lib/utils";
import type {
  BillingOverview,
  CancelReason,
} from "@/redux/api-slice/billing-slice";

type Step = "stops" | "reason" | "confirm" | "done";

/**
 * Cancel the plan in four steps (user, 2026-12-10): what stops working,
 * why (required), a last confirmation, then "sorry to see you go". What
 * stops, the reasons and the end day all come from the backend.
 */
export default function CancelPlanDialog({
  open,
  planName,
  cancel,
  scheduledName,
  onTrial = false,
  onClose,
  onCancel,
}: {
  open: boolean;
  planName: string;
  cancel: BillingOverview["cancel"];
  /** A plan booked to start later, dropped by cancelling. */
  scheduledName?: string;
  /** In the free trial: nothing was paid, so nothing is charged or refunded. */
  onTrial?: boolean;
  onClose: () => void;
  /** Cancel at the backend; resolves to the day the plan ends, rejects with a message. */
  onCancel: (reason: CancelReason, note: string) => Promise<string>;
}) {
  const [step, setStep] = useState<Step>("stops");
  const [reason, setReason] = useState<CancelReason | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [endsOn, setEndsOn] = useState("");

  // Start over each time the dialog closes.
  const close = () => {
    if (busy) return;
    onClose();
    setStep("stops");
    setReason("");
    setNote("");
    setError("");
  };

  if (!cancel) return null;
  const needsNote = reason === "other";
  const reasonReady = Boolean(reason) && (!needsNote || note.trim() !== "");
  const ends = formatDate(cancel.ends_on);

  const submit = async () => {
    if (!reason) return;
    setBusy(true);
    setError("");
    try {
      setEndsOn(await onCancel(reason, note.trim()));
      setStep("done");
    } catch (message) {
      setError(typeof message === "string" ? message : "Nothing was changed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="sm:max-w-lg">
        {step === "stops" && (
          <>
            <DialogHeader>
              <DialogTitle>Cancel Your {planName} Plan?</DialogTitle>
              <DialogDescription>
                {onTrial
                  ? `Your free trial keeps working until this store pauses on ${ends}. You won't be charged.`
                  : `${planName} keeps working until this store pauses on ${ends}. You won't be charged again. Days already paid for are not refunded.`}
              </DialogDescription>
            </DialogHeader>
            <div
              className={cn(
                "flex flex-col gap-2 rounded-lg border px-3 py-2.5 text-sm",
                BADGE_TONE_STYLES.danger,
              )}
            >
              <div className="flex items-center gap-2 font-medium">
                <IconAlertTriangle className="size-4 shrink-0" />
                What Stops Working
              </div>
              <ul className="ml-6 list-disc space-y-1">
                {cancel.stops.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            {cancel.features.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <Typography variant="small" as="p">
                  {planName} Features You Lose
                </Typography>
                <div className="flex flex-wrap gap-1.5">
                  {cancel.features.map((feature) => (
                    <span
                      key={feature}
                      className="rounded-md bg-muted px-2 py-0.5 text-xs"
                    >
                      {feature}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {scheduledName && (
              <Typography variant="muted" as="p">
                Your planned switch to {scheduledName} is cancelled too.
              </Typography>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={close}>
                Keep My Plan
              </Button>
              <Button variant="destructive" onClick={() => setStep("reason")}>
                Continue
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "reason" && (
          <>
            <DialogHeader>
              <DialogTitle>Why Are You Cancelling?</DialogTitle>
              <DialogDescription>
                Pick the main reason. It helps us get better.
              </DialogDescription>
            </DialogHeader>
            <RadioGroup
              value={reason}
              onValueChange={(value) => setReason(value as CancelReason)}
            >
              {cancel.reasons.map((option) => (
                <div key={option.value} className="flex items-center gap-3">
                  <RadioGroupItem
                    id={`cancel-reason-${option.value}`}
                    value={option.value}
                  />
                  <Label
                    htmlFor={`cancel-reason-${option.value}`}
                    className="cursor-pointer font-normal"
                  >
                    {option.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
            {needsNote && (
              <Textarea
                autoFocus
                maxLength={1000}
                placeholder="Tell us why you are cancelling"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep("stops")}>
                Back
              </Button>
              <Button
                variant="destructive"
                disabled={!reasonReady}
                onClick={() => setStep("confirm")}
              >
                Continue
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "confirm" && (
          <>
            <DialogHeader>
              <DialogTitle>Are You Sure?</DialogTitle>
              <DialogDescription>
                {`This is the last step. ${planName} stops and this store pauses on ${ends}.`}
              </DialogDescription>
            </DialogHeader>
            {error && (
              <Typography variant="small" as="p" className="text-destructive">
                {error}
              </Typography>
            )}
            <DialogFooter>
              <Button variant="outline" disabled={busy} onClick={close}>
                Keep My Plan
              </Button>
              <Button variant="destructive" disabled={busy} onClick={submit}>
                {busy && <Spinner className="size-4" />}
                Yes, Cancel Plan
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "done" && (
          <>
            <DialogHeader>
              <div className="mb-1 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <IconHeartHandshake className="size-5" />
              </div>
              <DialogTitle>We&apos;re Sorry To See You Go</DialogTitle>
              <DialogDescription>
                {`Your plan is cancelled. ${planName} keeps working until this store pauses on ${formatDate(endsOn || cancel.ends_on)}. You can choose a plan again any time from this page.`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={close}>Close</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
