import AiDisclaimer from "@/clients/ai-disclaimer";
import { AreaSubPage } from "@/components/custom/area-sub-page";
import { areaSectionMetadata } from "@/lib/nav-areas";

const HREF = "/brand-voice/ai-disclaimer";
export const metadata = areaSectionMetadata(HREF);

export default function Page() {
  return (
    <AreaSubPage href={HREF}>
      <AiDisclaimer />
    </AreaSubPage>
  );
}
