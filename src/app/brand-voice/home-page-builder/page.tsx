import HomePageBuilder from "@/clients/home-page-builder";
import { AreaSubPage } from "@/components/custom/area-sub-page";
import { areaSectionMetadata } from "@/lib/nav-areas";

const HREF = "/brand-voice/home-page-builder";

export const metadata = areaSectionMetadata(HREF);

export default function Page() {
  return (
    <AreaSubPage href={HREF}>
      <HomePageBuilder />
    </AreaSubPage>
  );
}
