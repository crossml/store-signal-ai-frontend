"use client";

import { useState } from "react";

import { IconAlertTriangle, IconCoins, IconLock } from "@tabler/icons-react";

import { formatMoney } from "@/components/custom/billing/billing-format";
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

// Mirrors the backend (billing/constants.py): the owner enters any amount of at
// least MIN_TOPUP_AMOUNT and gets CREDITS_PER_UNIT credits per currency unit.
const MIN_TOPUP_AMOUNT = 10;
const CREDITS_PER_UNIT = 1;

/** Buy AI credits: the owner types an amount and sees the credits it buys. */
export default function BuyCreditsDialog({
  open,
  onOpenChange,
  currency,
  isBuying,
  canBuy,
  onShopify,
  onBuy,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Currency the top-up is charged in (from the active plan/packs). */
  currency: string;
  /** Whether a top-up payment is in flight. */
  isBuying: boolean;
  /** Only a store on a paid plan can buy credits (existing rule). */
  canBuy: boolean;
  /** The company is billed through Shopify, not Razorpay. */
  onShopify: boolean;
  onBuy: (amount: number) => void;
}) {
  const [value, setValue] = useState("");

  const amount = Number(value);
  const hasAmount = value.trim() !== "" && Number.isFinite(amount);
  const belowMin = hasAmount && amount < MIN_TOPUP_AMOUNT;
  const valid = hasAmount && amount >= MIN_TOPUP_AMOUNT;
  const credits = valid ? Math.floor(amount * CREDITS_PER_UNIT) : 0;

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
          <DialogTitle>Buy AI credits</DialogTitle>
          <DialogDescription>
            Enter an amount — credits are added to your balance as soon as the
            payment goes through, and they carry forward.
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
            Credits can be bought on a paid plan. Choose a plan first.
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="topup-amount" className="text-sm font-medium">
            Amount ({currency})
          </label>
          <div className="relative">
            <IconCoins className="absolute left-3 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="topup-amount"
              type="number"
              inputMode="decimal"
              min={MIN_TOPUP_AMOUNT}
              step="1"
              placeholder={`Minimum ${MIN_TOPUP_AMOUNT}`}
              value={value}
              disabled={!canBuy || isBuying}
              onChange={(event) => setValue(event.target.value)}
              className="pl-9 tabular-nums"
            />
          </div>

          {belowMin ? (
            <Typography
              variant="caption"
              as="span"
              className="text-destructive"
            >
              The minimum top-up is {formatMoney(MIN_TOPUP_AMOUNT, currency)}.
            </Typography>
          ) : (
            <Typography variant="caption" as="span">
              {valid ? (
                <>
                  You&apos;ll get{" "}
                  <span className="font-medium tabular-nums text-foreground">
                    {credits.toLocaleString()} credits
                  </span>{" "}
                  ({formatMoney((1 / CREDITS_PER_UNIT).toFixed(2), currency)}{" "}
                  per credit).
                </>
              ) : (
                <>
                  One credit costs {formatMoney(1 / CREDITS_PER_UNIT, currency)}
                  .
                </>
              )}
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
              ? "Enter an amount"
              : onShopify
                ? `Continue to Shopify (${formatMoney(amount.toFixed(2), currency)})`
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
