/**
 * Reads questions and answers out of a CSV file for the Add Knowledge screen.
 *
 * The columns are `question`, `answer` and, optionally, `category`, named in the
 * first row, in any order.
 */

export type ParsedFaq = {
  question: string;
  answer: string;
  /** The category names written in the row (several are split by `;` or `|`). */
  categoryNames: string[];
};

export type FaqImport = {
  rows: ParsedFaq[];
  /** Why nothing could be read, when that is so. */
  problem?: string;
};

/** What a text with no rows or columns in it says. */
export const FAQ_IMPORT_EMPTY =
  "We couldn't find any rows. Each row needs a question and an answer.";
/** A file given in a spreadsheet's own format is not text we can read. */
export const FAQ_IMPORT_NOT_TEXT =
  "This doesn't look like a CSV file. Save it as CSV (comma separated) and try again.";

/** A cell as a CSV holds it: in quotes, with any quote inside doubled. */
const csvCell = (text: string) => `"${text.replace(/"/g, '""')}"`;

/**
 * The sample file offered for download, filled in with names of categories the
 * store really has, so it can be edited and uploaded as it is.
 */
export function buildSampleCsv(categoryNames: string[]): string {
  const [first = "Returns and refunds", second = "Shipping and delivery"] =
    categoryNames;
  return [
    "question,answer,category",
    [
      csvCell("Can I return a used item?"),
      csvCell(
        "Only if it arrived damaged or defective. Tell us within 7 days of delivery.",
      ),
      csvCell(first),
    ].join(","),
    [
      csvCell("Do you ship to the UK?"),
      csvCell(
        "Yes. International shipping is a flat $25 per order and takes 8 to 14 business days.",
      ),
      csvCell(second),
    ].join(","),
    "",
  ].join("\r\n");
}

const QUESTION_HEADERS = ["question", "questions", "customer asks"];
const ANSWER_HEADERS = ["answer", "answers", "your answer"];
const CATEGORY_HEADERS = ["category", "categories"];

/** The character that separates the cells: comma, or semicolon (a CSV saved in
 * some regions), or tab (a TSV). */
function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  // A tab means a tab separated file, whose answers may well hold commas.
  if (firstLine.includes("\t")) return "\t";
  // Otherwise a comma, unless the line has more semicolons.
  const countOf = (delimiter: string) => firstLine.split(delimiter).length;
  return countOf(";") > countOf(",") ? ";" : ",";
}

/** Splits text into rows of cells, keeping the line breaks, commas and doubled
 * quotes that sit inside a quoted cell. */
export function splitDelimited(text: string, delimiter: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell === "") {
      quoted = true;
    } else if (char === delimiter) {
      record.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      record.push(cell);
      records.push(record);
      record = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  record.push(cell);
  records.push(record);
  return records;
}

const indexOfHeader = (header: string[], names: string[]) =>
  header.findIndex((cell) => names.includes(cell.trim().toLowerCase()));

/**
 * The questions in a text.
 *
 * @param text A CSV file's text.
 */
export function parseFaqText(text: string): FaqImport {
  // A byte order mark, which Excel puts at the start of a CSV, is not a cell.
  const clean = text.replace(/^\uFEFF/, "");
  // A file that isn't text (a real .xlsx is zipped) holds NUL characters.
  if (clean.includes("\u0000")) {
    return { rows: [], problem: FAQ_IMPORT_NOT_TEXT };
  }

  const records = splitDelimited(clean, detectDelimiter(clean)).filter(
    (record) => record.some((cell) => cell.trim() !== ""),
  );
  if (records.length === 0) {
    return { rows: [], problem: FAQ_IMPORT_EMPTY };
  }

  const questionAt = indexOfHeader(records[0], QUESTION_HEADERS);
  const answerAt = indexOfHeader(records[0], ANSWER_HEADERS);
  const hasHeader = questionAt >= 0 && answerAt >= 0;
  if (!hasHeader) {
    return {
      rows: [],
      problem: `The first row must name the columns "question" and "answer" (and "category", if you use one).`,
    };
  }
  const categoryAt = indexOfHeader(records[0], CATEGORY_HEADERS);
  const columns = [questionAt, answerAt];

  const body = records.slice(1);
  if (body.length === 0) {
    return { rows: [], problem: FAQ_IMPORT_EMPTY };
  }

  const rows = body.map<ParsedFaq>((record) => ({
    question: (record[columns[0]] ?? "").trim(),
    answer: (record[columns[1]] ?? "").trim(),
    categoryNames:
      categoryAt >= 0
        ? (record[categoryAt] ?? "")
            .split(/[;|]/)
            .map((name) => name.trim())
            .filter(Boolean)
        : [],
  }));
  return { rows };
}

/** A category name as it is compared: case, spacing and "&" vs "and" ignored. */
function normalizeCategoryName(name: string): string {
  return name.toLowerCase().replace(/&/g, " and ").replace(/\s+/g, " ").trim();
}

/**
 * Matches category names written in a file with the categories that exist.
 *
 * @returns The ids found, and the names that matched none.
 */
export function matchCategoryNames(
  names: string[],
  options: { id: string; name: string; isActive: boolean }[],
): { ids: number[]; unknown: string[] } {
  const byName = new Map(
    options
      .filter((option) => option.isActive)
      .map((option) => [normalizeCategoryName(option.name), Number(option.id)]),
  );
  const ids: number[] = [];
  const unknown: string[] = [];
  names.forEach((name) => {
    const id = byName.get(normalizeCategoryName(name));
    if (id === undefined) unknown.push(name);
    else if (!ids.includes(id)) ids.push(id);
  });
  return { ids, unknown };
}
