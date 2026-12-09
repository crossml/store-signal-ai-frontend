"use client";

import { useMemo, useState } from "react";

import { IconChevronDown } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchInput } from "@/components/custom/search-input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** One choice in a `CheckboxMultiSelect`. */
export type CheckboxOption = {
  value: string;
  label: string;
  /** A smaller second line under the label, e.g. an email. */
  hint?: string;
  /** Shown right after the label, e.g. a role pill. */
  badge?: React.ReactNode;
};

/** A "pick everything" row on top of the list, e.g. "All Stores". */
export type AllOption = {
  label: string;
  hint?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

/** Chosen labels shown on the button; the rest become "+N". */
const SHOWN_LABELS = 2;

/**
 * A button that opens a list of checkboxes. The button shows the first two
 * chosen labels and "+N" for the rest; the list has "N Chosen" and Clear on
 * top. Used for knowledge categories, the live chat assignee filter and the
 * order status filters.
 */
export function CheckboxMultiSelect({
  options,
  value,
  onChange,
  placeholder,
  emptyMessage,
  searchPlaceholder = "Search",
  searchable = true,
  isLoading = false,
  disabled = false,
  size,
  ariaLabel,
  className,
  allOption,
  showCount = true,
}: {
  options: readonly CheckboxOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  emptyMessage: string;
  /** Filters the list by label and hint. */
  searchPlaceholder?: string;
  /** Off for a short, fixed list where a search box is only in the way. */
  searchable?: boolean;
  isLoading?: boolean;
  disabled?: boolean;
  /** "sm" matches the other controls in a filter row. */
  size?: "default" | "sm";
  ariaLabel?: string;
  /** Merged onto the trigger, e.g. to size it or mark it active. */
  className?: string;
  /** While it is checked, every option shows as chosen. */
  allOption?: AllOption;
  /** Off to hide the "N Chosen" text above the list. */
  showCount?: boolean;
}) {
  // With the "all" row checked, every option counts as chosen.
  const chosen = useMemo(
    () => (allOption?.checked ? options.map((option) => option.value) : value),
    [allOption?.checked, options, value],
  );
  // In the order they were chosen.
  const selected = useMemo(
    () =>
      chosen
        .map((chosen) => options.find((option) => option.value === chosen))
        .filter((option): option is CheckboxOption => Boolean(option)),
    [options, chosen],
  );

  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? options.filter((option) =>
        `${option.label} ${option.hint ?? ""}`.toLowerCase().includes(needle),
      )
    : options;

  const toggle = (option: CheckboxOption, checked: boolean) =>
    onChange(
      checked
        ? [...chosen, option.value]
        : chosen.filter((code) => code !== option.value),
    );

  return (
    <Popover onOpenChange={(open) => !open && setQuery("")}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={size}
          disabled={disabled}
          aria-label={ariaLabel}
          title={selected.map((option) => option.label).join(", ") || undefined}
          className={cn(
            "w-full min-w-0 justify-between gap-2 font-normal",
            className,
          )}
        >
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-left",
              selected.length === 0 && "text-muted-foreground",
            )}
          >
            {allOption?.checked
              ? allOption.label
              : selected.length > 0
                ? selected
                    .slice(0, SHOWN_LABELS)
                    .map((option) => option.label)
                    .join(", ")
                : placeholder}
          </span>
          {!allOption?.checked && selected.length > SHOWN_LABELS && (
            <span className="shrink-0 rounded-full bg-primary/10 px-1.5 text-xs font-medium text-primary">
              +{selected.length - SHOWN_LABELS}
            </span>
          )}
          <IconChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-56 gap-2 p-2"
      >
        {searchable && (
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder={searchPlaceholder}
            label={searchPlaceholder}
          />
        )}
        <div className="flex items-center justify-between px-1.5 text-xs">
          <span className="text-muted-foreground">
            {showCount &&
              (selected.length === 0
                ? "None chosen"
                : `${selected.length} Chosen`)}
          </span>
          <button
            type="button"
            disabled={selected.length === 0}
            onClick={() => onChange([])}
            className="font-medium text-primary hover:underline disabled:pointer-events-none disabled:opacity-50"
          >
            Clear
          </button>
        </div>
        <ul className="flex max-h-60 flex-col overflow-y-auto">
          {allOption && !needle && (
            <li className="border-b pb-1">
              <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-sm hover:bg-muted">
                <Checkbox
                  checked={allOption.checked}
                  onCheckedChange={(checked) =>
                    allOption.onCheckedChange(checked === true)
                  }
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">
                    {allOption.label}
                  </span>
                  {allOption.hint && (
                    <span className="truncate text-xs text-muted-foreground">
                      {allOption.hint}
                    </span>
                  )}
                </span>
              </label>
            </li>
          )}
          {shown.length === 0 && (
            <li className="px-1.5 py-2 text-sm text-muted-foreground">
              {isLoading
                ? "Loading…"
                : needle
                  ? "No results found."
                  : emptyMessage}
            </li>
          )}
          {shown.map((option) => (
            <li key={option.value}>
              <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-sm hover:bg-muted">
                <Checkbox
                  checked={chosen.includes(option.value)}
                  onCheckedChange={(checked) =>
                    toggle(option, checked === true)
                  }
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate">{option.label}</span>
                    {option.badge}
                  </span>
                  {option.hint && (
                    <span className="truncate text-xs text-muted-foreground">
                      {option.hint}
                    </span>
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
