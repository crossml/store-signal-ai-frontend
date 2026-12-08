import { IconMessageCircle, IconPhoto, IconSend2 } from "@tabler/icons-react";

import { PRODUCT_FAQ_PREVIEW_QUESTIONS } from "@/lib/config";

/**
 * A picture of a product page with the questions block on it. The block copies
 * the widget's default look (its faq.css), so the colours are fixed: a store's
 * page does not follow this dashboard's theme. It is not interactive. With the
 * setting off the block is left out, as on the store.
 *
 * Columns follow the preview's own width (container query), not the window's,
 * so it also fits when a sidebar leaves little room.
 */
export default function ProductFaqPreview({
  showQuestions,
}: {
  showQuestions: boolean;
}) {
  return (
    <div
      role="img"
      aria-label={
        showQuestions
          ? "Example of a product page with questions under the Add to cart button"
          : "Example of a product page without questions"
      }
      className="@container mx-auto w-full max-w-3xl overflow-hidden rounded-xl border bg-white text-[#161616] shadow-lg select-none"
    >
      <div className="flex gap-1.5 border-b border-[#dcdcdf] bg-[#f4f4f5] px-3 py-2">
        <span className="size-2.5 rounded-full bg-[#dcdcdf]" />
        <span className="size-2.5 rounded-full bg-[#dcdcdf]" />
        <span className="size-2.5 rounded-full bg-[#dcdcdf]" />
      </div>
      <div className="grid gap-5 p-4 @md:grid-cols-[2fr_3fr] @md:items-start @xl:p-6">
        <div className="flex aspect-video items-center justify-center rounded-md bg-[#f4f4f5] text-[#6b6b73] @md:aspect-square">
          <IconPhoto className="size-8" />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <p className="text-lg font-semibold">Your Product</p>
            <p className="text-sm text-[#6b6b73]">Price and options</p>
          </div>
          <div className="rounded-full bg-[#111111] py-2 text-center text-sm font-semibold text-white">
            Add to cart
          </div>
          {showQuestions && (
            <div className="flex flex-col gap-3.5 border-t border-[#dcdcdf] pt-5">
              <p className="flex items-center gap-2 text-base font-semibold">
                <IconMessageCircle className="size-4.5 shrink-0 text-[#6b6b73]" />
                Questions about this product?
              </p>
              <ul className="flex flex-wrap gap-2">
                {PRODUCT_FAQ_PREVIEW_QUESTIONS.map((question) => (
                  <li
                    key={question}
                    className="rounded-full bg-[#f4f4f5] px-3.5 py-2 text-sm leading-tight"
                  >
                    {question}
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-2 rounded-full border border-[#dcdcdf] py-1 pr-1 pl-4">
                <span className="min-w-0 flex-1 truncate text-sm text-[#6b6b73]">
                  Or type your own question…
                </span>
                <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#f4f4f5] px-4 py-2 text-sm font-semibold text-[#6b6b73]">
                  Ask
                  <IconSend2 className="size-3.5" />
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
