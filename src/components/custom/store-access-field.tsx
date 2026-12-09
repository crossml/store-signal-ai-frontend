"use client";

import { useSession } from "next-auth/react";

import { CheckboxMultiSelect } from "@/components/custom/checkbox-multi-select";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { useAppSelector } from "@/redux/hooks";

export type StoreAccess = { all_stores: boolean; stores: string[] };

/**
 * Which stores a staff member can open: a store picker with an "All Stores"
 * row on top (it also covers stores added later). Only someone with every
 * store sees that row; everyone else can give only the stores in their own
 * list, which the store API already limits to theirs.
 */
export function StoreAccessField({
  value,
  onChange,
  disabled = false,
  error,
}: {
  value: StoreAccess;
  onChange: (next: StoreAccess) => void;
  disabled?: boolean;
  error?: string;
}) {
  const { data: session } = useSession();
  const canGiveAll = Boolean(session?.user?.all_stores);
  const storeList = useAppSelector(
    (state) => state.GetStoresReducer.GetStoresState.GetStoresListData,
  );
  const options = storeList.map((store) => ({
    value: store.code,
    label: store.name,
  }));

  return (
    <Field>
      <FieldLabel>Store Access</FieldLabel>
      <CheckboxMultiSelect
        options={options}
        value={value.stores}
        // Unticking one store under "All Stores" keeps the rest, by name.
        onChange={(stores) => onChange({ all_stores: false, stores })}
        allOption={
          canGiveAll
            ? {
                label: "All Stores",
                hint: "Includes stores added later",
                checked: value.all_stores,
                onCheckedChange: (checked) =>
                  onChange({ all_stores: checked, stores: [] }),
              }
            : undefined
        }
        showCount={false}
        placeholder="Choose Stores"
        emptyMessage="No stores found."
        searchable={options.length > 6}
        disabled={disabled}
        ariaLabel="Stores this person can open"
        className="w-full"
      />
      <FieldDescription>
        They see only these stores and their chats, tickets and reports.
      </FieldDescription>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </Field>
  );
}
