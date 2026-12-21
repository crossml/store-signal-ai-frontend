"use client";

import { useRef, useState } from "react";
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconTrash,
  IconUpload,
} from "@tabler/icons-react";

import {
  KnowledgeCategoryPicker,
  type KnowledgeCategoryOption,
} from "@/components/custom/knowledge/knowledge-category-picker";
import { FAQ_ANSWER_MAX_LENGTH } from "@/components/custom/knowledge/knowledge-meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  KNOWLEDGE_FAQ_CAP,
  KNOWLEDGE_FAQ_IMPORT_MAX_BYTES,
} from "@/lib/config";
import {
  buildSampleCsv,
  FAQ_IMPORT_NOT_TEXT,
  matchCategoryNames,
  parseFaqText,
} from "@/lib/faq-csv";
import {
  FAQ_QUESTION_MAX_LENGTH,
  faqAnswerProblem,
  faqQuestionProblem,
  normalizeQuestion,
} from "@/lib/faq-validation";
import { extractErrorMessage } from "@/lib/form-errors";
import { cn, randomId } from "@/lib/utils";

/** One question and answer on the Add Knowledge screen. */
export type FaqRow = {
  localId: string;
  question: string;
  answer: string;
  /** The categories this question alone is filed under; none means it takes
   * the screen's default ones. */
  categories: number[];
  /** A category name an imported file gave that doesn't exist. The question
   * can't be added until another category is picked. */
  unknownCategory: string | null;
};

export const emptyFaqRow = (): FaqRow => ({
  localId: randomId(),
  question: "",
  answer: "",
  categories: [],
  unknownCategory: null,
});

/** A row nothing has been typed or imported into. */
export const isBlankFaqRow = (row: FaqRow) =>
  !row.question.trim() && !row.answer.trim();

/** The server's errors for the last add, by the id of the row each belongs to. */
type RowErrors = Record<string, Record<string, unknown>>;

/** The result of reading a file. */
export type FaqImportOutcome = {
  rows: FaqRow[];
  /** Why the file was refused, when it was. */
  problem?: string;
};

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * Turns the text of a CSV file into rows. The whole thing is refused when it can't be what was meant: columns that aren't
 * questions and answers, more rows than fit, or no row that is a real question
 * with an answer.
 */
export function readFaqRows(
  text: string,
  { room, options }: { room: number; options: KnowledgeCategoryOption[] },
): FaqImportOutcome {
  const parsed = parseFaqText(text);
  if (parsed.problem) return { rows: [], problem: parsed.problem };

  if (parsed.rows.length > room) {
    return {
      rows: [],
      problem:
        room === 0
          ? `You already have ${KNOWLEDGE_FAQ_CAP} questions here, the most that can be added at a time. Add these first, then import more.`
          : room === KNOWLEDGE_FAQ_CAP
            ? `This file has ${plural(parsed.rows.length, "question")}. You can add up to ${KNOWLEDGE_FAQ_CAP} questions at a time. Split it into smaller files.`
            : `This file has ${plural(parsed.rows.length, "question")}, but only ${plural(room, "more question")} can be added right now (${KNOWLEDGE_FAQ_CAP} at a time at most). Split it into smaller files.`,
    };
  }

  const rows = parsed.rows.map<FaqRow>((entry) => {
    const { ids, unknown } = matchCategoryNames(entry.categoryNames, options);
    return {
      localId: randomId(),
      question: entry.question,
      answer: entry.answer,
      categories: ids,
      unknownCategory:
        ids.length === 0 && unknown.length > 0 ? unknown[0] : null,
    };
  });

  // Rows that are all wrong are the wrong file, not rows to fix one by one.
  const readable = rows.filter(
    (row) => !faqQuestionProblem(row.question) && !faqAnswerProblem(row.answer),
  );
  if (readable.length === 0) {
    return {
      rows: [],
      problem:
        "None of the rows look like a real question with an answer. Check that the question is in the first column and the answer in the second.",
    };
  }
  return { rows };
}

/** Where a CSV file is chosen or dropped. */
export function FaqImportStart({
  room,
  options,
  categoriesLoading,
  onRows,
}: {
  /** How many more questions the screen can take. */
  room: number;
  options: KnowledgeCategoryOption[];
  categoriesLoading: boolean;
  onRows: (outcome: FaqImportOutcome, fileName: string) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const usable = options.filter((option) => option.isActive);

  const handleText = (text: string, fileName: string) => {
    const outcome = readFaqRows(text, { room, options });
    setProblem(outcome.problem ?? null);
    if (!outcome.problem) onRows(outcome, fileName);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      setProblem(
        `“${file.name}” isn't a CSV file. Save your sheet as CSV (comma separated) and try again.`,
      );
      return;
    }
    if (file.size > KNOWLEDGE_FAQ_IMPORT_MAX_BYTES) {
      setProblem(
        `This file is too big. It can be up to ${KNOWLEDGE_FAQ_IMPORT_MAX_BYTES / 1024 / 1024} MB.`,
      );
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setProblem(FAQ_IMPORT_NOT_TEXT);
      return;
    }
    handleText(text, file.name);
  };

  const downloadSample = () => {
    const url = URL.createObjectURL(
      new Blob([buildSampleCsv(usable.map((option) => option.name))], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "sample-faqs.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyName = async (name: string) => {
    try {
      await navigator.clipboard.writeText(name);
      setCopied(name);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      // Copying isn't allowed here; the name is on screen to be typed.
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void handleFile(event.dataTransfer.files[0]);
        }}
        className={cn(
          "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors",
          dragging && "border-primary bg-primary/5",
        )}
      >
        <IconUpload className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-sm font-semibold">Drop your CSV file here</p>
        <p className="max-w-md text-xs text-muted-foreground">
          The first row names the columns: <b>question</b>, <b>answer</b> and{" "}
          <b>category</b> (optional). Up to {KNOWLEDGE_FAQ_CAP} questions at a
          time.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => fileInput.current?.click()}
          >
            Choose CSV File
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={downloadSample}
          >
            <IconDownload className="size-4" />
            Download Sample CSV
          </Button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.tsv,.txt,text/csv"
          className="hidden"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            // The same file can then be chosen again after a fix.
            event.target.value = "";
          }}
        />
      </div>

      <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/30 p-3">
        <p className="text-xs font-medium">
          Categories you can use in the category column
        </p>
        <p className="text-xs text-muted-foreground">
          Write a name exactly as it is here. Click a name to copy it. Put two
          in one cell with a semicolon, like{" "}
          <code className="rounded bg-muted px-1">
            Exchanges; Returns and refunds
          </code>
          . Leave it empty to use the Default Category.
        </p>
        {categoriesLoading ? (
          <p className="text-xs text-muted-foreground">Loading categories…</p>
        ) : usable.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No categories to show yet.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {usable.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => void copyName(option.name)}
                  className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
                >
                  {copied === option.name ? (
                    <IconCheck className="size-3 text-emerald-600" />
                  ) : (
                    <IconCopy className="size-3 text-muted-foreground" />
                  )}
                  {option.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {problem && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
        >
          {problem}
        </p>
      )}
    </div>
  );
}

/**
 * For each row, the index of the earlier row with the same question, or
 * undefined when it is the first of its question (or has none).
 */
export function repeatedQuestionOf(rows: FaqRow[]): (number | undefined)[] {
  const firstSeen = new Map<string, number>();
  return rows.map((row, index) => {
    const key = normalizeQuestion(row.question);
    if (!key) return undefined;
    const first = firstSeen.get(key);
    if (first === undefined) {
      firstSeen.set(key, index);
      return undefined;
    }
    return first;
  });
}

/** What is wrong with a question, its answer and its category, if anything. */
function rowProblems(
  row: FaqRow,
  serverError: Record<string, unknown> | null,
  defaultCategories: number[],
  sameAs: number | undefined,
) {
  return {
    questionError:
      faqQuestionProblem(row.question) ??
      (sameAs !== undefined
        ? `Same question as row ${sameAs + 1}.`
        : undefined) ??
      extractErrorMessage(serverError?.question) ??
      undefined,
    answerError:
      faqAnswerProblem(row.answer) ??
      extractErrorMessage(serverError?.answer) ??
      undefined,
    categoryError: row.unknownCategory
      ? `“${row.unknownCategory}” isn't a category.`
      : row.categories.length === 0 && defaultCategories.length === 0
        ? "Choose a category."
        : (extractErrorMessage(serverError?.knowledge_categories) ?? undefined),
  };
}

/** A typed or imported row with anything wrong in it. */
function rowNeedsFixing(
  row: FaqRow,
  problems: ReturnType<typeof rowProblems>,
): boolean {
  return (
    !isBlankFaqRow(row) &&
    Boolean(
      problems.questionError || problems.answerError || problems.categoryError,
    )
  );
}

/**
 * The rows that can't be added as they are: filled in, with a problem the
 * table marks (a bad question or answer, a repeat, a missing or unknown
 * category, or something the server refused).
 */
export function faqRowsToFix(
  rows: FaqRow[],
  serverErrors: RowErrors,
  defaultCategories: number[],
): FaqRow[] {
  const sameAs = repeatedQuestionOf(rows);
  return rows.filter((row, index) =>
    rowNeedsFixing(
      row,
      rowProblems(
        row,
        serverErrors[row.localId] ?? null,
        defaultCategories,
        sameAs[index],
      ),
    ),
  );
}

/** The columns of the table, from the width at which it is one. */
const COLUMNS =
  "@3xl:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1.2fr)_12rem_4rem]";

/** "n / max" under a field that is close to its limit. */
function Counter({ length, max }: { length: number; max: number }) {
  if (length < max * 0.9) return null;
  return (
    <span
      className={cn(
        "text-xs text-muted-foreground",
        length >= max && "text-destructive",
      )}
    >
      {length.toLocaleString()} / {max.toLocaleString()}
    </span>
  );
}

/**
 * The questions as a table, typed in or imported, each one editable. Where
 * there is no room for columns (a phone or a tablet) every question is a card
 * with its fields one under the other.
 */
export function FaqTable({
  rows,
  onUpdate,
  onRemove,
  categoryOptions,
  categoriesLoading,
  defaultCategories,
  serverErrors,
  showErrors,
  touched,
  onTouch,
}: {
  rows: FaqRow[];
  onUpdate: (localId: string, patch: Partial<FaqRow>) => void;
  onRemove: (localId: string) => void;
  categoryOptions: KnowledgeCategoryOption[];
  categoriesLoading: boolean;
  /** The screen's default categories, which a row without its own takes. */
  defaultCategories: number[];
  serverErrors: RowErrors;
  /** After an add was tried, so every problem shows and the first one is
   * scrolled to. */
  showErrors: boolean;
  /** Rows whose problems show: ones left after typing, or read from a file. */
  touched: Set<string>;
  onTouch: (localId: string) => void;
}) {
  const sameAs = repeatedQuestionOf(rows);

  const problemsOf = (row: FaqRow, index: number) => {
    const problems = rowProblems(
      row,
      serverErrors[row.localId] ?? null,
      defaultCategories,
      sameAs[index],
    );
    return {
      ...problems,
      needsFixing: rowNeedsFixing(row, problems),
      // What a row says is wrong waits until it was left, or an add was tried.
      show:
        !isBlankFaqRow(row) &&
        (showErrors ||
          touched.has(row.localId) ||
          Boolean(serverErrors[row.localId])),
    };
  };

  const firstToFix = rows.find(
    (row, index) => problemsOf(row, index).needsFixing,
  )?.localId;

  return (
    <div className="@container overflow-hidden rounded-lg border">
      <div
        className={cn(
          "hidden gap-2 border-b bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground @3xl:grid",
          COLUMNS,
        )}
      >
        <span>#</span>
        <span>Question</span>
        <span>Answer</span>
        <span>Category</span>
        <span>Action</span>
      </div>
      {rows.map((row, index) => {
        const problems = problemsOf(row, index);
        const questionError = problems.show
          ? problems.questionError
          : undefined;
        const answerError = problems.show ? problems.answerError : undefined;
        const categoryError = problems.show
          ? problems.categoryError
          : undefined;

        const removeButton = (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove question ${index + 1}`}
            onClick={() => onRemove(row.localId)}
          >
            <IconTrash className="size-4" />
          </Button>
        );

        return (
          <div
            key={row.localId}
            data-form-error={
              showErrors && firstToFix === row.localId ? "" : undefined
            }
            className={cn(
              "grid gap-3 border-b p-3 last:border-b-0 @3xl:items-start @3xl:gap-2",
              COLUMNS,
              problems.needsFixing && problems.show && "bg-destructive/5",
            )}
          >
            <div className="flex items-center justify-between @3xl:hidden">
              <span className="text-xs font-medium text-muted-foreground">
                Question {index + 1}
              </span>
              {removeButton}
            </div>
            <span className="hidden pt-2 text-xs text-muted-foreground @3xl:block">
              {index + 1}
            </span>

            <div className="flex min-w-0 flex-col gap-1">
              <label
                htmlFor={`faq-question-${row.localId}`}
                className="text-xs font-medium @3xl:sr-only"
              >
                Customer Asks
              </label>
              <Input
                id={`faq-question-${row.localId}`}
                placeholder="e.g. Can I exchange a size after delivery?"
                autoComplete="off"
                maxLength={FAQ_QUESTION_MAX_LENGTH}
                aria-invalid={Boolean(questionError)}
                value={row.question}
                onChange={(event) =>
                  onUpdate(row.localId, { question: event.target.value })
                }
                onBlur={() => onTouch(row.localId)}
              />
              {questionError && (
                <p className="text-xs text-destructive">{questionError}</p>
              )}
              <Counter
                length={row.question.length}
                max={FAQ_QUESTION_MAX_LENGTH}
              />
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <label
                htmlFor={`faq-answer-${row.localId}`}
                className="text-xs font-medium @3xl:sr-only"
              >
                Your Answer
              </label>
              <Textarea
                id={`faq-answer-${row.localId}`}
                className="max-h-60 min-h-20 resize-y @3xl:min-h-9"
                placeholder="Write it the way you'd reply to a customer."
                maxLength={FAQ_ANSWER_MAX_LENGTH}
                aria-invalid={Boolean(answerError)}
                value={row.answer}
                onChange={(event) =>
                  onUpdate(row.localId, { answer: event.target.value })
                }
                onBlur={() => onTouch(row.localId)}
              />
              {answerError && (
                <p className="text-xs text-destructive">{answerError}</p>
              )}
              <Counter length={row.answer.length} max={FAQ_ANSWER_MAX_LENGTH} />
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium @3xl:sr-only">Category</span>
              <KnowledgeCategoryPicker
                options={categoryOptions}
                isLoading={categoriesLoading}
                value={row.categories}
                invalid={Boolean(categoryError)}
                placeholder={
                  defaultCategories.length > 0
                    ? "Same as default"
                    : "Choose categories"
                }
                onChange={(next) =>
                  onUpdate(row.localId, {
                    categories: next,
                    unknownCategory: null,
                  })
                }
              />
              {categoryError && (
                <p className="text-xs text-destructive">
                  {categoryError}
                  {row.unknownCategory && defaultCategories.length > 0 && (
                    <>
                      {" "}
                      <button
                        type="button"
                        className="font-medium underline"
                        onClick={() =>
                          onUpdate(row.localId, { unknownCategory: null })
                        }
                      >
                        Use the default
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>

            <div className="hidden pt-1 @3xl:block">{removeButton}</div>
          </div>
        );
      })}
    </div>
  );
}
