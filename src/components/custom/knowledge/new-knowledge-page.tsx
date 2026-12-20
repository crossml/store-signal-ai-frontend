"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  IconArrowLeft,
  IconArrowRight,
  IconPencil,
  IconPlus,
  IconWorldSearch,
} from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Typography } from "@/components/ui/typography";
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import {
  KNOWLEDGE_FAQ_CAP,
  KNOWLEDGE_FAQ_REQUEST_CAP,
  KNOWLEDGE_FILE_CAP,
  KNOWLEDGE_FILE_MAX_SIZE_BYTES,
  KNOWLEDGE_SPECIFIC_PAGE_CAP,
  KNOWLEDGE_TITLE_MAX_LENGTH,
  KNOWLEDGE_TITLE_MIN_LENGTH,
  KNOWLEDGE_URL_INPUT_DELAY_MS,
  KNOWLEDGE_WEBSITE_URL_CAP,
} from "@/lib/config";
import { useDebounce } from "@/hooks/use-debounce";
import {
  isSiteAddress,
  parseUrlList,
  spacesToNewLines,
  stripUrlSpaces,
  urlListProblem,
} from "@/lib/url";
import { randomId } from "@/lib/utils";

import {
  AddKnowledgeStepper,
  ContentLayout,
  KnowledgeAddedScreen,
  PrimaryAction,
  ShopifySyncedNote,
  SOURCE_META,
  SourceCards,
  StepFooter,
  type AddableSource,
  type AddStep,
} from "@/components/custom/knowledge/add-knowledge-parts";
import {
  countOutcomes,
  DocumentUploadSummary,
} from "@/components/custom/knowledge/document-upload-results";
import { MultiFileUploadDropzone } from "@/components/custom/knowledge/file-upload-dropzone";
import {
  emptyFaqRow,
  FaqImportStart,
  FaqTable,
  isBlankFaqRow,
  repeatedQuestionOf,
  type FaqImportOutcome,
  type FaqRow,
} from "@/components/custom/knowledge/faq-import";
import {
  KnowledgeCategoriesField,
  useKnowledgeCategoryOptions,
  type KnowledgeCategoryOption,
} from "@/components/custom/knowledge/knowledge-category-picker";
import { KnowledgeStorageNotice } from "@/components/custom/knowledge/knowledge-storage-notice";
import { KnowledgeScopePanel } from "@/components/custom/knowledge/knowledge-scope-panel";
import {
  DEFAULT_KNOWLEDGE_SCOPE,
  scopeToPayload,
  validateScope,
  type KnowledgeScope,
} from "@/components/custom/knowledge/knowledge-scope";
import { describeRow, type RowStatus } from "@/lib/knowledge-upload";
import {
  dropStaleDuplicateErrors,
  faqAnswerProblem,
  faqQuestionProblem,
} from "@/lib/faq-validation";
import { WebsiteUrlDiscovery } from "@/components/custom/knowledge/website-url-discovery";
import {
  UnsavedChangesDialog,
  type UnsavedChangesDialogHandle,
} from "@/components/custom/unsaved-changes-dialog";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  CreateKnowledgeItemsBulk,
  FetchKnowledgeStats,
  ResetDocumentUpload,
  UploadKnowledgeDocuments,
  type BulkKnowledgeItemContent,
  type DiscoveredPage,
} from "@/redux/api-slice/knowledge-rag-slice";

/** A chosen document with the knowledge categories it is filed under. */
type DocumentRow = { localId: string; file: File; categories: number[] };

/** Server errors for the last submit, by the id of the row each belongs to. */
type ServerErrors = Record<string, Record<string, unknown>>;

/** The first message in whatever shape a server error came back as: a plain
 * string, an array of strings, or a nested object (DRF field-error style). */
function firstErrorMessage(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(String).find(Boolean);
  if (typeof value === "object") {
    for (const nested of Object.values(value as Record<string, unknown>)) {
      const message = firstErrorMessage(nested);
      if (message) return message;
    }
  }
  return undefined;
}

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

export function NewKnowledgePage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const sourceParam = useSearchParams()?.get("source");

  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  // Scanning starts from the store's own site; the user can point it elsewhere.
  const storeUrl = useAppSelector(
    (state) =>
      state.GetStoresReducer.GetStoresState.GetStoresListData.find(
        (store) => store.code === state.GetStoresReducer.selectedStore,
      )?.url ?? "",
  );
  const { FetchKnowledgeStatsData: stats } = useAppSelector(
    (state) => state.GetKnowledgeRagReducer.FetchKnowledgeStatsState,
  );
  const { DiscoverWebsiteUrlsListData: discoveredPages } = useAppSelector(
    (state) => state.GetKnowledgeRagReducer.DiscoverWebsiteUrlsState,
  );
  const { options: categoryOptions, isLoading: categoriesLoading } =
    useKnowledgeCategoryOptions();
  const { CreateKnowledgeItemsBulkIsLoading: isBulkSubmitting } =
    useAppSelector(
      (state) => state.GetKnowledgeRagReducer.CreateKnowledgeItemsBulkState,
    );
  const {
    UploadKnowledgeDocumentsIsLoading: isUploading,
    UploadKnowledgeDocumentsOutcomes: uploadOutcomes,
    UploadKnowledgeDocumentsActive: uploadActive,
  } = useAppSelector(
    (state) => state.GetKnowledgeRagReducer.UploadKnowledgeDocumentsState,
  );
  const isSubmitting = isBulkSubmitting || isUploading;

  // `?source=` (from the empty Knowledge screen) opens straight on that kind.
  const initialSource = (["url", "file", "faq", "article"] as const).find(
    (value) => value === sourceParam,
  );
  const [source, setSource] = useState<AddableSource | null>(
    initialSource ?? null,
  );
  const [step, setStep] = useState<AddStep>(
    initialSource && initialSource !== "article" ? "content" : "source",
  );
  const [scope, setScope] = useState<KnowledgeScope>(DEFAULT_KNOWLEDGE_SCOPE);

  const [selectedPageUrls, setSelectedPageUrls] = useState<string[]>([]);
  // The categories of each page ticked from a scan, by its address.
  const [pageCategories, setPageCategories] = useState<
    Record<string, number[]>
  >({});
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [faqRows, setFaqRows] = useState<FaqRow[]>([emptyFaqRow()]);
  // Which tab of the questions step is open; the footer reads differently on each.
  const [faqView, setFaqView] = useState<"write" | "import">("write");
  // Questions that earlier groups of this add already saved, so the last screen
  // counts every one.
  const faqSaved = useRef({ count: 0, sent: 0 });
  // One set of categories for every question added together.
  const [faqCategories, setFaqCategories] = useState<number[]>([]);

  const [showErrors, setShowErrors] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  // Server errors from the last failed submit, by the stable id of the row each
  // came from (never by position, which shifts when a row is removed).
  const [serverErrors, setServerErrors] = useState<ServerErrors>({});
  // The page the banner is about, so it goes when that page is deselected.
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [added, setAdded] = useState<{
    count: number;
    label: string;
    /** How many were sent, so the ones declined for storage can be counted. */
    sent: number;
    /** Documents the knowledge base already had, so they weren't added again. */
    skipped?: number;
  } | null>(null);
  // Why the last document upload stopped early, if it did.
  const [uploadStopMessage, setUploadStopMessage] = useState<string | null>(
    null,
  );

  // The document upload being sent, so it can be called off on leaving.
  const uploadRequest = useRef<{ abort: () => void } | null>(null);

  // The last upload's results belong to the page that made it: start clean,
  // and leave nothing behind for the next visit to show.
  useEffect(() => {
    dispatch(ResetDocumentUpload());
    return () => {
      uploadRequest.current?.abort();
      dispatch(ResetDocumentUpload());
    };
  }, [dispatch]);

  // Leaving mid-upload would lose the files not sent yet, so the browser asks.
  useEffect(() => {
    if (!isUploading) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isUploading]);

  useEffect(() => {
    if (storeCode) dispatch(FetchKnowledgeStats({ storeCode }));
  }, [dispatch, storeCode]);

  const unsavedChanges = useRef<UnsavedChangesDialogHandle>(null);

  // Cancel (and the Knowledge link) always lead to the main Knowledge screen,
  // never to whatever page came before this one.
  const goToLibrary = () =>
    unsavedChanges.current?.confirmLeave(() => router.push("/knowledge"));

  // Going back to the sources drops what was entered, so it asks first. If
  // the prompt's Save Changes added it, the "added" screen stays.
  const backToSources = () =>
    unsavedChanges.current?.confirmLeave(() => {
      resetContent();
      setStep((current) => (current === "done" ? current : "source"));
    });

  // --- What is ready to add -------------------------------------------------
  const filledFaqs = faqRows.filter(
    (row) => row.question.trim() || row.answer.trim(),
  );
  const completeFaqs = filledFaqs.filter(
    (row) => row.question.trim() && row.answer.trim(),
  );
  const readyCount =
    source === "url"
      ? selectedPageUrls.length
      : source === "file"
        ? documents.length
        : completeFaqs.length;
  // A document upload has run (or is running) for the files on screen: each
  // file shows its own result, and nothing more can be added to the list.
  const uploadStarted =
    source === "file" &&
    uploadOutcomes !== null &&
    uploadOutcomes.length === documents.length;
  const outcomeCounts = countOutcomes(uploadOutcomes ?? []);
  const unsentCount = uploadStarted ? outcomeCounts.notSent : 0;
  // The group being sent right now still counts as unsent until the server
  // answers, so the button counts it as taken in hand and "To Go" leaves it out.
  const activeCount = isUploading ? uploadActive.length : 0;
  const rowStatus: (RowStatus | undefined)[] = documents.map((_, index) => {
    const outcome = uploadOutcomes?.[index];
    return outcome
      ? describeRow(outcome, {
          uploading: isUploading && uploadActive.includes(index),
          running: isUploading,
        })
      : undefined;
  });
  // Anything picked or typed in that isn't added yet, half-filled
  // questions included.
  const isDirty =
    step === "content" &&
    (uploadStarted
      ? unsentCount > 0
      : (source === "faq" ? filledFaqs.length : readyCount) > 0);
  const alreadyAdded = discoveredPages.filter(
    (page) => page.alreadyAdded,
  ).length;

  const scopeErrors = validateScope(scope);
  const hasScopeError = Boolean(scopeErrors.aiScope || scopeErrors.selection);
  // Every page, document and group of questions needs a category.
  const hasMissingCategory =
    source === "url"
      ? selectedPageUrls.some((url) => (pageCategories[url] ?? []).length === 0)
      : source === "file"
        ? documents.some((row) => row.categories.length === 0)
        : source === "faq"
          ? completeFaqs.some(
              (row) =>
                row.categories.length === 0 && faqCategories.length === 0,
            )
          : false;
  // A question or answer that is missing, fails its checks or repeats an
  // earlier question stops the add.
  const repeatedFaqs = repeatedQuestionOf(filledFaqs);
  const hasIncompleteFaq =
    source === "faq" &&
    filledFaqs.some(
      (row, index) =>
        faqQuestionProblem(row.question) ||
        faqAnswerProblem(row.answer) ||
        repeatedFaqs[index] !== undefined ||
        // A category an imported file named that doesn't exist.
        (row.unknownCategory !== null && row.categories.length === 0),
    );
  // A question the server refused (e.g. one that already exists) stays marked
  // until it is edited or removed, and nothing can be added meanwhile.
  const faqServerErrorCount =
    source === "faq"
      ? completeFaqs.filter(
          (row) => Object.keys(serverErrors[row.localId] ?? {}).length > 0,
        ).length
      : 0;
  const hasServerFaqError =
    source === "faq" &&
    filledFaqs.some(
      (row) => Object.keys(serverErrors[row.localId] ?? {}).length > 0,
    );
  // A scanned page brings its own title when it could be read; without one the
  // backend titles the page by its address.
  const scannedTitle = (url: string) => {
    const title = (
      discoveredPages.find((page) => page.url === url)?.title ?? ""
    )
      .trim()
      .slice(0, KNOWLEDGE_TITLE_MAX_LENGTH);
    return title.length >= KNOWLEDGE_TITLE_MIN_LENGTH ? title : "";
  };

  const resetContent = () => {
    setSelectedPageUrls([]);
    setPageCategories({});
    setDocuments([]);
    setFaqRows([emptyFaqRow()]);
    setFaqView("write");
    faqSaved.current = { count: 0, sent: 0 };
    setFaqCategories([]);
    setShowErrors(false);
    setBanner(null);
    setBannerUrl(null);
    setServerErrors({});
    setUploadStopMessage(null);
    dispatch(ResetDocumentUpload());
  };

  const handleContinue = () => {
    if (!source) return;
    if (source === "article") {
      router.push("/knowledge/articles/new");
      return;
    }
    setStep("content");
  };

  /** Sends the documents not sent yet, in small groups. Each file shows its
   * own result as it comes in. Resolves true when every one is in Knowledge. */
  const sendDocuments = async () => {
    if (!storeCode) return false;
    setBanner(null);

    const request = dispatch(
      UploadKnowledgeDocuments({
        storeCode,
        ...scopeToPayload(scope),
        publish: true,
        documents: documents.map(({ file, categories }) => ({
          file,
          categories,
        })),
        previous: uploadOutcomes ?? undefined,
      }),
    );
    uploadRequest.current = request;
    const result = await request;
    if (!UploadKnowledgeDocuments.fulfilled.match(result)) {
      setBanner("We couldn't upload your documents. Please try again.");
      return false;
    }

    const { outcomes, stoppedMessage } = result.payload;
    const counts = countOutcomes(outcomes);
    dispatch(FetchKnowledgeStats({ storeCode }));

    // Everything is in: the same "added" screen the other kinds end on.
    if (counts.failed === 0 && counts.notSent === 0 && counts.added > 0) {
      setAdded({
        count: counts.added,
        sent: counts.added,
        skipped: counts.skipped,
        label: plural(counts.added, "Document"),
      });
      setStep("done");
      setDocuments([]);
      setUploadStopMessage(null);
      dispatch(ResetDocumentUpload());
      return true;
    }
    // Otherwise the files stay on screen, each with its own result.
    setUploadStopMessage(stoppedMessage);
    return false;
  };

  /** Drops the last upload's list and starts a fresh one. */
  const addNewDocuments = () => {
    setDocuments([]);
    setUploadStopMessage(null);
    setServerErrors({});
    setBanner(null);
    setShowErrors(false);
    dispatch(ResetDocumentUpload());
  };

  /** Sends the questions in groups, as one request takes only so many. A group
   * that was added leaves the list; one the server refuses stays there, marked,
   * with the groups after it unsent. Resolves true when every one is in. */
  const sendFaqs = async () => {
    if (!storeCode) return false;
    const groups: FaqRow[][] = [];
    for (let i = 0; i < completeFaqs.length; i += KNOWLEDGE_FAQ_REQUEST_CAP) {
      groups.push(completeFaqs.slice(i, i + KNOWLEDGE_FAQ_REQUEST_CAP));
    }

    let handled = 0;
    for (const group of groups) {
      const result = await dispatch(
        CreateKnowledgeItemsBulk({
          storeCode,
          source: "faq",
          ...scopeToPayload(scope),
          publish: true,
          knowledgeCategoryIds: faqCategories,
          // A question with its own categories replaces the default ones.
          items: group.map((row) => ({
            question: row.question.trim(),
            answer: row.answer.trim(),
            ...(row.categories.length > 0
              ? { knowledge_categories: row.categories }
              : {}),
          })),
        }),
      );

      if (!CreateKnowledgeItemsBulk.fulfilled.match(result)) {
        const payload = result.payload as
          | { data?: unknown; message?: string }
          | undefined;
        const saved = faqSaved.current.count;
        const savedNote =
          saved > 0
            ? `${plural(saved, "question was", "questions were")} added. `
            : "";
        if (Array.isArray(payload?.data)) {
          const errors = payload.data as Record<string, unknown>[];
          const byId: ServerErrors = {};
          errors.forEach((entry, index) => {
            const id = group[index]?.localId;
            if (id && entry && Object.keys(entry).length > 0) byId[id] = entry;
          });
          setServerErrors(byId);
          if (savedNote) {
            setBanner(
              `${savedNote}Fix the marked questions, then add the rest.`,
            );
          }
        } else {
          setBanner(
            `${savedNote}${
              firstErrorMessage(payload?.data) ||
              payload?.message ||
              "We couldn't save your knowledge. Please check your entries and try again."
            }`,
          );
        }
        return false;
      }

      handled += group.length;
      faqSaved.current.count += result.payload.length;
      faqSaved.current.sent += group.length;
      const sentIds = new Set(group.map((row) => row.localId));
      setFaqRows((current) => {
        const left = current.filter((row) => !sentIds.has(row.localId));
        return left.length > 0 ? left : [emptyFaqRow()];
      });
      // Storage ran out part-way, so the groups after it would be declined too.
      if (result.payload.length < group.length) {
        faqSaved.current.sent += completeFaqs.length - handled;
        break;
      }
    }

    const { count, sent } = faqSaved.current;
    faqSaved.current = { count: 0, sent: 0 };
    setAdded({ count, sent, label: plural(count, "Question") });
    setStep("done");
    dispatch(FetchKnowledgeStats({ storeCode }));
    return true;
  };

  /** Adds what is ready; resolves true once it was added. */
  const handleSubmit = async () => {
    if (!storeCode || !source || source === "article") return false;

    setShowErrors(true);
    setBanner(null);
    setBannerUrl(null);
    setServerErrors({});
    if (
      readyCount === 0 ||
      hasScopeError ||
      hasIncompleteFaq ||
      hasMissingCategory
    ) {
      // The problem may be off screen (a long list), so bring it into view
      // once the page has drawn it.
      setTimeout(() => {
        document
          .querySelector("[data-form-error]")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return false;
    }

    if (source === "file") return sendDocuments();
    if (source === "faq") return sendFaqs();

    // Which row of the form each submitted item came from, so a server error
    // for item N can be shown on the right row.
    let items: BulkKnowledgeItemContent[] | undefined;
    // The stable id of each item sent, in the order sent.
    let itemIds: string[] = [];

    if (source === "url") {
      // Each page carries its own categories, which replace the request's.
      const withCategories = (categories: number[]) =>
        categories.length > 0 ? { knowledge_categories: categories } : {};
      items = selectedPageUrls.map((url) => {
        const title = scannedTitle(url);
        return {
          url,
          ...(title ? { title } : {}),
          ...withCategories(pageCategories[url] ?? []),
        };
      });
      itemIds = selectedPageUrls;
    }

    // Everything but an article goes live as soon as it is added.
    const result = await dispatch(
      CreateKnowledgeItemsBulk({
        storeCode,
        source,
        ...scopeToPayload(scope),
        publish: true,
        items,
      }),
    );

    if (CreateKnowledgeItemsBulk.fulfilled.match(result)) {
      setAdded({
        count: result.payload.length,
        sent: readyCount,
        label:
          source === "url"
            ? plural(result.payload.length, "Website Page")
            : plural(result.payload.length, "Question"),
      });
      setStep("done");
      dispatch(FetchKnowledgeStats({ storeCode }));
      return true;
    }

    const payload = result.payload as
      | { data?: unknown; message?: string }
      | undefined;
    if (Array.isArray(payload?.data)) {
      const errors = payload.data as Record<string, unknown>[];
      const byId: ServerErrors = {};
      errors.forEach((entry, index) => {
        const id = itemIds[index];
        if (id && entry && Object.keys(entry).length > 0) byId[id] = entry;
      });
      setServerErrors(byId);
      const failed = errors.findIndex(
        (entry) => entry && Object.keys(entry).length > 0,
      );
      if (source === "url" && failed >= 0) {
        setBannerUrl(itemIds[failed] ?? null);
        setBanner(
          `${itemIds[failed] ? `${itemIds[failed]}: ` : ""}${
            firstErrorMessage(errors[failed]) ?? "This page couldn't be added."
          }`,
        );
      }
    } else {
      setBanner(
        firstErrorMessage(payload?.data) ||
          payload?.message ||
          "We couldn't save your knowledge. Please check your entries and try again.",
      );
    }
    return false;
  };

  const startAgain = () => {
    resetContent();
    setSource(null);
    setAdded(null);
    setScope(DEFAULT_KNOWLEDGE_SCOPE);
    setStep("source");
  };

  // --- Layout ---------------------------------------------------------------
  const meta = source && source !== "article" ? SOURCE_META[source] : null;

  // With no storage left nothing can be added, so the button is off.
  const storage = stats?.vector_storage;
  const isStorageFull = storage ? storage.total >= storage.limit : false;
  const primaryLabel =
    source === "url"
      ? `Add ${plural(readyCount, "Page")}`
      : source === "file"
        ? isUploading
          ? `Adding ${documents.length - unsentCount + activeCount} of ${documents.length}…`
          : uploadStarted
            ? unsentCount > 0
              ? `Send The ${unsentCount} Remaining`
              : "Add New Documents"
            : `Add ${plural(readyCount, "Document")}`
        : `Add ${plural(readyCount, "Question")}`;
  const toGoCount = outcomeCounts.notSent - activeCount;
  const uploadMessage = [
    outcomeCounts.added > 0 && `${outcomeCounts.added} Added`,
    outcomeCounts.failed > 0 && `${outcomeCounts.failed} Failed`,
    outcomeCounts.skipped > 0 && `${outcomeCounts.skipped} Skipped`,
    toGoCount > 0 && `${toGoCount} ${isUploading ? "To Go" : "Not Sent"}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const footerMessage =
    source === "file" && uploadStarted
      ? uploadMessage
      : isStorageFull
        ? "Your storage is full. Free up space or upgrade your plan to add more."
        : source === "url"
          ? `${plural(readyCount, "Page")} Selected${
              alreadyAdded > 0
                ? ` · ${alreadyAdded} Already In Your Knowledge`
                : ""
            }`
          : source === "file"
            ? `${plural(documents.length, "File")} Ready`
            : `${plural(completeFaqs.length - faqServerErrorCount, "Question")} Ready${
                hasServerFaqError
                  ? ` · ${faqServerErrorCount > 0 ? `${faqServerErrorCount} Need Fixing · ` : ""}Fix Or Remove The Marked Questions To Continue`
                  : faqView === "write" &&
                      faqRows.length > completeFaqs.length &&
                      !hasIncompleteFaq
                    ? " · The Empty One Is Skipped"
                    : ""
              }`;

  return (
    <div className="flex min-h-full w-full flex-col gap-5 p-4">
      <div className="flex flex-col gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 w-fit"
          disabled={isSubmitting}
          onClick={goToLibrary}
        >
          <IconArrowLeft className="size-4" />
          Knowledge
        </Button>
        <Typography variant="h4" as="h1">
          Add Knowledge
        </Typography>
      </div>

      <AddKnowledgeStepper step={step} />

      <KnowledgeStorageNotice storage={stats?.vector_storage ?? null} />

      {banner && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {banner}
        </div>
      )}

      {step === "source" && (
        <>
          <div className="flex flex-col gap-5">
            <SourceCards value={source} onChange={setSource} />
            <ShopifySyncedNote />
          </div>
          <StepFooter>
            <Button type="button" variant="ghost" onClick={goToLibrary}>
              Cancel
            </Button>
            <Button type="button" disabled={!source} onClick={handleContinue}>
              Continue
            </Button>
          </StepFooter>
        </>
      )}

      {step === "content" && meta && source && source !== "article" && (
        <>
          <ContentLayout
            title={meta.title}
            icon={meta.icon}
            tone={meta.tone}
            changeSourceDisabled={isSubmitting}
            locked={isSubmitting || uploadStarted}
            onChangeSource={backToSources}
            side={
              <KnowledgeScopePanel
                value={scope}
                onChange={(next) => {
                  setScope(next);
                  // "Already exists for …" depends on Applies To: once it
                  // changes, the questions can be sent again to be checked.
                  setServerErrors({});
                }}
                showErrors={showErrors}
              />
            }
          >
            {source === "url" && (
              <WebsiteContent
                storeCode={storeCode}
                storeUrl={storeUrl}
                selectedPageUrls={selectedPageUrls}
                onSelectedPageUrlsChange={(next) => {
                  setSelectedPageUrls(next);
                  if (bannerUrl && !next.includes(bannerUrl)) {
                    setBanner(null);
                    setBannerUrl(null);
                  }
                }}
                pageCategories={pageCategories}
                onPageCategoriesChange={setPageCategories}
                categoryOptions={categoryOptions}
                categoriesLoading={categoriesLoading}
                siteCap={KNOWLEDGE_WEBSITE_URL_CAP}
                pageCap={KNOWLEDGE_SPECIFIC_PAGE_CAP}
                showErrors={showErrors}
                error={
                  showErrors && readyCount === 0
                    ? "Enter a website to scan, or the page links to add, then select the pages"
                    : showErrors && hasMissingCategory
                      ? "Choose at least one category for every selected page"
                      : undefined
                }
              />
            )}
            {source === "file" && (
              <DocumentsContent
                documents={documents}
                onDocumentsChange={setDocuments}
                rowStatus={rowStatus}
                summary={
                  uploadStarted && !isUploading ? (
                    <DocumentUploadSummary
                      outcomes={uploadOutcomes ?? []}
                      stoppedMessage={uploadStopMessage}
                    />
                  ) : undefined
                }
                categoryOptions={categoryOptions}
                categoriesLoading={categoriesLoading}
                serverErrors={serverErrors}
                showErrors={showErrors}
                error={
                  showErrors && documents.length === 0
                    ? "Select at least one file"
                    : showErrors && hasMissingCategory
                      ? "Choose at least one category for every file"
                      : undefined
                }
              />
            )}
            {source === "faq" && (
              <FaqContent
                rows={faqRows}
                onRowsChange={setFaqRows}
                view={faqView}
                onViewChange={setFaqView}
                categories={faqCategories}
                onCategoriesChange={setFaqCategories}
                categoryOptions={categoryOptions}
                categoriesLoading={categoriesLoading}
                showErrors={showErrors}
                serverErrors={serverErrors}
                onServerErrorsChange={setServerErrors}
                error={
                  showErrors && completeFaqs.length === 0 && !hasIncompleteFaq
                    ? "Add at least one question and answer"
                    : undefined
                }
              />
            )}
          </ContentLayout>

          <StepFooter message={footerMessage}>
            {/* While documents are going up, only the progress button shows. */}
            {!(source === "file" && isUploading) && (
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting}
                onClick={goToLibrary}
              >
                {uploadStarted ? "Go To Knowledge" : "Cancel"}
              </Button>
            )}
            {uploadStarted && unsentCount > 0 && !isUploading && (
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={addNewDocuments}
              >
                Add New Documents
              </Button>
            )}
            <PrimaryAction
              type="button"
              loading={isSubmitting}
              disabled={
                uploadStarted
                  ? unsentCount > 0 && isStorageFull
                  : readyCount === 0 ||
                    isStorageFull ||
                    hasIncompleteFaq ||
                    hasServerFaqError
              }
              onClick={() => {
                if (!uploadStarted) void handleSubmit();
                else if (unsentCount > 0) void sendDocuments();
                else addNewDocuments();
              }}
            >
              {primaryLabel}
            </PrimaryAction>
          </StepFooter>
        </>
      )}

      {step === "done" && added && (
        <KnowledgeAddedScreen
          title={`${added.label} Added`}
          description={
            source === "faq"
              ? "Your assistant can use them straight away."
              : "We're reading them now. Each one goes live in your assistant as soon as it's ready, and you can follow its progress in Knowledge."
          }
          notice={
            <>
              {added.sent > added.count && (
                <p
                  role="status"
                  className={`rounded-lg border px-3 py-2 text-sm ${BADGE_TONE_STYLES.warning}`}
                >
                  {added.sent - added.count} of {added.sent} weren&apos;t added
                  because they would go over your storage limit. Free up space
                  or upgrade your plan, then add them again.
                </p>
              )}
              {Boolean(added.skipped) && (
                <p role="status" className="text-sm text-muted-foreground">
                  {plural(added.skipped ?? 0, "document was", "documents were")}{" "}
                  already in your knowledge, so{" "}
                  {added.skipped === 1 ? "it was" : "they were"} skipped.
                </p>
              )}
            </>
          }
          onAddMore={startAgain}
        />
      )}

      <UnsavedChangesDialog
        ref={unsavedChanges}
        isDirty={isDirty}
        isSaving={isSubmitting}
        onSave={handleSubmit}
      />
    </div>
  );
}

/** How long to wait after typing stops before reading the field. */

/**
 * The website step, one field for everything. A site's own address is scanned
 * (on "Find pages") and its pages listed to choose from. Links to specific
 * pages are checked on "Next" (each must be a page that can be read) and
 * listed the same way, all ticked to start with. Nothing is scanned or checked
 * until that button is pressed. Either way, every ticked page has its own
 * categories field. The two can't be mixed.
 */
function WebsiteContent({
  storeCode,
  storeUrl,
  selectedPageUrls,
  onSelectedPageUrlsChange,
  pageCategories,
  onPageCategoriesChange,
  categoryOptions,
  categoriesLoading,
  siteCap,
  pageCap,
  showErrors,
  error,
}: {
  storeCode: string | null | undefined;
  /** The store's own site, offered as a shortcut. */
  storeUrl: string;
  selectedPageUrls: string[];
  onSelectedPageUrlsChange: (next: string[]) => void;
  /** The categories of each ticked page, by its address. */
  pageCategories: Record<string, number[]>;
  onPageCategoriesChange: (next: Record<string, number[]>) => void;
  categoryOptions: KnowledgeCategoryOption[];
  categoriesLoading: boolean;
  /** Most pages that can be ticked from a site scan. */
  siteCap: number;
  /** Most specific pages that can be listed in the field. */
  pageCap: number;
  /** "Add" was pressed, so a ticked page without a category shows red. */
  showErrors: boolean;
  error?: string;
}) {
  const [text, setText] = useState("");
  // Set once the button was pressed for what the field holds (`key`: the site,
  // or the pages joined); `run` makes it a fresh scan.
  const [scan, setScan] = useState<{
    kind: "site" | "pages";
    key: string;
    run: number;
  } | null>(null);

  // What the field holds is read once typing pauses, not on every key.
  const settledText = useDebounce(text, KNOWLEDGE_URL_INPUT_DELAY_MS);
  const parsed = useMemo(() => parseUrlList(settledText), [settledText]);
  const problem = urlListProblem(parsed, pageCap);
  const kind: "none" | "site" | "pages" =
    problem || parsed.urls.length === 0
      ? "none"
      : parsed.urls.length === 1 && isSiteAddress(parsed.urls[0])
        ? "site"
        : "pages";
  // What the button would scan or check, once the field holds something valid.
  const scanKey = kind === "none" ? null : parsed.urls.join("\n");

  // Only pages from the current kind of input can stay ticked.
  useEffect(() => {
    if (kind === "none") onSelectedPageUrlsChange([]);
    // Only a change in what the field holds matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const typing = text !== settledText;
  // Nothing is scanned or checked until the button is pressed.
  const started = Boolean(
    scan && !typing && scan.kind === kind && scan.key === scanKey,
  );

  // The field (a website, or page links) is locked while it is being scanned or
  // checked and once its pages are listed, so the list can't be left showing
  // another address's pages. Only "Change" unlocks it; a failed scan does too,
  // so the address can be fixed.
  const {
    DiscoverWebsiteUrlsIsLoading: scanning,
    DiscoverWebsiteUrlsIsSuccess: scanned,
    DiscoverWebsiteUrlsIsError: scanFailed,
    DiscoverWebsiteUrlsListData: discoveredPages,
  } = useAppSelector(
    (state) => state.GetKnowledgeRagReducer.DiscoverWebsiteUrlsState,
  );

  // A page whose address matches knowledge categories starts out filed under
  // them. A page the user has already set (even to none) is left as it is.
  useEffect(() => {
    const unset = discoveredPages.filter(
      (page) =>
        page.categoryIds.length > 0 && pageCategories[page.url] === undefined,
    );
    if (unset.length === 0) return;
    onPageCategoriesChange({
      ...pageCategories,
      ...Object.fromEntries(unset.map((page) => [page.url, page.categoryIds])),
    });
  }, [discoveredPages, pageCategories, onPageCategoriesChange]);
  const locked = started && !scanFailed;

  const changeAddress = () => {
    // The pages ticked came from the address being left.
    onSelectedPageUrlsChange([]);
    setScan(null);
  };

  // The categories field of each page that can be added, ticked or not.
  const renderCategories = (page: DiscoveredPage) => (
    <KnowledgeCategoriesField
      compact
      required
      invalid={
        showErrors &&
        selectedPageUrls.includes(page.url) &&
        (pageCategories[page.url] ?? []).length === 0
      }
      options={categoryOptions}
      isLoading={categoriesLoading}
      value={pageCategories[page.url] ?? []}
      onChange={(categories) =>
        onPageCategoriesChange({ ...pageCategories, [page.url]: categories })
      }
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2">
        <label htmlFor="website-address" className="text-sm font-semibold">
          Website Or Page Links
        </label>
        <Textarea
          id="website-address"
          className="max-h-48 min-h-16 resize-y"
          placeholder={`${storeUrl || "https://store.com"} to scan a website\nor paste up to ${pageCap} page links, one per line`}
          autoComplete="off"
          spellCheck={false}
          value={text}
          disabled={locked}
          // Addresses never hold a space: typing one does nothing, and spaces
          // in pasted text start a new line. Several addresses are one per line.
          onKeyDown={(event) => {
            if (event.key === " ") event.preventDefault();
          }}
          onPaste={(event) => {
            event.preventDefault();
            const field = event.currentTarget;
            const pasted = spacesToNewLines(
              event.clipboardData.getData("text"),
            );
            setText(
              stripUrlSpaces(
                field.value.slice(0, field.selectionStart) +
                  pasted +
                  field.value.slice(field.selectionEnd),
              ),
            );
            setScan(null);
          }}
          onChange={(event) => {
            setText(stripUrlSpaces(event.target.value));
            // A scan belongs to the address it was run for.
            setScan(null);
          }}
          aria-invalid={Boolean(problem) && !typing}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 flex-1 basis-60 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Find Pages</span>{" "}
            reads a website (https://store.com) and lists its help and policy
            pages, such as shipping, returns, payment, privacy, terms, FAQ,
            contact and about. To add any other page, paste its link instead (up
            to {pageCap}, one per line); each is checked when you press Next.
          </p>
          <div className="flex items-center gap-1">
            {storeUrl && !text.trim() && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-primary"
                onClick={() => setText(storeUrl)}
              >
                Use My Store
              </Button>
            )}
            {locked && scanned && !scanning && (
              <Button type="button" variant="outline" onClick={changeAddress}>
                <IconPencil className="size-4" />
                Change
              </Button>
            )}
            {/* Once it has started, its own list takes over. */}
            {kind !== "none" && scanKey && !typing && !started && (
              <Button
                type="button"
                variant="outline"
                disabled={!storeCode}
                onClick={() => setScan({ kind, key: scanKey, run: Date.now() })}
              >
                {kind === "site" ? (
                  <>
                    <IconWorldSearch className="size-4" />
                    Find Pages
                  </>
                ) : (
                  <>
                    Next
                    <IconArrowRight className="size-4" />
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
        {problem && !typing && (
          <p role="alert" className="text-xs text-destructive">
            {problem}
          </p>
        )}
      </section>

      {started && scan && (
        <WebsiteUrlDiscovery
          key={scan.run}
          storeCode={storeCode}
          {...(scan.kind === "site"
            ? { websiteUrl: parsed.urls[0] }
            : { pageUrls: parsed.urls })}
          selectedUrls={selectedPageUrls}
          onSelectedUrlsChange={onSelectedPageUrlsChange}
          maxSelection={scan.kind === "site" ? siteCap : pageCap}
          renderPageExtra={renderCategories}
          listError={error}
        />
      )}

      {error && !(started && scan) && (
        <p data-form-error className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** The documents step: the drop area and the files chosen so far, each with
 * the categories it is filed under. */
function DocumentsContent({
  documents,
  onDocumentsChange,
  rowStatus,
  summary,
  categoryOptions,
  categoriesLoading,
  serverErrors,
  showErrors,
  error,
}: {
  documents: DocumentRow[];
  onDocumentsChange: (next: DocumentRow[]) => void;
  /** How each file stands once an upload has run or is running. */
  rowStatus: (RowStatus | undefined)[];
  /** A note above the files, e.g. how the last upload went. */
  summary?: React.ReactNode;
  categoryOptions: KnowledgeCategoryOption[];
  categoriesLoading: boolean;
  serverErrors: ServerErrors;
  /** "Add" was pressed, so a file without a category shows red. */
  showErrors: boolean;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {summary}
      {error && (
        <p data-form-error className="text-xs text-destructive">
          {error}
        </p>
      )}
      <MultiFileUploadDropzone
        rowStatus={rowStatus}
        files={documents.map((row) => row.file)}
        onFilesSelected={(selected) =>
          onDocumentsChange(
            [
              ...documents,
              ...selected.map((file) => ({
                localId: randomId(),
                file,
                categories: [],
              })),
            ].slice(0, KNOWLEDGE_FILE_CAP),
          )
        }
        onRemoveFile={(index) =>
          onDocumentsChange(documents.filter((_, i) => i !== index))
        }
        renderFileExtra={(_, index) => (
          <KnowledgeCategoriesField
            compact
            required
            invalid={
              showErrors && (documents[index]?.categories ?? []).length === 0
            }
            options={categoryOptions}
            isLoading={categoriesLoading}
            value={documents[index]?.categories ?? []}
            onChange={(categories) =>
              onDocumentsChange(
                documents.map((row, i) =>
                  i === index ? { ...row, categories } : row,
                ),
              )
            }
          />
        )}
        errors={documents.map((row) =>
          serverErrors[row.localId]
            ? firstErrorMessage(serverErrors[row.localId])
            : undefined,
        )}
        maxFiles={KNOWLEDGE_FILE_CAP}
        maxFileSizeBytes={KNOWLEDGE_FILE_MAX_SIZE_BYTES}
      />
    </div>
  );
}

/** The questions step: one table of questions and answers, typed in or
 * imported from a CSV file. */
function FaqContent({
  rows,
  onRowsChange,
  view,
  onViewChange,
  categories,
  onCategoriesChange,
  categoryOptions,
  categoriesLoading,
  showErrors,
  serverErrors,
  onServerErrorsChange,
  error,
}: {
  rows: FaqRow[];
  onRowsChange: (next: FaqRow[]) => void;
  view: "write" | "import";
  onViewChange: (next: "write" | "import") => void;
  /** The categories a question without its own is filed under. */
  categories: number[];
  onCategoriesChange: (next: number[]) => void;
  categoryOptions: KnowledgeCategoryOption[];
  categoriesLoading: boolean;
  showErrors: boolean;
  serverErrors: ServerErrors;
  onServerErrorsChange: (next: ServerErrors) => void;
  error?: string;
}) {
  // What the last import said, e.g. that a category wasn't found.
  const [importNote, setImportNote] = useState<string | null>(null);
  // Rows whose field was left or that were imported, so their problems show
  // before "Add" is pressed.
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const touch = (...localIds: string[]) =>
    setTouched((current) => new Set([...current, ...localIds]));

  const filled = rows.filter((row) => !isBlankFaqRow(row));
  const room = Math.max(0, KNOWLEDGE_FAQ_CAP - filled.length);

  const update = (localId: string, patch: Partial<FaqRow>) => {
    const next = rows.map((row) =>
      row.localId === localId ? { ...row, ...patch } : row,
    );
    onRowsChange(next);
    // The row changed, so what the server said about it no longer applies.
    // Nor does a "same question" error on its twin, if it no longer has one.
    const others = Object.fromEntries(
      Object.entries(serverErrors).filter(([id]) => id !== localId),
    );
    const remaining = dropStaleDuplicateErrors(next, others);
    if (serverErrors[localId] || remaining !== others) {
      onServerErrorsChange(remaining);
    }
  };

  const remove = (localId: string) => {
    const next = rows.filter((row) => row.localId !== localId);
    const kept = next.length > 0 ? next : [emptyFaqRow()];
    onRowsChange(kept);
    // The deleted row's errors go with it, and so does a "same question" error
    // on the row that was its twin.
    const stillThere = Object.fromEntries(
      Object.entries(serverErrors).filter(([id]) =>
        kept.some((row) => row.localId === id),
      ),
    );
    onServerErrorsChange(dropStaleDuplicateErrors(kept, stillThere));
  };

  // What was read goes after the questions already there; a lone empty row
  // makes way for it.
  const handleImported = (outcome: FaqImportOutcome, fileName: string) => {
    onRowsChange([...filled, ...outcome.rows]);
    touch(...outcome.rows.map((row) => row.localId));
    const unknown = outcome.rows.filter((row) => row.unknownCategory).length;
    setImportNote(
      [
        `${plural(outcome.rows.length, "question")} read from ${fileName}.`,
        unknown > 0
          ? `${plural(unknown, "question has", "questions have")} a category we don't have. Pick one for each.`
          : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
  };

  // Each tab starts clean: what was typed or imported in one is cleared when
  // the other is opened.
  const switchView = (next: "write" | "import") => {
    if (next === view) return;
    onViewChange(next);
    onRowsChange([emptyFaqRow()]);
    onServerErrorsChange({});
    setTouched(new Set());
    setImportNote(null);
  };

  const needsDefaultCategory = rows.some(
    (row) =>
      row.question.trim() && row.answer.trim() && row.categories.length === 0,
  );
  const showTable = view === "write" || filled.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        value={view}
        onValueChange={(next) => switchView(next as "write" | "import")}
      >
        <TabsList>
          <TabsTrigger value="write">Write Them</TabsTrigger>
          <TabsTrigger value="import">Import CSV</TabsTrigger>
        </TabsList>
      </Tabs>

      <KnowledgeCategoriesField
        required
        label="Default Category"
        invalid={showErrors && categories.length === 0 && needsDefaultCategory}
        options={categoryOptions}
        isLoading={categoriesLoading}
        value={categories}
        onChange={onCategoriesChange}
        hint="Used for every question below that doesn't have its own category."
      />

      {view === "import" && importNote && (
        <p
          role="status"
          className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
        >
          {importNote}
        </p>
      )}

      {view === "import" && !showTable && (
        <FaqImportStart
          room={room}
          options={categoryOptions}
          categoriesLoading={categoriesLoading}
          onRows={handleImported}
        />
      )}

      {showTable && (
        <>
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {filled.length} of {KNOWLEDGE_FAQ_CAP} questions. You can add up
              to {KNOWLEDGE_FAQ_CAP} at a time.
            </span>
          </div>
          <FaqTable
            rows={view === "write" ? rows : filled}
            onUpdate={update}
            onRemove={remove}
            categoryOptions={categoryOptions}
            categoriesLoading={categoriesLoading}
            defaultCategories={categories}
            serverErrors={serverErrors}
            showErrors={showErrors}
            touched={touched}
            onTouch={(localId) => touch(localId)}
          />
        </>
      )}

      {view === "write" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          disabled={rows.length >= KNOWLEDGE_FAQ_CAP}
          onClick={() => onRowsChange([...rows, emptyFaqRow()])}
        >
          <IconPlus className="size-4" />
          Add Another Question
        </Button>
      )}
      {error && (
        <p data-form-error className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
