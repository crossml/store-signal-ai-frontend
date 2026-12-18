"use client";

import { useState } from "react";

import { IconAlertTriangle, IconLock } from "@tabler/icons-react";

import {
  currencySymbol,
  formatMoney,
} from "@/components/custom/billing/billing-format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Typography } from "@/components/ui/typography";
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import { cn } from "@/lib/utils";

// What the field accepts while typing: digits, then at most two decimals.
const AMOUNT_PATTERN = /^\d*(\.\d{0,2})?$/;

/** Add balance: the owner types an amount within the backend's range. */
export default function BuyCreditsDialog({
  open,
  onOpenChange,
  currency,
  limits,
  isBuying,
  canBuy,
  onTrial = false,
  onShopify,
  onBuy,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Currency the top-up is charged in (from the active plan/packs). */
  currency: string;
  /** The amount range the backend accepts; nothing can be bought without it. */
  limits?: { min: number; max: number };
  /** Whether a top-up payment is in flight. */
  isBuying: boolean;
  /** Only a store on a paid plan can buy credits (existing rule). */
  canBuy: boolean;
  /** In the free trial: the plan is chosen but not started yet. */
  onTrial?: boolean;
  /** The company is billed through Shopify, not Razorpay. */
  onShopify: boolean;
  onBuy: (amount: number) => void;
}) {
  const [value, setValue] = useState("");

  const amount = Number(value);
  const hasAmount = value !== "" && value !== "." && Number.isFinite(amount);
  const inRange = Boolean(
    limits && amount >= limits.min && amount <= limits.max,
  );
  const valid = hasAmount && inRange;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isBuying) return;
        if (!next) setValue(""); // start fresh next time it opens
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Balance</DialogTitle>
          <DialogDescription>
            It is added to your balance as soon as the payment goes through.
            Unused balance carries forward.
          </DialogDescription>
        </DialogHeader>

        {!canBuy && (
          <div
            className={cn(
              "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
              BADGE_TONE_STYLES.warning,
            )}
          >
            <IconAlertTriangle className="mt-0.5 size-4 shrink-0" />
            {onTrial
              ? "You can add balance once your plan starts. Activate it to add balance now."
              : "You can add balance on a paid plan. Choose a plan first."}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="topup-amount" className="text-sm font-medium">
            Amount To Add
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              {currencySymbol(currency)}
            </span>
            <Input
              id="topup-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={limits ? String(limits.min) : ""}
              // No longer than the maximum plus ".99", so it can't overflow.
              maxLength={limits ? String(limits.max).length + 3 : undefined}
              value={value}
              disabled={!canBuy || isBuying || !limits}
              aria-invalid={hasAmount && !inRange}
              onChange={(event) => {
                const next = event.target.value.trim();
                if (AMOUNT_PATTERN.test(next)) setValue(next);
              }}
              className="pl-8 tabular-nums"
            />
          </div>

          {limits && (
            <Typography
              variant="caption"
              as="span"
              className={cn(hasAmount && !inRange && "text-destructive")}
            >
              Enter an amount between {formatMoney(limits.min, currency)} and{" "}
              {formatMoney(limits.max, currency)}.
            </Typography>
          )}
        </div>

        <DialogFooter>
          <Button
            className="w-full"
            disabled={!canBuy || !valid || isBuying}
            onClick={() => {
              onBuy(amount);
              setValue("");
            }}
          >
            {isBuying && <Spinner className="size-4" />}
            {!valid
              ? "Enter An Amount"
              : onShopify
                ? `Continue To Shopify (${formatMoney(amount.toFixed(2), currency)})`
                : `Pay ${formatMoney(amount.toFixed(2), currency)}`}
          </Button>
        </DialogFooter>

        <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <IconLock className="size-3.5" />{" "}
          {onShopify ? "Billed securely by Shopify" : "Secured by Razorpay"}
        </p>
      </DialogContent>
    </Dialog>
  );
}
