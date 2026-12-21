/** The product's name as customers see it: one word, in every tab title and in copy. */
export const PRODUCT_NAME = "Storesignal";

/**
 * A browser tab title, "<page> | Storesignal".
 *
 * The root layout's title template adds the suffix to every page below it,
 * but Next.js does not apply a layout's template to the page in its own
 * segment, so "/" (the Dashboard) sets its full title with this instead.
 */
export function tabTitle(page: string) {
  return `${page} | ${PRODUCT_NAME}`;
}
