"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { IconPlus, IconSearch, IconX } from "@tabler/icons-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchStaff,
  ResetStaffPassword,
  UpdateStaff,
  type StaffMember,
} from "@/redux/api-slice/tenancy-slice";
import StaffForm from "@/components/custom/staff-form";
import {
  StoreAccessField,
  type StoreAccess,
} from "@/components/custom/store-access-field";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/staff-roles";
import { useManagedRoles } from "@/hooks/use-managed-roles";
import { staffRolesAllowed, useStorePaused } from "@/hooks/use-plan-feature";
import type { StaffRole } from "@/lib/tenant-types";
import { StaffDataTable } from "@/components/custom/staff-data-table";
import {
  StaffMemberCell,
  StaffRoleBadge,
  StaffRowMenu,
  StaffStatusBadge,
  StaffStoresBadge,
  getStaffColumns,
  type StaffRowActions,
} from "@/components/custom/staff-columns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LoadingState } from "@/components/custom/loading-state";
import { ACTIVE_FILTER_STYLE, ALL_FILTER_VALUE } from "@/lib/config";
import { cn } from "@/lib/utils";

export default function StaffManagement({
  className,
  contentClassName,
}: {
  className?: string;
  contentClassName?: string;
}) {
  const dispatch = useAppDispatch();
  const paused = useStorePaused();
  const { staff, staffLoading } = useAppSelector(
    (state) => state.GetTenancyReducer,
  );
  const storeList = useAppSelector(
    (state) => state.GetStoresReducer.GetStoresState.GetStoresListData,
  );

  const [formOpen, setFormOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<StaffMember | null>(null);
  const [toggleTarget, setToggleTarget] = useState<StaffMember | null>(null);
  const [roleTarget, setRoleTarget] = useState<StaffMember | null>(null);
  // The role picked in the change-role dialog, before it is saved.
  const [roleDraft, setRoleDraft] = useState<StaffRole | "">("");
  const [storesTarget, setStoresTarget] = useState<StaffMember | null>(null);
  // The store access picked in the store-access dialog, before it is saved.
  const [storesDraft, setStoresDraft] = useState<StoreAccess>({
    all_stores: false,
    stores: [],
  });
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const hasActiveFilters =
    search !== "" || roleFilter !== "all" || statusFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setRoleFilter("all");
    setStatusFilter("all");
  };

  // The owner is not listed: nobody here can change them.
  const members = useMemo(
    () => (staff ?? []).filter((member) => !member.is_staff),
    [staff],
  );
  // Staff lists are small (one company), so filtering client-side is fine.
  const filteredStaff = useMemo(() => {
    const query = search.trim().toLowerCase();
    return members.filter((member) => {
      if (roleFilter !== "all" && member.role !== roleFilter) return false;
      if (
        statusFilter !== "all" &&
        member.is_active !== (statusFilter === "active")
      )
        return false;
      if (!query) return true;
      return [member.first_name, member.last_name, member.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [members, search, roleFilter, statusFilter]);

  useEffect(() => {
    dispatch(FetchStaff());
  }, [dispatch]);

  // A manager may change only agents and content managers (Django decides).
  const managedRoles = useManagedRoles();
  // Someone limited to some stores can't touch an all-stores member's access.
  const { data: session } = useSession();
  const callerHasAllStores = Boolean(session?.user?.all_stores);
  const rowActions = useMemo<StaffRowActions>(
    () => ({
      canManage: (member) => managedRoles.includes(member.role),
      onChangeRole: (member) => {
        setRoleTarget(member);
        setRoleDraft(member.role);
      },
      onChangeStores: (member) => {
        setStoresTarget(member);
        setStoresDraft({
          all_stores: member.all_stores,
          stores: member.stores,
        });
      },
      canChangeStores: (member) => callerHasAllStores || !member.all_stores,
      onResetPassword: setResetTarget,
      onToggleActive: setToggleTarget,
    }),
    [managedRoles, callerHasAllStores],
  );
  const columns = useMemo(() => getStaffColumns(rowActions), [rowActions]);

  if (staffLoading && !staff) {
    return <LoadingState />;
  }

  return (
    <div className={cn("flex w-full flex-col gap-4", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-80">
          <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
            className="pl-8"
            aria-label="Search staff"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger
            aria-label="Filter by status"
            className={cn(
              "w-fit",
              statusFilter !== ALL_FILTER_VALUE && ACTIVE_FILTER_STYLE,
            )}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>

        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger
            aria-label="Filter by role"
            className={cn(
              "w-fit",
              roleFilter !== ALL_FILTER_VALUE && ACTIVE_FILTER_STYLE,
            )}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {ASSIGNABLE_ROLES.map((role) => (
              <SelectItem key={role.value} value={role.value}>
                {ROLE_LABELS[role.value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={clearFilters}
          >
            <IconX />
            Clear
          </Button>
        )}

        {/* A paused store (no plan) has no staff seats to give. */}
        <span
          className="ml-auto"
          title={paused ? "Choose a plan to add staff." : undefined}
        >
          <Button disabled={paused} onClick={() => setFormOpen(true)}>
            <IconPlus />
            Add Staff
          </Button>
        </span>
      </div>

      <div className={contentClassName}>
        <StaffDataTable
          columns={columns}
          data={filteredStaff}
          isLoading={staffLoading}
          isFiltered={hasActiveFilters}
          totalMembers={members.length}
          renderCard={(member) => (
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1 space-y-1.5">
                <StaffMemberCell staff={member} />
                <div className="flex flex-wrap gap-1.5 pl-11">
                  <StaffRoleBadge role={member.role} />
                  <StaffStatusBadge active={member.is_active} />
                  <StaffStoresBadge staff={member} />
                </div>
              </div>
              <StaffRowMenu staff={member} actions={rowActions} />
            </div>
          )}
        />
      </div>

      <StaffForm
        open={formOpen}
        onOpenChange={setFormOpen}
        onSaved={() => dispatch(FetchStaff())}
      />

      {/* Change role */}
      <AlertDialog
        open={Boolean(roleTarget)}
        onOpenChange={(o) => !o && setRoleTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change Role</AlertDialogTitle>
            <AlertDialogDescription>
              Choose what {roleTarget?.email} can do. The role applies in every
              store they can open and takes effect within a minute.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-2">
            <Select
              value={roleDraft}
              onValueChange={(value) => setRoleDraft(value as StaffRole)}
            >
              <SelectTrigger aria-label="Role" className="w-full">
                <SelectValue placeholder="Choose a role" />
              </SelectTrigger>
              <SelectContent>
                {ASSIGNABLE_ROLES.filter(
                  (role) =>
                    managedRoles.includes(role.value) &&
                    // A store whose plan has no staff roles takes only
                    // Managers; the role they have stays listed.
                    (role.value === "manager" ||
                      role.value === roleTarget?.role ||
                      (roleTarget !== null &&
                        staffRolesAllowed(
                          session?.user?.store_plans,
                          roleTarget,
                        ))),
                ).map((role) => (
                  <SelectItem key={role.value} value={role.value}>
                    {ROLE_LABELS[role.value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {ASSIGNABLE_ROLES.find((r) => r.value === roleDraft)?.description}
            </p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!roleDraft || roleDraft === roleTarget?.role}
              onClick={() => {
                if (roleTarget && roleDraft)
                  dispatch(UpdateStaff({ id: roleTarget.id, role: roleDraft }));
                setRoleTarget(null);
              }}
            >
              Save Role
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Change store access */}
      <AlertDialog
        open={Boolean(storesTarget)}
        onOpenChange={(o) => !o && setStoresTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Store Access</AlertDialogTitle>
            <AlertDialogDescription>
              Choose which stores {storesTarget?.email} can open. Takes effect
              on their next page load.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <StoreAccessField value={storesDraft} onChange={setStoresDraft} />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!storesDraft.all_stores && !storesDraft.stores.length}
              onClick={() => {
                // Send only stores in our own list; the server keeps the
                // person's other stores, which a limited manager can't give.
                if (storesTarget)
                  dispatch(
                    UpdateStaff({
                      id: storesTarget.id,
                      all_stores: storesDraft.all_stores,
                      stores: storesDraft.stores.filter((code) =>
                        storeList.some((store) => store.code === code),
                      ),
                    }),
                  );
                setStoresTarget(null);
              }}
            >
              Save Access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset-password confirmation */}
      <AlertDialog
        open={Boolean(resetTarget)}
        onOpenChange={(o) => !o && setResetTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Password?</AlertDialogTitle>
            <AlertDialogDescription>
              A new temporary password will be generated and emailed to{" "}
              {resetTarget?.email}. Their current password will stop working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (resetTarget)
                  dispatch(
                    ResetStaffPassword({
                      id: resetTarget.id,
                      email: resetTarget.email,
                    }),
                  );
                setResetTarget(null);
              }}
            >
              Reset &amp; Email
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Activate / deactivate confirmation */}
      <AlertDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(o) => !o && setToggleTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {toggleTarget?.is_active ? "Deactivate" : "Activate"} Staff User?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {toggleTarget?.is_active
                ? `${toggleTarget?.email} will no longer be able to sign in.`
                : `${toggleTarget?.email} will be able to sign in again.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (toggleTarget)
                  dispatch(
                    UpdateStaff({
                      id: toggleTarget.id,
                      is_active: !toggleTarget.is_active,
                    }),
                  );
                setToggleTarget(null);
              }}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
