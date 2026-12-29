"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  IconArrowLeft,
  IconExternalLink,
  IconPencil,
  IconPlus,
  IconRefresh,
  IconReplace,
  IconSend,
  IconTrash,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";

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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useCan } from "@/hooks/use-can";
import { useIsBelowLg } from "@/hooks/use-narrow-viewport";
import {
  KNOWLEDGE_FILE_ACCEPT,
  KNOWLEDGE_FILE_MAX_SIZE_BYTES,
  KNOWLEDGE_NEW_HREF,
  KNOWLEDGE_STATUS_POLL_MS,
} from "@/lib/config";
import { getKnowledgeItemHref } from "@/lib/helpers";
import { limitAttemptHandlers, limitReachedMessage } from "@/lib/input-limit";
import {
  FAQ_QUESTION_MAX_LENGTH,
  faqAnswerProblem,
  faqQuestionProblem,
} from "@/lib/faq-validation";
import { serverFieldErrors } from "@/lib/form-errors";
import { isValidWebsiteUrl, normalizeUrl } from "@/lib/url";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  DeleteKnowledgeItem,
  FetchKnowledgeItem,
  PublishKnowledgeItems,
  ReplaceExistingKnowledgeItem,
  ResetKnowledgeItem,
  UpdateKnowledgeItem,
  type KnowledgeItem,
} from "@/redux/api-slice/knowledge-rag-slice";

import { formatBytes } from "@/components/custom/knowledge/file-upload-dropzone";
import {
  fileExtension,
  KnowledgeItemIcon,
  KnowledgeStatusBadge,
} from "@/components/custom/knowledge/knowledge-badges";
import { timeAgo } from "@/components/custom/knowledge/knowledge-list";
import {
  UnsavedChangesDialog,
  type UnsavedChangesDialogHandle,
} from "@/components/custom/unsaved-changes-dialog";
import {
  canReplaceExistingDocument,
  canReplaceKnowledgeFile,
  canAddKnowledgeItemAnyway,
  canRetryKnowledgeItem,
  canSyncKnowledgeUrl,
  FAQ_ANSWER_MAX_LENGTH,
  isKnowledgeItemEditableNow,
  isKnowledgeItemLocked,
  KNOWLEDGE_SOURCE_LABEL,
} from "@/components/custom/knowledge/knowledge-meta";
import {
  KnowledgeCategoriesField,
  useKnowledgeCategoryOptions,
} from "@/components/custom/knowledge/knowledge-category-picker";
import { KnowledgeScopePanel } from "@/components/custom/knowledge/knowledge-scope-panel";
import {
  KnowledgeSettingsButton,
  KnowledgeSettingsDrawer,
} from "@/components/custom/knowledge/knowledge-settings-drawer";
import {
  scopeOfItem,
  scopeToPayload,
  validateScope,
  type KnowledgeScope,
} from "@/components/custom/knowledge/knowledge-scope";
import { cn, goBackOr } from "@/lib/utils";

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

const sameSet = (a: (string | number)[], b: (string | number)[]) =>
  a.length === b.length && a.every((entry) => b.includes(entry));

const idsOf = (entries: { id: string }[] | undefined) =>
  (entries ?? []).map((entry) => entry.id);

/** Whether where an item applies (the whole store, or its products, categories
 * or collections) differs from what it was saved with. */
const appliesToChanged = (scope: KnowledgeScope, saved: KnowledgeItem) =>
  scopeToPayload(scope).type !== saved.type ||
  !sameSet(idsOf(scope.products), idsOf(saved.products)) ||
  !sameSet(idsOf(scope.categories), idsOf(saved.categories)) ||
  !sameSet(idsOf(scope.collections), idsOf(saved.collections));

const categoryIdsOf = (item: KnowledgeItem) =>
  (item.knowledgeCategories ?? []).map((category) => category.id);

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 p-3 sm:p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-semibold">{value}</dd>
    </div>
  );
}

/** A link to the page or document itself, so it can be opened and read
 * directly, with room beside it for what can be done to it (`children`). */
function SourceLink({
  label,
  href,
  text,
  action,
  children,
}: {
  label: string;
  href: string;
  text: string;
  action: string;
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold">{label}</h2>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-4">
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 flex-1 basis-60 truncate text-sm font-medium text-primary underline-offset-2 hover:underline"
          title={text}
        >
          {text}
        </a>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={href} target="_blank" rel="noreferrer">
              <IconExternalLink className="size-4" />
              {action}
            </a>
          </Button>
          {children}
        </div>
      </div>
    </section>
  );
}

/**
 * Looks at one knowledge item that isn't an article: a document, a website
 * page or a question and answer. Nothing can be changed until Edit is pressed;
 * then the question and answer (or the page address) and who uses it can be,
 * and are saved together. Articles open in their editor instead.
 */
export function KnowledgeItemPage({ itemId }: { itemId: string }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const wantsEdit = useSearchParams()?.get("edit") === "1";
  const canEdit = useCan("knowledge", { write: true });
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );

  const {
    FetchKnowledgeItemData,
    FetchKnowledgeItemId,
    FetchKnowledgeItemIsError,
  } = useAppSelector(
    (state) => state.GetKnowledgeRagReducer.FetchKnowledgeItemState,
  );
  // The store may still hold the item another page read.
  const isThisItem = FetchKnowledgeItemId === itemId;
  // Articles have their own editor, which the page then moves on to.
  const item =
    isThisItem && FetchKnowledgeItemData?.source !== "article"
      ? FetchKnowledgeItemData
      : null;
  const isMissing = isThisItem && FetchKnowledgeItemIsError !== null;
  const [reloads, setReloads] = useState(0);

  // What is being edited, while editing; `null` otherwise.
  const [editing, setEditing] = useState(false);
  const [scope, setScope] = useState<KnowledgeScope | null>(null);
  const [knowledgeCategories, setKnowledgeCategories] = useState<number[]>([]);
  const { options: categoryOptions, isLoading: categoriesLoading } =
    useKnowledgeCategoryOptions();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [url, setUrl] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  // A field's problem shows once it was left, or once saving was tried.
  const [questionTouched, setQuestionTouched] = useState(false);
  const [answerTouched, setAnswerTouched] = useState(false);
  // Set when someone tries to type past a limit; shown until they edit or
  // leave the field.
  const [questionLimitHit, setQuestionLimitHit] = useState(false);
  const [answerLimitHit, setAnswerLimitHit] = useState(false);
  // What the server refused in the question or the answer, shown under that
  // field until it is edited.
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  const [publishOpen, setPublishOpen] = useState(false);
  const { PublishKnowledgeItemsIsLoading: isPublishing } = useAppSelector(
    (state) => state.GetKnowledgeRagReducer.PublishKnowledgeItemsState,
  );
  // A document's new file, once picked, waits here until the edits are saved.
  const [replacement, setReplacement] = useState<File | null>(null);
  // Ticked to read a website page again when saving, to pick up changes made
  // to it.
  const [resync, setResync] = useState(false);
  // Saving asks first when it reads the page or file again.
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { UpdateKnowledgeItemIsLoading } = useAppSelector(
    (state) => state.GetKnowledgeRagReducer.UpdateKnowledgeItemState,
  );
  // The same request saves the edits and, outside editing, tries a failed item
  // again or adds a copy anyway.
  const isSaving = UpdateKnowledgeItemIsLoading && editing;
  const isReprocessing = UpdateKnowledgeItemIsLoading && !editing;
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { DeleteKnowledgeItemIsLoading: isDeleting } = useAppSelector(
    (state) => state.GetKnowledgeRagReducer.DeleteKnowledgeItemState,
  );
  const [replaceOpen, setReplaceOpen] = useState(false);
  const { ReplaceExistingKnowledgeItemIsLoading: isReplacing } = useAppSelector(
    (state) => state.GetKnowledgeRagReducer.ReplaceExistingKnowledgeItemState,
  );
  const [addAnywayOpen, setAddAnywayOpen] = useState(false);
  const replacementInput = useRef<HTMLInputElement>(null);
  // On a tablet or phone the usage and details panel is a drawer, opened
  // from the header.
  const belowLg = useIsBelowLg();
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (!storeCode) return;
    let cancelled = false;

    void dispatch(FetchKnowledgeItem({ id: itemId, storeCode })).then(
      (result) => {
        if (cancelled) return;
        if (!FetchKnowledgeItem.fulfilled.match(result)) return;
        const loaded = result.payload;
        // Articles have their own editor.
        if (loaded.source === "article") {
          router.replace(`/knowledge/articles/${loaded.id}`);
          return;
        }
        setScope(scopeOfItem(loaded));
        setKnowledgeCategories(categoryIdsOf(loaded));
        setQuestion(loaded.question ?? "");
        setAnswer(loaded.answer ?? "");
        setUrl(loaded.url ?? "");
        // The list's Edit action opens this page already editing; only the
        // first time, so saving (which reloads) doesn't reopen the form.
        if (wantsEdit && reloads === 0 && canEdit) {
          setEditing(isKnowledgeItemEditableNow(loaded));
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [dispatch, router, itemId, storeCode, reloads, wantsEdit, canEdit]);

  // Leaving the page (or moving on to another item) forgets this one.
  useEffect(
    () => () => {
      dispatch(ResetKnowledgeItem());
    },
    [dispatch, itemId, storeCode],
  );

  const canEditItem =
    canEdit && item !== null && isKnowledgeItemEditableNow(item);

  const reload = () => setReloads((count) => count + 1);

  // While the item is being processed (after a replaced file or a sync, say)
  // its status is read again until it settles, so the page shows when it is
  // done without a refresh. The same goes for the document this one repeats, as
  // it can be replaced once it is done.
  const isUnfinished = (status?: string | null) =>
    status === "pending" || status === "processing";
  const inPipeline =
    isUnfinished(item?.status) || isUnfinished(item?.duplicateOf?.status);
  useEffect(() => {
    if (!inPipeline) return;
    const timer = setInterval(
      () => setReloads((count) => count + 1),
      KNOWLEDGE_STATUS_POLL_MS,
    );
    return () => clearInterval(timer);
  }, [inPipeline]);

  // Back asks first when there are edits that are not saved.
  const unsavedChanges = useRef<UnsavedChangesDialogHandle>(null);
  const goBack = () =>
    unsavedChanges.current?.confirmLeave(() => goBackOr(router, "/knowledge"));

  const cancelEdit = () => {
    if (!item) return;
    setScope(scopeOfItem(item));
    setKnowledgeCategories(categoryIdsOf(item));
    setQuestion(item.question ?? "");
    setAnswer(item.answer ?? "");
    setUrl(item.url ?? "");
    setReplacement(null);
    setResync(false);
    setShowErrors(false);
    setQuestionTouched(false);
    setAnswerTouched(false);
    setServerErrors({});
    setEditing(false);
  };

  // Only what changed is sent. A changed website address, a page ticked to be
  // read again, or a new file sends the item through processing again; the
  // question and answer are embedded again by the backend; everything else
  // (categories, where it applies, which AI use it) updates the database and
  // the stored vectors in place.
  const scopeChanged =
    item !== null &&
    scope !== null &&
    (!sameSet(scope.aiScope, item.aiScope) || appliesToChanged(scope, item));
  const categoriesChanged =
    item !== null && !sameSet(knowledgeCategories, categoryIdsOf(item));
  const faqChanged =
    item?.source === "faq" &&
    (question.trim() !== item.question || answer.trim() !== item.answer);
  const urlChanged = item?.source === "url" && normalizeUrl(url) !== item.url;
  const fileChanged = item?.source === "file" && replacement !== null;
  // The tick only means something while the address is as it was: a new
  // address is read anyway.
  const resyncChecked =
    item !== null && canSyncKnowledgeUrl(item) && resync && !urlChanged;
  // A draft is not read until it is published, so changing it reads nothing.
  const readsAgain =
    item !== null &&
    item.status !== "draft" &&
    (urlChanged || resyncChecked || fileChanged);
  const isDirty =
    editing &&
    (scopeChanged ||
      categoriesChanged ||
      faqChanged ||
      urlChanged ||
      fileChanged ||
      resyncChecked);

  // A failed item can only be given a new address or file: its scope and
  // categories are not edited.
  const failed = item?.status === "failed";

  /** Whether an edit has a problem that stops it being saved. */
  const editsInvalid = () => {
    if (!item || !scope) return true;
    const faqInvalid =
      item.source === "faq" &&
      Boolean(faqQuestionProblem(question) || faqAnswerProblem(answer));
    const urlInvalid =
      item.source === "url" && (!url.trim() || !isValidWebsiteUrl(url));
    const scopeErrors = validateScope(scope);
    return Boolean(
      (!failed &&
        (scopeErrors.aiScope ||
          scopeErrors.selection ||
          knowledgeCategories.length === 0)) ||
      faqInvalid ||
      urlInvalid,
    );
  };

  /** Saves the edits; resolves true once they are saved. */
  const handleSave = async () => {
    if (!item || !scope || !storeCode) return false;

    setShowErrors(true);
    if (editsInvalid()) return false;

    const nothingChanged = failed
      ? !urlChanged && !fileChanged
      : !scopeChanged &&
        !categoriesChanged &&
        !faqChanged &&
        !urlChanged &&
        !fileChanged &&
        !resyncChecked;
    if (nothingChanged) {
      setEditing(false);
      return true;
    }

    setServerErrors({});
    const result = await dispatch(
      UpdateKnowledgeItem({
        id: item.id,
        storeCode,
        // The question's and the answer's problems show under their fields.
        inlineErrorFields: item.source === "faq" ? ["question", "answer"] : [],
        patch: {
          source: item.source,
          ...(failed
            ? { type: item.type, aiScope: item.aiScope }
            : {
                ...scopeToPayload(scope),
                knowledgeCategoryIds: knowledgeCategories,
              }),
          ...(faqChanged
            ? { question: question.trim(), answer: answer.trim() }
            : {}),
          ...(urlChanged ? { url: normalizeUrl(url) } : {}),
          ...(resyncChecked ? { reprocess: true } : {}),
          // A title that was just the old file's name follows the new file's.
          ...(fileChanged && replacement
            ? {
                file: replacement,
                ...(item.title === item.fileName
                  ? { title: replacement.name }
                  : {}),
              }
            : {}),
        },
      }),
    );
    if (!UpdateKnowledgeItem.fulfilled.match(result)) {
      // A refusal that names the question or the answer stays on the form, with
      // what was typed, so the message sits under the field to fix. Reading the
      // item again would put the saved text back.
      const fieldErrors = serverFieldErrors(result.payload);
      if (
        item.source === "faq" &&
        (fieldErrors.question || fieldErrors.answer)
      ) {
        setServerErrors(fieldErrors);
        return false;
      }
      reload();
      return false;
    }

    setShowErrors(false);
    setReplacement(null);
    setResync(false);
    setEditing(false);
    reload();
    return true;
  };

  // A saved edit closes the page, back to the list it was opened from (with
  // its search, filters and page). A page opened directly has no list behind
  // it, so it goes to the main Knowledge page instead.
  const saveAndLeave = async () => {
    if (!(await handleSave())) return;
    goBackOr(router, "/knowledge");
  };

  // Save Changes: asks first only when the save reads the page or file again.
  const requestSave = () => {
    setShowErrors(true);
    if (editsInvalid()) return;
    if (readsAgain) setConfirmOpen(true);
    else void saveAndLeave();
  };

  const handlePublish = async () => {
    if (!storeCode) return;
    await dispatch(PublishKnowledgeItems({ ids: [itemId], storeCode }));
    setPublishOpen(false);
    reload();
  };

  /** Takes the file picked to replace the document; it is only sent when the
   * edits are saved. One file, up to the same size an upload allows. */
  const chooseReplacement = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (file.size > KNOWLEDGE_FILE_MAX_SIZE_BYTES) {
      toast.error("File too large", {
        description: `${file.name} is over the ${formatBytes(KNOWLEDGE_FILE_MAX_SIZE_BYTES)} limit.`,
      });
      return;
    }
    setReplacement(file);
  };

  // Tries a failed document or page again as it is, or adds one refused as a
  // copy anyway. What it had keeps answering while this runs; only what changed
  // is replaced. Adding it anyway settles the page, so it then goes back like
  // the Back button does; trying again stays to show how it goes.
  const handleReprocess = async (addAnyway = false) => {
    if (!item || !storeCode) return;
    const result = await dispatch(
      UpdateKnowledgeItem({
        id: item.id,
        storeCode,
        silent: true,
        patch: {
          type: item.type,
          source: item.source,
          aiScope: item.aiScope,
          ...(addAnyway ? { confirmDuplicate: true } : { reprocess: true }),
        },
      }),
    );
    if (UpdateKnowledgeItem.fulfilled.match(result)) {
      toast.success(addAnyway ? "Adding it anyway" : "Trying again", {
        description: "It's being processed again.",
      });
    }
    reload();
    if (addAnyway && UpdateKnowledgeItem.fulfilled.match(result)) goBack();
  };

  // A failed item that can't be changed any more is deleted, and added again
  // from the Add Knowledge page.
  const handleDeleteAndAddAgain = async () => {
    if (!item || !storeCode) return;
    const result = await dispatch(
      DeleteKnowledgeItem({ id: item.id, storeCode }),
    );
    if (DeleteKnowledgeItem.fulfilled.match(result)) {
      router.push(KNOWLEDGE_NEW_HREF);
      return;
    }
    setDeleteOpen(false);
  };

  // Puts this document in place of the one it repeats. This item is gone then,
  // so the page moves on to the document being updated.
  const handleReplaceExisting = async () => {
    if (!item || !storeCode) return;
    const result = await dispatch(
      ReplaceExistingKnowledgeItem({ id: item.id, storeCode }),
    );
    setReplaceOpen(false);
    if (ReplaceExistingKnowledgeItem.fulfilled.match(result)) {
      router.replace(getKnowledgeItemHref(result.payload.existingId));
      return;
    }
    reload();
  };

  if (isMissing) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 p-10 text-center">
        <p className="font-semibold">We couldn&apos;t find this knowledge</p>
        <p className="text-sm text-muted-foreground">
          It may have been deleted, or it belongs to another store.
        </p>
        <Button
          variant="outline"
          onClick={() => goBackOr(router, "/knowledge")}
        >
          Back To Knowledge
        </Button>
      </div>
    );
  }

  if (!item || !scope) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
        <Spinner className="size-4" />
        Loading…
      </div>
    );
  }

  const extension = (fileExtension(item) ?? "").toUpperCase();
  const locked = isKnowledgeItemLocked(item);
  const canRetry = canRetryKnowledgeItem(item);
  const canAddAnyway = canAddKnowledgeItemAnyway(item);
  const canReplaceExisting = canEdit && canReplaceExistingDocument(item);
  const fixWhat = item.source === "file" ? "file" : "page address";
  // While a failed item is being edited, Add Anyway and Try Again are disabled:
  // they act on the item as it was, and would leave the new input behind.
  const saveHint =
    item.source === "faq" ? "Save your changes" : `Save a different ${fixWhat}`;
  const editingHint = canAddAnyway
    ? `${saveHint}, or press Cancel to add this one anyway.`
    : canRetry
      ? `${saveHint}, or press Cancel to try again.`
      : `${saveHint}.`;
  const scopeErrors = showErrors ? validateScope(scope) : {};
  // A category is needed to save (not on a failed item: its categories are not
  // edited).
  const categoryMissing =
    showErrors && !failed && knowledgeCategories.length === 0;
  const settingsInvalid = Boolean(
    scopeErrors.aiScope || scopeErrors.selection || categoryMissing,
  );
  const questionProblem = questionLimitHit
    ? limitReachedMessage(FAQ_QUESTION_MAX_LENGTH)
    : ((showErrors || questionTouched
        ? faqQuestionProblem(question)
        : undefined) ?? serverErrors.question);
  const answerProblem = answerLimitHit
    ? limitReachedMessage(FAQ_ANSWER_MAX_LENGTH)
    : ((showErrors || answerTouched ? faqAnswerProblem(answer) : undefined) ??
      serverErrors.answer);

  // While a save or publish is on its way nothing on the page can be changed.
  const isBusy =
    isSaving || isPublishing || isReprocessing || isDeleting || isReplacing;

  // A failed item's categories and scope are not edited; only its file or
  // address can be.
  const settingsLocked = !editing || item.status === "failed";

  const settingsPanel = (
    <fieldset disabled={isBusy} className="contents">
      <KnowledgeCategoriesField
        required
        invalid={categoryMissing}
        options={categoryOptions}
        isLoading={categoriesLoading}
        value={knowledgeCategories}
        onChange={setKnowledgeCategories}
        disabled={settingsLocked}
        hint="Helps you find and group this in Knowledge."
      />

      <hr />

      <KnowledgeScopePanel
        value={scope}
        onChange={(next) => {
          setScope(next);
          // "Already exists for …" depends on Applies To, so it no longer applies.
          setServerErrors((current) => ({ ...current, question: "" }));
        }}
        bordered={false}
        appliesToLocked={settingsLocked}
        usedByLocked={settingsLocked}
        showErrors={Boolean(scopeErrors.aiScope || scopeErrors.selection)}
        description={
          item.status === "failed"
            ? "These can't be changed while it has failed."
            : editing
              ? "Choose where it applies and which AI use it, then save."
              : "Press Edit to change where it applies and who uses it."
        }
      />

      <hr />

      <section className="flex flex-col gap-2 text-xs">
        <h2 className="text-sm font-semibold">Details</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          <dt className="text-muted-foreground">Source</dt>
          <dd>{KNOWLEDGE_SOURCE_LABEL[item.source]}</dd>
          <dt className="text-muted-foreground">Status</dt>
          <dd>
            <KnowledgeStatusBadge status={item.status} />
          </dd>
          {item.createdBy && (
            <>
              <dt className="text-muted-foreground">Added By</dt>
              <dd>{item.createdBy}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Added</dt>
          <dd>{formatDate(item.createdAt)}</dd>
          <dt className="text-muted-foreground">Last Updated</dt>
          <dd>
            {formatDate(item.updatedAt)}
            {item.updatedBy ? ` by ${item.updatedBy}` : ""}
          </dd>
        </dl>
      </section>
    </fieldset>
  );

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2"
          disabled={isBusy}
          onClick={goBack}
        >
          <IconArrowLeft className="size-4" />
          Knowledge
        </Button>

        <div className="flex min-w-0 flex-1 basis-48 items-center gap-2.5">
          <KnowledgeItemIcon item={item} />
          <span className="truncate text-sm font-medium" title={item.title}>
            {item.title}
          </span>
          <KnowledgeStatusBadge status={item.status} />
          <span className="shrink-0 text-xs text-muted-foreground max-sm:hidden">
            Updated {timeAgo(item.updatedAt)}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {belowLg && (
            <KnowledgeSettingsButton
              invalid={settingsInvalid}
              disabled={isBusy}
              onClick={() => setSettingsOpen(true)}
            />
          )}
          {editing ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={cancelEdit}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSaving}
                onClick={requestSave}
              >
                {isSaving && <Spinner data-icon="inline-start" />}
                Save Changes
              </Button>
            </>
          ) : (
            <>
              {canEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!canEditItem || isBusy}
                  title={
                    canEditItem
                      ? undefined
                      : isKnowledgeItemLocked(item)
                        ? "This failed too many times and can't be changed. Delete it and add it again."
                        : "Only draft or published items can be edited"
                  }
                  onClick={() => setEditing(true)}
                >
                  <IconPencil className="size-4" />
                  <span className="max-sm:hidden">Edit</span>
                </Button>
              )}
              {canEdit && item.status === "draft" && (
                <Button
                  type="button"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => setPublishOpen(true)}
                >
                  <IconSend className="size-4" />
                  Publish
                </Button>
              )}
            </>
          )}
        </div>
      </header>

      <div className="grid flex-1 desktop:grid-cols-[minmax(0,1fr)_20rem]">
        <main className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
          <fieldset disabled={isBusy} className="contents">
            <dl
              className={cn(
                "grid divide-x divide-y rounded-xl border bg-card",
                item.source === "faq"
                  ? "grid-cols-2 lg:grid-cols-4 lg:divide-y-0"
                  : "grid-cols-2 lg:grid-cols-3 lg:divide-y-0",
              )}
            >
              {item.source === "faq" && (
                <Stat
                  label="Length"
                  value={`${wordCount(`${item.question} ${item.answer}`).toLocaleString()} words`}
                />
              )}
              {item.source === "file" ? (
                <Stat
                  label="File"
                  value={[
                    extension,
                    item.fileSize ? formatBytes(item.fileSize) : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              ) : (
                <Stat
                  label="Type"
                  value={
                    item.source === "faq" ? "Question & Answer" : "Website Page"
                  }
                />
              )}
              <Stat label="Added" value={formatDate(item.createdAt)} />
              <Stat label="Last Updated" value={formatDate(item.updatedAt)} />
            </dl>

            {item.status === "failed" && (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm"
              >
                <p className="text-destructive">
                  {item.processingError ?? "This couldn't be processed."}
                </p>
                <p className="text-foreground">
                  {item.previousVersionLive
                    ? "Your assistant is still answering from the earlier version."
                    : "Your assistant isn't using this yet."}{" "}
                  {canReplaceExisting && !editing
                    ? "If this is a newer version, press Replace Existing. "
                    : ""}
                  {locked
                    ? "It failed too many times, so it can't be changed. Delete it and add it again."
                    : editing
                      ? editingHint
                      : canRetry
                        ? `You can try again, or press Edit to use a different ${fixWhat}.`
                        : canEdit && canAddAnyway
                          ? `Press Add Anyway to keep both, or press Edit to use a different ${fixWhat}.`
                          : item.duplicateOf
                            ? `Open the existing item to compare${canEdit ? `, or press Edit to use a different ${fixWhat}` : ""}.`
                            : item.source === "faq" || !canEdit
                              ? ""
                              : `Press Edit to use a different ${fixWhat}.`}
                  {locked && item.previousVersionLive
                    ? " Deleting it also removes the earlier version."
                    : ""}
                </p>
                {(item.duplicateOf ||
                  (canEdit && (canRetry || canAddAnyway || locked))) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {item.duplicateOf && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={getKnowledgeItemHref(item.duplicateOf.id)}>
                          <IconExternalLink className="size-4" />
                          Open Existing Item
                        </Link>
                      </Button>
                    )}
                    {canReplaceExisting && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy || editing}
                        onClick={() => setReplaceOpen(true)}
                      >
                        <IconReplace className="size-4" />
                        Replace Existing
                      </Button>
                    )}
                    {canEdit && canAddAnyway && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy || editing}
                        onClick={() => setAddAnywayOpen(true)}
                      >
                        {isReprocessing ? (
                          <Spinner data-icon="inline-start" />
                        ) : (
                          <IconPlus className="size-4" />
                        )}
                        Add Anyway
                      </Button>
                    )}
                    {canRetry && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy || editing}
                        onClick={() => void handleReprocess()}
                      >
                        {isReprocessing ? (
                          <Spinner data-icon="inline-start" />
                        ) : (
                          <IconRefresh className="size-4" />
                        )}
                        Try Again
                      </Button>
                    )}
                    {locked && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => setDeleteOpen(true)}
                      >
                        <IconTrash className="size-4" />
                        Delete And Add Again
                      </Button>
                    )}
                    {canRetry && (
                      <span className="text-xs text-muted-foreground">
                        {item.retriesLeft}{" "}
                        {item.retriesLeft === 1 ? "try" : "tries"} left
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {item.source === "faq" && (
              <section className="flex flex-col gap-3">
                <h2 className="text-sm font-semibold">Question And Answer</h2>
                {editing ? (
                  <div className="flex flex-col gap-4 rounded-xl border p-4">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="faq-question"
                        className="text-xs font-medium"
                      >
                        Customer Asks
                      </label>
                      <Input
                        id="faq-question"
                        value={question}
                        maxLength={FAQ_QUESTION_MAX_LENGTH}
                        autoComplete="off"
                        onChange={(event) => {
                          setQuestion(event.target.value);
                          setQuestionLimitHit(false);
                          setServerErrors((current) => ({
                            ...current,
                            question: "",
                          }));
                        }}
                        {...limitAttemptHandlers<HTMLInputElement>(
                          FAQ_QUESTION_MAX_LENGTH,
                          () => setQuestionLimitHit(true),
                        )}
                        onBlur={() => {
                          setQuestionTouched(true);
                          setQuestionLimitHit(false);
                        }}
                        aria-invalid={Boolean(questionProblem)}
                      />
                      <div className="flex items-center justify-between gap-2">
                        {questionProblem ? (
                          <p className="text-xs text-destructive">
                            {questionProblem}
                          </p>
                        ) : (
                          <span />
                        )}
                        <span
                          className={cn(
                            "text-xs text-muted-foreground",
                            question.length >= FAQ_QUESTION_MAX_LENGTH &&
                              "text-destructive",
                          )}
                        >
                          {question.length.toLocaleString()} /{" "}
                          {FAQ_QUESTION_MAX_LENGTH.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="faq-answer"
                        className="text-xs font-medium"
                      >
                        Your Answer
                      </label>
                      <Textarea
                        id="faq-answer"
                        className="max-h-96 min-h-28 resize-y"
                        value={answer}
                        maxLength={FAQ_ANSWER_MAX_LENGTH}
                        onChange={(event) => {
                          setAnswer(event.target.value);
                          setAnswerLimitHit(false);
                          setServerErrors((current) => ({
                            ...current,
                            answer: "",
                          }));
                        }}
                        {...limitAttemptHandlers<HTMLTextAreaElement>(
                          FAQ_ANSWER_MAX_LENGTH,
                          () => setAnswerLimitHit(true),
                        )}
                        onBlur={() => {
                          setAnswerTouched(true);
                          setAnswerLimitHit(false);
                        }}
                        aria-invalid={Boolean(answerProblem)}
                      />
                      <div className="flex items-center justify-between gap-2">
                        {answerProblem ? (
                          <p className="text-xs text-destructive">
                            {answerProblem}
                          </p>
                        ) : (
                          <span />
                        )}
                        <span
                          className={cn(
                            "text-xs text-muted-foreground",
                            answer.length >= FAQ_ANSWER_MAX_LENGTH &&
                              "text-destructive",
                          )}
                        >
                          {answer.length.toLocaleString()} /{" "}
                          {FAQ_ANSWER_MAX_LENGTH.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4 rounded-xl border bg-muted/30 p-4 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Question</p>
                      <p className="mt-1 font-medium whitespace-pre-wrap">
                        {item.question}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Answer</p>
                      <p className="mt-1 whitespace-pre-wrap">{item.answer}</p>
                    </div>
                  </div>
                )}
              </section>
            )}

            {item.source === "url" &&
              (editing ? (
                <section className="flex flex-col gap-2">
                  <h2 className="text-sm font-semibold">Page Address</h2>
                  <Input
                    value={url}
                    autoComplete="off"
                    aria-label="Page address"
                    onChange={(event) => setUrl(event.target.value)}
                    aria-invalid={showErrors && !isValidWebsiteUrl(url)}
                  />
                  {showErrors && !isValidWebsiteUrl(url) ? (
                    <p className="text-xs text-destructive">
                      Enter a valid page address
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {urlChanged
                        ? "The new page is read when you save."
                        : "Change the address to use a different page."}
                    </p>
                  )}
                  {canSyncKnowledgeUrl(item) && !urlChanged && (
                    <div className="flex items-start gap-2.5 rounded-lg border p-3">
                      <Checkbox
                        id="resync-page"
                        className="mt-0.5"
                        checked={resync}
                        onCheckedChange={(checked) =>
                          setResync(checked === true)
                        }
                      />
                      <div className="flex flex-col gap-0.5">
                        <label
                          htmlFor="resync-page"
                          className="text-sm font-medium"
                        >
                          Read this page again
                        </label>
                        <p className="text-xs text-muted-foreground">
                          Pick up changes made to the page since it was added.
                          Your assistant keeps using the current content until
                          the new is ready.
                        </p>
                      </div>
                    </div>
                  )}
                </section>
              ) : (
                item.url && (
                  <SourceLink
                    label="Page"
                    href={item.url}
                    text={item.url}
                    action="Open Page"
                  />
                )
              ))}

            {item.source === "file" && item.fileUrl && (
              <div className="flex flex-col gap-2">
                <SourceLink
                  label="Document"
                  href={item.fileUrl}
                  text={item.fileName || item.title}
                  action="View Document"
                >
                  {editing && canReplaceKnowledgeFile(item) && (
                    <>
                      <input
                        ref={replacementInput}
                        type="file"
                        accept={KNOWLEDGE_FILE_ACCEPT}
                        className="hidden"
                        onChange={(event) => {
                          chooseReplacement(event.target.files);
                          event.target.value = "";
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        title="Choose a newer version of this document"
                        disabled={isBusy}
                        onClick={() => replacementInput.current?.click()}
                      >
                        <IconUpload className="size-4" />
                        Replace File
                      </Button>
                    </>
                  )}
                </SourceLink>
                {editing && replacement && (
                  <>
                    <div className="flex items-center gap-2 rounded-lg border bg-muted/30 py-2 pr-2 pl-3 text-sm">
                      <IconUpload className="size-4 shrink-0 text-muted-foreground" />
                      <span
                        className="min-w-0 flex-1 truncate font-medium"
                        title={replacement.name}
                      >
                        {replacement.name}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatBytes(replacement.size)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove the new file"
                        disabled={isBusy}
                        onClick={() => setReplacement(null)}
                      >
                        <IconX className="size-4" />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      It replaces the current file when you save.
                    </p>
                  </>
                )}
              </div>
            )}
          </fieldset>
        </main>

        {!belowLg && (
          <aside className="flex flex-col gap-5 border-l p-4">
            {settingsPanel}
          </aside>
        )}
      </div>

      <KnowledgeSettingsDrawer
        open={settingsOpen && belowLg}
        onOpenChange={setSettingsOpen}
        description="Which assistants use this, where it applies, and when it was added."
      >
        {settingsPanel}
      </KnowledgeSettingsDrawer>

      <AlertDialog
        open={publishOpen}
        onOpenChange={(open) => {
          if (!isPublishing) setPublishOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish This Knowledge?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong className="font-semibold text-foreground [overflow-wrap:anywhere]">
                {item.title}
              </strong>{" "}
              is processed and goes live in your assistant once that finishes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPublishing}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isPublishing}
              onClick={(event) => {
                event.preventDefault();
                void handlePublish();
              }}
            >
              {isPublishing ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Publishing…
                </>
              ) : (
                "Publish"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!isDeleting) setDeleteOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete And Add It Again?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong className="font-semibold text-foreground [overflow-wrap:anywhere]">
                {item.title}
              </strong>{" "}
              is deleted, then you add it again from the start.{" "}
              {item.previousVersionLive
                ? "Your assistant stops using its earlier version too."
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteAndAddAgain();
              }}
            >
              {isDeleting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Deleting…
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={addAnywayOpen}
        onOpenChange={(open) => {
          if (!isReprocessing) setAddAnywayOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Add It Anyway?</AlertDialogTitle>
            <AlertDialogDescription>
              Your assistant will use both{" "}
              <strong className="font-semibold text-foreground [overflow-wrap:anywhere]">
                {item.fileName || item.title}
              </strong>{" "}
              and{" "}
              <strong className="font-semibold text-foreground [overflow-wrap:anywhere]">
                {item.duplicateOf?.title ?? "the existing item"}
              </strong>
              .{" "}
              {canReplaceExisting
                ? "If this is a newer version, press Cancel and choose Replace Existing instead."
                : "If they say different things, it may give the wrong answer."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isReprocessing}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isReprocessing}
              onClick={(event) => {
                event.preventDefault();
                void handleReprocess(true).finally(() =>
                  setAddAnywayOpen(false),
                );
              }}
            >
              {isReprocessing ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Adding…
                </>
              ) : (
                "Add Anyway"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={replaceOpen}
        onOpenChange={(open) => {
          if (!isReplacing) setReplaceOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace The Existing Document?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong className="font-semibold text-foreground [overflow-wrap:anywhere]">
                {item.fileName || item.title}
              </strong>{" "}
              takes the place of{" "}
              <strong className="font-semibold text-foreground [overflow-wrap:anywhere]">
                {item.duplicateOf?.title}
              </strong>
              , which keeps its categories and where it applies.{" "}
              {item.duplicateOf?.relation === "inside"
                ? "The new file has only part of the existing document: the rest of it is removed. "
                : ""}
              Your assistant keeps using the current content until the new file
              is read.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isReplacing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isReplacing}
              onClick={(event) => {
                event.preventDefault();
                void handleReplaceExisting();
              }}
            >
              {isReplacing ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Replacing…
                </>
              ) : (
                "Replace"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!isSaving) setConfirmOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {fileChanged
                ? "Replace This Document?"
                : urlChanged
                  ? "Read The New Page?"
                  : "Read This Page Again?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {fileChanged && replacement ? (
                <>
                  <strong className="font-semibold text-foreground [overflow-wrap:anywhere]">
                    {replacement.name}
                  </strong>{" "}
                  ({formatBytes(replacement.size)}) replaces{" "}
                  <strong className="font-semibold text-foreground [overflow-wrap:anywhere]">
                    {item.fileName || item.title}
                  </strong>{" "}
                  and is read when you save.{" "}
                  {item.status === "published" || item.previousVersionLive
                    ? "Your assistant keeps using the current content until that finishes. Only what changed is updated."
                    : ""}
                </>
              ) : urlChanged ? (
                <>
                  <strong className="font-semibold text-foreground [overflow-wrap:anywhere]">
                    {normalizeUrl(url)}
                  </strong>{" "}
                  is read when you save. Your assistant stops using the old page
                  now, and uses the new one once it has been read.
                </>
              ) : (
                "The page is read again to pick up changes made to it. Your assistant keeps using the current content until that finishes. Only what changed is updated."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isSaving}
              onClick={(event) => {
                event.preventDefault();
                void saveAndLeave().finally(() => setConfirmOpen(false));
              }}
            >
              {isSaving ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Saving…
                </>
              ) : (
                "Save And Read"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <UnsavedChangesDialog
        ref={unsavedChanges}
        isDirty={isDirty}
        isSaving={isSaving}
        onSave={handleSave}
      />
    </div>
  );
}
