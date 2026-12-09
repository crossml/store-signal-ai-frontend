"use client";

import { useSession } from "next-auth/react";

import { CheckboxMultiSelect } from "@/components/custom/checkbox-multi-select";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useAppSelector } from "@/redux/hooks";

export type StoreAccess = { all_stores: boolean; stores: string[] };

/**
 * Which stores a staff member can open: an "All stores" switch (it also
 * covers stores added later) and, when it is off, a store picker. Only
 * someone with every store sees the switch; everyone else can give only the
 * stores in their own list, which the store API already limits to theirs.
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
      {canGiveAll && (
        <Field orientation="horizontal" className="items-center gap-3">
          <Switch
            id="all-stores-switch"
            checked={value.all_stores}
            disabled={disabled}
            onCheckedChange={(checked) =>
              onChange({ all_stores: checked, stores: value.stores })
            }
          />
          <FieldLabel htmlFor="all-stores-switch" className="font-normal">
            All stores, including new ones
          </FieldLabel>
        </Field>
      )}
      {!value.all_stores && (
        <CheckboxMultiSelect
          options={options}
          value={value.stores}
          onChange={(stores) => onChange({ all_stores: false, stores })}
          placeholder="Choose stores"
          emptyMessage="No stores found."
          searchable={options.length > 6}
          disabled={disabled}
          ariaLabel="Stores this person can open"
          className="w-full"
        />
      )}
      <FieldDescription>
        They see only these stores and their chats, tickets and reports.
      </FieldDescription>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </Field>
  );
}
