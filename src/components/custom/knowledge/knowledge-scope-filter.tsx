"use client";

import { useEffect, useState } from "react";
import { IconChevronDown } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useDebounce } from "@/hooks/use-debounce";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchCategoryOptions,
  FetchCollectionOptions,
  FetchProductOptions,
  FetchScopeOptionsByIds,
  type ProductOption,
} from "@/redux/api-slice/knowledge-rag-slice";
import type { ScopeKind } from "@/components/custom/knowledge/knowledge-scope";
import { ACTIVE_FILTER_STYLE } from "@/lib/config";
import { cn } from "@/lib/utils";

export type PickableScopeKind = Exclude<ScopeKind, "general">;

const KIND_META: Record<
  PickableScopeKind,
  { one: string; many: string; search: typeof FetchProductOptions }
> = {
  product: { one: "Product", many: "Products", search: FetchProductOptions },
  category: {
    one: "Category",
    many: "Categories",
    search: FetchCategoryOptions,
  },
  collection: {
    one: "Collection",
    many: "Collections",
    search: FetchCollectionOptions,
  },
};

/**
 * The dropdown that narrows the knowledge list to chosen products, categories
 * or collections. Ticking changes nothing until Apply is pressed; closing the
 * dropdown any other way drops the new ticks. With nothing applied, knowledge
 * for any of that kind is listed. The options are searched on the server.
 */
export function KnowledgeScopeFilter({
  kind,
  storeCode,
  selected,
  onChange,
}: {
  kind: PickableScopeKind;
  storeCode: string;
  /** Ids of the entries the list is filtered by. */
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  const dispatch = useAppDispatch();
  const { one, many, search: searchOptions } = KIND_META[kind];
  const options = useAppSelector((state) => {
    const knowledge = state.GetKnowledgeRagReducer;
    if (kind === "product")
      return knowledge.FetchProductOptionsState.FetchProductOptionsListData;
    if (kind === "category")
      return knowledge.FetchCategoryOptionsState.FetchCategoryOptionsListData;
    return knowledge.FetchCollectionOptionsState.FetchCollectionOptionsListData;
  });
  const isLoading = useAppSelector((state) => {
    const knowledge = state.GetKnowledgeRagReducer;
    if (kind === "product")
      return knowledge.FetchProductOptionsState.FetchProductOptionsIsLoading;
    if (kind === "category")
      return knowledge.FetchCategoryOptionsState.FetchCategoryOptionsIsLoading;
    return knowledge.FetchCollectionOptionsState
      .FetchCollectionOptionsIsLoading;
  });

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  // What is ticked in the dropdown, which is not applied until Apply.
  const [draft, setDraft] = useState(selected);
  const debouncedSearch = useDebounce(search, 300);
  // Names of the chosen entries, which a search may not return: those read by
  // id, and those remembered from the options when they were picked.
  const fetchedNames = useAppSelector(
    (state) =>
      state.GetKnowledgeRagReducer.FetchScopeOptionsByIdsState
        .FetchScopeOptionsByIdsNames[kind],
  );
  const [pickedNames, setNames] = useState<Record<string, string>>({});
  const names: Record<string, string> = { ...fetchedNames, ...pickedNames };
  const remember = (entries: ProductOption[]) =>
    setNames((previous) => ({
      ...previous,
      ...Object.fromEntries(entries.map(({ id, name }) => [id, name])),
    }));

  useEffect(() => {
    if (open && storeCode)
      dispatch(searchOptions({ storeCode, search: debouncedSearch }));
  }, [dispatch, searchOptions, open, storeCode, debouncedSearch]);

  // After a reload or from a shared link only the ids are known.
  const unnamed = selected.filter((id) => !names[id]).join(",");
  useEffect(() => {
    if (!storeCode || !unnamed) return;
    // If this fails, the button shows a count instead of the name.
    dispatch(
      FetchScopeOptionsByIds({ storeCode, kind, ids: unnamed.split(",") }),
    );
  }, [dispatch, storeCode, kind, unnamed]);

  // Applied entries stay on top, so they can be unticked without searching, as
  // do new ticks that only a search turned up. Other ticks stay where they are.
  const pinnedIds = [
    ...selected,
    ...draft.filter(
      (id) =>
        !selected.includes(id) && !options.some((entry) => entry.id === id),
    ),
  ];
  const pinned = pinnedIds.flatMap((id) =>
    names[id] ? [{ id, name: names[id] }] : [],
  );
  const listed = debouncedSearch.trim()
    ? options
    : [...pinned, ...options.filter(({ id }) => !pinnedIds.includes(id))];

  const label =
    selected.length === 0
      ? `All ${many}`
      : selected.length === 1
        ? (names[selected[0]] ?? `1 ${one}`)
        : `${selected.length} ${many}`;

  const toggle = (entry: ProductOption) => {
    remember([entry]);
    setDraft((previous) =>
      previous.includes(entry.id)
        ? previous.filter((id) => id !== entry.id)
        : [...previous, entry.id],
    );
  };

  const isChanged =
    draft.length !== selected.length ||
    draft.some((id) => !selected.includes(id));

  const changeOpen = (next: boolean) => {
    // Each time it opens it starts from what is applied now.
    if (next) setDraft(selected);
    else setSearch("");
    setOpen(next);
  };

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={`Filter by ${many.toLowerCase()}: ${label}`}
          className={cn(
            "max-w-56 min-w-0",
            selected.length > 0 && ACTIVE_FILTER_STYLE,
          )}
        >
          <span className="truncate">{label}</span>
          <IconChevronDown className="size-4 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={8}
        className="max-h-(--radix-popover-content-available-height) w-72 gap-0 p-0"
      >
        <Command shouldFilter={false} className="h-auto min-h-0">
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={`Search ${many.toLowerCase()}…`}
          />
          <CommandList className="min-h-0">
            <CommandEmpty>
              {isLoading ? "Loading…" : `No ${many.toLowerCase()} found.`}
            </CommandEmpty>
            <CommandGroup>
              {listed.map((entry) => (
                <CommandItem
                  key={entry.id}
                  value={entry.id}
                  data-checked={draft.includes(entry.id)}
                  onSelect={() => toggle(entry)}
                >
                  <span className="min-w-0 truncate" title={entry.name}>
                    {entry.name}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        <div className="flex items-center justify-between gap-2 border-t p-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-primary hover:text-primary"
            disabled={selected.length === 0 && draft.length === 0}
            onClick={() => {
              // Clearing needs no Apply: nothing is left to choose.
              if (selected.length > 0) onChange([]);
              changeOpen(false);
            }}
          >
            Clear Selection
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!isChanged}
            onClick={() => {
              onChange(draft);
              changeOpen(false);
            }}
          >
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
