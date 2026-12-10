import { gfmTableFromMarkdown } from "mdast-util-gfm-table";
import { gfmTable } from "micromark-extension-gfm-table";
import type { Processor } from "unified";
// Types only: registers the extension lists on unified's Data (as remark-gfm does).
import type {} from "remark-parse";

/**
 * A remark plugin for Markdown tables only. Full remark-gfm would also turn
 * bare emails and URLs into links, which an AI reply never showed before.
 */
export function remarkTables(this: Processor) {
  const data = this.data();
  (data.micromarkExtensions ??= []).push(gfmTable());
  (data.fromMarkdownExtensions ??= []).push(gfmTableFromMarkdown());
}
