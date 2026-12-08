import SettingsProductFaq from "@/clients/settings-product-faq";
import { AreaSubPage } from "@/components/custom/area-sub-page";
import { areaSectionMetadata } from "@/lib/nav-areas";

const HREF = "/settings/product-faq";

export const metadata = areaSectionMetadata(HREF);

export default function Page() {
  return (
    <AreaSubPage href={HREF}>
      <SettingsProductFaq />
    </AreaSubPage>
  );
}
