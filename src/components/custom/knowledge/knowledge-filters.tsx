"use client";

import { useState } from "react";
import { IconFilter } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type {
  AIScope,
  KnowledgeCreator,
  KnowledgeSource,
  KnowledgeStatus,
} from "@/redux/api-slice/knowledge-rag-slice";
import type { ScopeKind } from "@/components/custom/knowledge/knowledge-scope";
import {
  AI_SCOPE_OPTIONS,
  KNOWLEDGE_STATUS_META,
} from "@/components/custom/knowledge/knowledge-meta";
import { ACTIVE_FILTER_STYLE } from "@/lib/config";
import { cn } from "@/lib/utils";

export type KnowledgeFilterSelection = {
  /** Chosen with the tabs above the list, not in the filter popover. */
  source: KnowledgeSource | "";
  status: KnowledgeStatus[];
  aiScope: AIScope[];
  appliesTo: ScopeKind[];
  /** Chosen in the dropdowns beside the Filter button, one for each ticked
   * "Specific …" option. None picked means every one of that kind. */
  productIds: string[];
  categoryIds: string[];
  collectionIds: string[];
  /** Ids of the users who added the knowledge. */
  createdBy: string[];
};

export const EMPTY_KNOWLEDGE_FILTERS: KnowledgeFilterSelection = {
  source: "",
  status: [],
  aiScope: [],
  appliesTo: [],
  productIds: [],
  categoryIds: [],
  collectionIds: [],
  createdBy: [],
};

/** How many options are ticked in the popover, across every section. */
export function countActiveKnowledgeFilters(filters: KnowledgeFilterSelection) {
  return (
    filters.status.length +
    filters.aiScope.length +
    filters.appliesTo.length +
    filters.createdBy.length
  );
}

type Option<T extends string> = { value: T; label: string };

const STATUS_OPTIONS: Option<KnowledgeStatus>[] = Object.entries(
  KNOWLEDGE_STATUS_META,
).map(([value, meta]) => ({
  value: value as KnowledgeStatus,
  label: meta.label,
}));

const AI_SCOPE_FILTER_OPTIONS: Option<AIScope>[] = AI_SCOPE_OPTIONS.map(
  ({ value, label }) => ({ value, label }),
);

const APPLIES_TO_OPTIONS: Option<ScopeKind>[] = [
  { value: "general", label: "Whole Store" },
  { value: "product", label: "Specific Products" },
  { value: "category", label: "Specific Categories" },
  { value: "collection", label: "Specific Collections" },
];

/** Whether two selections tick the same options, whatever the order. */
function sameSelection(
  a: KnowledgeFilterSelection,
  b: KnowledgeFilterSelection,
) {
  const same = (x: string[], y: string[]) =>
    x.length === y.length && x.every((value) => y.includes(value));
  return (
    same(a.status, b.status) &&
    same(a.aiScope, b.aiScope) &&
    same(a.appliesTo, b.appliesTo) &&
    same(a.createdBy, b.createdBy)
  );
}

/** `list` with `value` removed if it is there, added if it is not. */
function toggle<T extends string>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((entry) => entry !== value)
    : [...list, value];
}

function FilterSection<T extends string>({
  title,
  options,
  selected,
  onChange,
}: {
  title: string;
  options: Option<T>[];
  selected: T[];
  onChange: (selected: T[]) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map(({ value, label }) => {
          const isSelected = selected.includes(value);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(toggle(selected, value))}
              className={cn(
                "rounded-md border px-2.5 py-1 text-sm transition-colors hover:bg-muted",
                isSelected && cn(ACTIVE_FILTER_STYLE, "hover:bg-primary/15"),
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * The "Filter" button and the panel it opens: status, which AI uses the
 * knowledge, what it applies to, and who added it. Every option is a toggle,
 * and an item that matches any ticked option in a section is kept. Ticking
 * options changes nothing until Apply is pressed; Cancel, or closing the
 * panel any other way, drops the ticks.
 */
export function KnowledgeFilterPopover({
  filters,
  creators,
  onFiltersChange,
}: {
  filters: KnowledgeFilterSelection;
  /** The users who have added knowledge; the "Added by" section is hidden without any. */
  creators: KnowledgeCreator[];
  onFiltersChange: (filters: KnowledgeFilterSelection) => void;
}) {
  const activeCount = countActiveKnowledgeFilters(filters);
  const [open, setOpen] = useState(false);
  // What is ticked in the panel, which is not applied until Apply.
  const [draft, setDraft] = useState(filters);
  const draftCount = countActiveKnowledgeFilters(draft);
  const creatorOptions: Option<string>[] = creators.map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        // Each time it opens it starts from what is applied now.
        if (next) setDraft(filters);
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn("shrink-0", activeCount > 0 && ACTIVE_FILTER_STYLE)}
        >
          <IconFilter className="size-4" />
          Filter
          {activeCount > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={8}
        className="max-h-(--radix-popover-content-available-height) w-80 gap-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Filter</h3>
          <button
            type="button"
            disabled={activeCount === 0 && draftCount === 0}
            onClick={() => {
              // Clearing needs no Apply: nothing is left to choose.
              onFiltersChange({
                ...EMPTY_KNOWLEDGE_FILTERS,
                source: filters.source,
              });
              setOpen(false);
            }}
            className="text-sm font-medium text-primary hover:underline disabled:pointer-events-none disabled:opacity-50"
          >
            Clear All
          </button>
        </div>

        {/* Scrolls when the screen is too short for every option (a phone), so
            the buttons below stay in reach. */}
        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain">
          <FilterSection
            title="Status"
            options={STATUS_OPTIONS}
            selected={draft.status}
            onChange={(status) => setDraft({ ...draft, status })}
          />
          <FilterSection
            title="Used By"
            options={AI_SCOPE_FILTER_OPTIONS}
            selected={draft.aiScope}
            onChange={(aiScope) => setDraft({ ...draft, aiScope })}
          />
          <FilterSection
            title="Applies To"
            options={APPLIES_TO_OPTIONS}
            selected={draft.appliesTo}
            onChange={(appliesTo) => setDraft({ ...draft, appliesTo })}
          />
          {creatorOptions.length > 0 && (
            <FilterSection
              title="Added By"
              options={creatorOptions}
              selected={draft.createdBy}
              onChange={(createdBy) => setDraft({ ...draft, createdBy })}
            />
          )}
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={sameSelection(draft, filters)}
            onClick={() => {
              // The tabs above the list own `source`; keep whatever it is now.
              onFiltersChange({ ...draft, source: filters.source });
              setOpen(false);
            }}
          >
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
