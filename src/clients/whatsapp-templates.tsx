"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { PaginationState } from "@tanstack/react-table";
import {
  IconAlertTriangle,
  IconCategory,
  IconCircleCheck,
  IconClockHour4,
  IconPlus,
  IconTemplate,
} from "@tabler/icons-react";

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
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Typography } from "@/components/ui/typography";
import { SearchInput } from "@/components/custom/search-input";
import { DataTable } from "@/components/custom/data-table";
import { getWhatsAppTemplateColumns } from "@/components/custom/social-ai/whatsapp-template-columns";
import { WhatsAppTemplatePreviewDialog } from "@/components/custom/social-ai/whatsapp-template-preview-dialog";
import { useWhatsAppAccount } from "@/components/custom/social-ai/use-whatsapp-account";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  deleteWhatsAppTemplate,
  clearWhatsAppTemplates,
  fetchWhatsAppTemplates,
  updateWhatsAppTemplate,
  updateWhatsAppTemplateActive,
  type WhatsAppTemplate,
} from "@/redux/api-slice/social-ai-slice";
import { toast } from "sonner";
import { ACTIVE_FILTER_STYLE } from "@/lib/config";
import { cn } from "@/lib/utils";

const ALL = "all";

function titleCase(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

// Same rule Meta enforces on a template name: lowercase letters, numbers
// and underscores only. Matches whatsapp-template-create.tsx's own helper.
function sanitizeName(raw: string) {
  return raw.toLowerCase().replace(/[^a-z0-9_]+/g, "_");
}

export default function WhatsAppTemplates() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { storeCode, account, loading: accountsLoading } = useWhatsAppAccount();

  const {
    FetchWhatsAppTemplatesData,
    FetchWhatsAppTemplatesIsLoading,
    FetchWhatsAppTemplatesIsSuccess,
    FetchWhatsAppTemplatesIsError,
  } = useAppSelector(
    (state) => state.GetSocialAIReducer.FetchWhatsAppTemplatesState,
  );

  // Clear first, so the previous store's templates never show while this
  // store's load, or when this store has no WhatsApp account at all.
  useEffect(() => {
    dispatch(clearWhatsAppTemplates());
    if (storeCode && account) {
      dispatch(
        fetchWhatsAppTemplates({ storeCode, accountId: String(account.id) }),
      );
    }
  }, [storeCode, account, dispatch]);

  const templatesLoading =
    Boolean(account) &&
    (FetchWhatsAppTemplatesIsLoading ||
      (!FetchWhatsAppTemplatesIsSuccess && !FetchWhatsAppTemplatesIsError));
  const loading = accountsLoading || templatesLoading;

  const templates = useMemo(
    () => FetchWhatsAppTemplatesData ?? [],
    [FetchWhatsAppTemplatesData],
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [previewTemplate, setPreviewTemplate] =
    useState<WhatsAppTemplate | null>(null);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 25,
  });
  const [templateToDelete, setTemplateToDelete] =
    useState<WhatsAppTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Switching off asks first; switching on doesn't.
  const [templateToDeactivate, setTemplateToDeactivate] =
    useState<WhatsAppTemplate | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [templateToResubmit, setTemplateToResubmit] =
    useState<WhatsAppTemplate | null>(null);
  const [resubmitName, setResubmitName] = useState("");
  const [resubmitting, setResubmitting] = useState(false);

  // The categories feed the stat card; the statuses feed the filter menu,
  // taken from the data so it never offers a value that filters to nothing.
  const categories = useMemo(
    () => Array.from(new Set(templates.map((t) => t.category))).sort(),
    [templates],
  );
  const statuses = useMemo(
    () => Array.from(new Set(templates.map((t) => t.status))).sort(),
    [templates],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return templates.filter((template) => {
      if (statusFilter !== ALL && template.status !== statusFilter)
        return false;
      if (query && !template.name.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [templates, search, statusFilter]);

  // The shared DataTable uses manualPagination — it renders exactly the rows
  // it's handed — so we slice the client-side-filtered list to the current
  // page ourselves and report the full count for the pagination bar.
  const pageRows = useMemo(
    () =>
      filtered.slice(
        pagination.pageIndex * pagination.pageSize,
        (pagination.pageIndex + 1) * pagination.pageSize,
      ),
    [filtered, pagination],
  );

  const resetToFirstPage = () =>
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));

  const approvedCount = useMemo(
    () => templates.filter((t) => t.status === "APPROVED").length,
    [templates],
  );
  const pendingCount = useMemo(
    () => templates.filter((t) => t.status === "PENDING").length,
    [templates],
  );

  // Resubmit a rejected template: Meta won't re-review one under the same
  // name, so it goes back out under the next free "_vN" name. The backend
  // recreates it on Meta (a rename can't be an in-place edit) and it returns
  // to PENDING review.
  const handleResubmit = useCallback(
    async (template: WhatsAppTemplate) => {
      if (!storeCode || !account) return;
      const base = template.name.replace(/_v\d+$/i, "");
      const taken = new Set(templates.map((t) => t.name));
      let version = 2;
      while (taken.has(`${base}_v${version}`)) version += 1;
      const newName = `${base}_v${version}`;
      try {
        await dispatch(
          updateWhatsAppTemplate({
            storeCode,
            accountId: String(account.id),
            templateId: Number(template.id),
            payload: { name: newName },
          }),
        ).unwrap();
        toast.success("Template resubmitted", {
          description: `${newName} was sent to Meta for review.`,
        });
        dispatch(
          fetchWhatsAppTemplates({ storeCode, accountId: String(account.id) }),
        );
      } catch {
        // The thunk already surfaces the error toast.
      }
    },
    [storeCode, account, templates, dispatch],
  );

  // Meta reports a template gone (deleted from WhatsApp Manager, or from
  // this dashboard) as PENDING_DELETION/DELETED, and refuses to reuse that
  // exact name for 4 weeks — so unlike the REJECTED auto-resubmit above,
  // this asks the user to pick the new name themselves rather than
  // guessing one silently.
  const nextFreeName = useCallback(
    (template: WhatsAppTemplate) => {
      const base = template.name.replace(/_v\d+$/i, "");
      const taken = new Set(templates.map((t) => t.name));
      let version = 2;
      while (taken.has(`${base}_v${version}`)) version += 1;
      return `${base}_v${version}`;
    },
    [templates],
  );

  const handleOpenResubmitAsNew = useCallback(
    (template: WhatsAppTemplate) => {
      setTemplateToResubmit(template);
      setResubmitName(nextFreeName(template));
    },
    [nextFreeName],
  );

  const resubmitNameTaken =
    !!templateToResubmit &&
    templates.some(
      (t) => t.id !== templateToResubmit.id && t.name === resubmitName,
    );
  const resubmitNameUnchanged =
    !!templateToResubmit && resubmitName === templateToResubmit.name;

  const handleConfirmResubmitAsNew = async () => {
    if (!storeCode || !account || !templateToResubmit) return;
    setResubmitting(true);
    try {
      await dispatch(
        updateWhatsAppTemplate({
          storeCode,
          accountId: String(account.id),
          templateId: Number(templateToResubmit.id),
          payload: { name: resubmitName },
        }),
      ).unwrap();
      toast.success("Template resubmitted", {
        description: `${resubmitName} was sent to Meta for review.`,
      });
      setTemplateToResubmit(null);
      dispatch(
        fetchWhatsAppTemplates({ storeCode, accountId: String(account.id) }),
      );
    } catch {
      // The thunk already surfaces the error toast.
    } finally {
      setResubmitting(false);
    }
  };

  const setTemplateActive = useCallback(
    async (template: WhatsAppTemplate, isActive: boolean) => {
      if (!storeCode || !account) return;
      setTogglingId(template.id);
      try {
        await dispatch(
          updateWhatsAppTemplateActive({
            storeCode,
            accountId: String(account.id),
            templateId: template.id,
            isActive,
          }),
        ).unwrap();
        toast.success(isActive ? "Template turned on" : "Template turned off", {
          description: isActive
            ? `${template.display_name || template.name} will be sent to customers again.`
            : `${template.display_name || template.name} won't be sent to customers.`,
        });
        setTemplateToDeactivate(null);
      } catch {
        // The thunk already surfaces the error toast.
      } finally {
        setTogglingId(null);
      }
    },
    [storeCode, account, dispatch],
  );

  const handleToggleActive = useCallback(
    (template: WhatsAppTemplate, isActive: boolean) => {
      if (isActive) setTemplateActive(template, true);
      else setTemplateToDeactivate(template);
    },
    [setTemplateActive],
  );

  const columns = useMemo(
    () =>
      getWhatsAppTemplateColumns(
        (template) => setPreviewTemplate(template),
        (template) =>
          router.push(`/campaign/whatsapp-templates/${template.id}/edit`),
        (template) => setTemplateToDelete(template),
        handleResubmit,
        handleOpenResubmitAsNew,
        handleToggleActive,
        togglingId,
      ),
    [
      router,
      handleResubmit,
      handleOpenResubmitAsNew,
      handleToggleActive,
      togglingId,
    ],
  );

  const handleConfirmDelete = async () => {
    if (!storeCode || !account || !templateToDelete) return;
    setDeleting(true);
    try {
      await dispatch(
        deleteWhatsAppTemplate({
          storeCode,
          accountId: String(account.id),
          templateId: Number(templateToDelete.id),
        }),
      ).unwrap();
      toast.success("Template deleted", {
        description: `${templateToDelete.name} was removed from Meta and this dashboard.`,
      });
      setTemplateToDelete(null);
      dispatch(
        fetchWhatsAppTemplates({ storeCode, accountId: String(account.id) }),
      );
    } catch {
      // The thunk already surfaces the error toast.
    } finally {
      setDeleting(false);
    }
  };

  const stats = [
    {
      label: "Total Templates",
      value: templates.length,
      note: "All templates",
      icon: IconTemplate,
    },
    {
      label: "Approved",
      value: approvedCount,
      note: templates.length
        ? `${Math.round((approvedCount / templates.length) * 100)}% of total`
        : "—",
      icon: IconCircleCheck,
    },
    {
      label: "Pending Review",
      value: pendingCount,
      note: templates.length
        ? `${Math.round((pendingCount / templates.length) * 100)}% of total`
        : "—",
      icon: IconClockHour4,
    },
    {
      label: "Categories",
      value: categories.length,
      note: categories.length ? categories.map(titleCase).join(", ") : "—",
      icon: IconCategory,
    },
  ];

  const emptyMessage =
    !accountsLoading && !account
      ? "No WhatsApp account connected for this store."
      : "No templates match your filters.";

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, note, icon: Icon }) => (
          <Card key={label} size="sm">
            <CardHeader>
              <CardTitle>
                <Typography variant="muted" as="h3">
                  {label}
                </Typography>
              </CardTitle>
              <CardAction>
                <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="size-4" />
                </div>
              </CardAction>
            </CardHeader>
            <CardContent>
              <Typography variant="h3" as="p" className="tabular-nums">
                {loading ? <Spinner className="my-1 size-5" /> : value}
              </Typography>
            </CardContent>
            <CardFooter>
              <span className="inline-block max-w-full truncate rounded-md bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                {note}
              </span>
            </CardFooter>
          </Card>
        ))}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              resetToFirstPage();
            }}
            placeholder="Search templates…"
            label="Search templates"
            className="w-full sm:w-64"
          />
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value);
              resetToFirstPage();
            }}
          >
            <SelectTrigger
              className={cn(
                "w-[160px]",
                statusFilter !== ALL && ACTIVE_FILTER_STYLE,
              )}
              aria-label="Filter by status"
            >
              <SelectValue />
            </SelectTrigger>
            {/* popper: the default "item-aligned" mode lays the selected
                option over the trigger, hiding it while the menu is open. */}
            <SelectContent position="popper">
              <SelectItem value={ALL}>All Status</SelectItem>
              {statuses.map((status) => (
                <SelectItem key={status} value={status}>
                  {titleCase(status.replace(/_/g, " "))}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* <Button
          onClick={() => router.push("/campaign/whatsapp-templates/create")}
        >
          <IconPlus className="size-4" />
          Create Template
        </Button> */}
      </div>

      <DataTable
        columns={columns}
        data={pageRows}
        totalCount={filtered.length}
        pagination={pagination}
        onPaginationChange={setPagination}
        isLoading={loading}
        noun="template"
        emptyTitle={emptyMessage}
      />

      <WhatsAppTemplatePreviewDialog
        template={previewTemplate}
        account={account}
        onOpenChange={(open) => {
          if (!open) setPreviewTemplate(null);
        }}
      />

      <AlertDialog
        open={!!templateToDeactivate}
        onOpenChange={(open) => {
          if (!open && togglingId === null) setTemplateToDeactivate(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Turn Off This Template?</AlertDialogTitle>
            <AlertDialogDescription>
              While{" "}
              <span className="font-semibold text-foreground">
                {templateToDeactivate?.display_name ||
                  templateToDeactivate?.name}
              </span>{" "}
              is off, it won&apos;t be sent to customers. Any order or ticket
              notification that uses it stops until you turn it back on.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={togglingId !== null}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                if (templateToDeactivate)
                  setTemplateActive(templateToDeactivate, false);
              }}
              disabled={togglingId !== null}
              className={buttonVariants({ variant: "destructive" })}
            >
              {togglingId !== null ? "Turning Off…" : "Turn Off"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!templateToDelete}
        onOpenChange={(open) => {
          if (!open) setTemplateToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {templateToDelete?.status === "DRAFT"
                ? "Delete Draft?"
                : "Delete Template?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete{" "}
              <span className="font-semibold text-foreground">
                {templateToDelete?.display_name}
              </span>
              {templateToDelete?.status === "DRAFT" ? (
                <>. This can&apos;t be undone.</>
              ) : (
                <>
                  {" "}
                  from Meta and this dashboard. This can&apos;t be undone, and
                  any automation sending this template will start failing.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                handleConfirmDelete();
              }}
              disabled={deleting}
              className={buttonVariants({ variant: "destructive" })}
            >
              {deleting
                ? "Deleting…"
                : templateToDelete?.status === "DRAFT"
                  ? "Delete Draft"
                  : "Delete Template"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={!!templateToResubmit}
        onOpenChange={(open) => {
          if (!open) setTemplateToResubmit(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>
              Resubmit &ldquo;{templateToResubmit?.name}&rdquo;
            </DialogTitle>
          </DialogHeader>

          <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <IconAlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              Meta doesn&apos;t allow reusing a template name within 4 weeks of
              deletion. Choose a different name to resubmit this template&apos;s
              content as a new review.
            </span>
          </div>

          <Field className="gap-2">
            <FieldLabel htmlFor="wa-resubmit-name">
              New Template Name
            </FieldLabel>
            <FieldDescription>
              Lowercase letters, numbers and underscores only.
            </FieldDescription>
            <Input
              id="wa-resubmit-name"
              value={resubmitName}
              onChange={(event) =>
                setResubmitName(sanitizeName(event.target.value))
              }
              maxLength={512}
            />
            {resubmitNameUnchanged && (
              <p className="text-xs text-destructive">
                Pick a name different from the current one.
              </p>
            )}
            {resubmitNameTaken && (
              <p className="text-xs text-destructive">
                Another template already uses this name.
              </p>
            )}
          </Field>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTemplateToResubmit(null)}
              disabled={resubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmResubmitAsNew}
              disabled={
                resubmitting ||
                !resubmitName.trim() ||
                resubmitNameUnchanged ||
                resubmitNameTaken
              }
            >
              {resubmitting ? "Resubmitting…" : "Resubmit To Meta"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
