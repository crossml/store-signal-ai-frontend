"use client";

import { useEffect } from "react";
import { useFormik } from "formik";
import { useSession } from "next-auth/react";
import z from "zod";
import { IconUserPlus } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { formikErrorsFromZod, applyServerFieldErrors } from "@/lib/form-errors";
import { CreateStaff } from "@/redux/api-slice/tenancy-slice";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/staff-roles";
import { useManagedRoles } from "@/hooks/use-managed-roles";
import { staffRolesAllowed } from "@/hooks/use-plan-feature";
import { InfoIcon } from "@/components/custom/info-icon";
import { StoreAccessField } from "@/components/custom/store-access-field";

// Mirrors the server's rule for staff names: letters and spaces only.
const personName = z
  .string()
  .trim()
  .min(1, "This is required")
  .max(100, "Use 100 characters or fewer")
  .regex(/^[\p{L} ]+$/u, "Use letters and spaces only");

const validationSchema = z
  .object({
    first_name: personName,
    last_name: personName,
    email: z.string().trim().email("Enter a valid email"),
    // The select offers only valid roles, and the server checks it again.
    role: z.string().min(1, "Choose a role"),
    all_stores: z.boolean(),
    stores: z.array(z.string()),
  })
  // Mirrors the server: without "All stores" at least one store is needed.
  .refine((values) => values.all_stores || values.stores.length > 0, {
    path: ["stores"],
    message: "Choose at least one store",
  });

type AssignableRole = (typeof ASSIGNABLE_ROLES)[number]["value"];

type StaffFormValues = {
  first_name: string;
  last_name: string;
  email: string;
  role: AssignableRole | "";
  all_stores: boolean;
  stores: string[];
};

type StaffFormProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

export default function StaffForm({
  open,
  onOpenChange,
  onSaved,
}: StaffFormProps) {
  const dispatch = useAppDispatch();
  // Only the roles this user may give (a manager: agent, content manager).
  const managedRoles = useManagedRoles();
  const { staffSaving } = useAppSelector((state) => state.GetTenancyReducer);
  // Someone with every store starts new staff on every store, as before;
  // anyone else picks from their own stores.
  const { data: session } = useSession();
  const callerHasAllStores = Boolean(session?.user?.all_stores);

  const formik = useFormik<StaffFormValues>({
    initialValues: {
      first_name: "",
      last_name: "",
      email: "",
      role: "",
      all_stores: callerHasAllStores,
      stores: [],
    },
    validate: (values) => {
      const result = validationSchema.safeParse(values);
      if (result.success) return {};
      return formikErrorsFromZod(result.error.issues);
    },
    onSubmit: async (values) => {
      // `validate` has already rejected an empty role.
      const result = await dispatch(
        CreateStaff({
          ...values,
          role: values.role as AssignableRole,
        }),
      );
      if (CreateStaff.fulfilled.match(result)) {
        onSaved();
        onOpenChange(false);
        return;
      }
      // Keeps the sheet open on "that email already has an account", with
      // the message under the email field rather than in a toast that
      // disappears while they are still reading the form.
      applyServerFieldErrors(formik, result.payload);
    },
  });

  // A store whose plan has no staff roles takes only Managers.
  const storePlans = session?.user?.store_plans;
  const staffRoles = staffRolesAllowed(storePlans, formik.values);
  const roleOptions = ASSIGNABLE_ROLES.filter(
    (role) =>
      managedRoles.includes(role.value) &&
      (staffRoles || role.value === "manager"),
  );

  // Create Staff stays off until every field is valid.
  const isComplete = validationSchema.safeParse(formik.values).success;

  // One text input with its label and error.
  const textField = (f: {
    name: "first_name" | "last_name" | "email";
    label: string;
    type: string;
  }) => (
    <Field key={f.name}>
      <FieldLabel htmlFor={f.name}>{f.label}</FieldLabel>
      <Input
        id={f.name}
        name={f.name}
        type={f.type}
        autoComplete="off"
        // Locked while the account is being created.
        disabled={staffSaving}
        aria-invalid={Boolean(formik.touched[f.name] && formik.errors[f.name])}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        value={formik.values[f.name]}
      />
      {formik.touched[f.name] && formik.errors[f.name] && (
        <p className="text-xs text-destructive">{formik.errors[f.name]}</p>
      )}
    </Field>
  );

  useEffect(() => {
    if (open) {
      formik.resetForm({
        values: { ...formik.initialValues, all_stores: callerHasAllStores },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, callerHasAllStores]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Add Staff User</SheetTitle>
          <SheetDescription>
            Create a staff account for your company. A temporary password is
            auto-generated and emailed to them. Their role decides what they can
            do in the stores you give them.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={formik.handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <FieldGroup className="flex-1 overflow-y-auto px-4">
            {/* First and last name side by side; email on its own row. */}
            <div className="grid items-start gap-7 sm:grid-cols-2 sm:gap-4">
              {textField({
                name: "first_name",
                label: "First Name",
                type: "text",
              })}
              {textField({
                name: "last_name",
                label: "Last Name",
                type: "text",
              })}
            </div>
            {textField({ name: "email", label: "Email", type: "email" })}
            {/* Role and store access side by side. */}
            <div className="grid items-start gap-7 sm:grid-cols-2 sm:gap-4">
              <Field>
                <div className="flex items-center gap-1.5">
                  <FieldLabel htmlFor="role">Role</FieldLabel>
                  <InfoIcon
                    text={
                      <ul className="flex max-w-xs flex-col gap-1">
                        {roleOptions.map((role) => (
                          <li key={role.value}>
                            <span className="font-semibold">
                              {ROLE_LABELS[role.value]}:
                            </span>{" "}
                            {role.description}
                          </li>
                        ))}
                      </ul>
                    }
                  />
                </div>
                <Select
                  value={formik.values.role}
                  disabled={staffSaving}
                  onValueChange={(value) => {
                    formik.setFieldValue("role", value);
                    formik.setFieldTouched("role", true, false);
                  }}
                >
                  <SelectTrigger
                    id="role"
                    className="w-full"
                    aria-invalid={Boolean(
                      formik.touched.role && formik.errors.role,
                    )}
                  >
                    <SelectValue placeholder="Choose a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roleOptions.map((role) => (
                      <SelectItem key={role.value} value={role.value}>
                        {ROLE_LABELS[role.value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formik.values.role && (
                  <p className="text-xs text-muted-foreground">
                    {
                      ASSIGNABLE_ROLES.find(
                        (r) => r.value === formik.values.role,
                      )?.description
                    }
                  </p>
                )}
                {formik.touched.role && formik.errors.role && (
                  <p className="text-xs text-destructive">
                    {formik.errors.role}
                  </p>
                )}
              </Field>
              <StoreAccessField
                value={{
                  all_stores: formik.values.all_stores,
                  stores: formik.values.stores,
                }}
                disabled={staffSaving}
                onChange={(next) => {
                  // Picking a store that takes only Managers clears another role.
                  const role =
                    staffRolesAllowed(storePlans, next) ||
                    formik.values.role === "manager"
                      ? formik.values.role
                      : "";
                  formik.setValues({ ...formik.values, ...next, role });
                  formik.setFieldTouched("stores", true, false);
                }}
                error={
                  formik.touched.stores &&
                  typeof formik.errors.stores === "string"
                    ? formik.errors.stores
                    : undefined
                }
              />
            </div>
          </FieldGroup>

          <SheetFooter>
            <Button type="submit" disabled={staffSaving || !isComplete}>
              {staffSaving ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Creating...
                </>
              ) : (
                <>
                  <IconUserPlus />
                  Create Staff
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={staffSaving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
