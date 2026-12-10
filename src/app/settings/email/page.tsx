import { Suspense } from "react";

import SettingsEmail from "@/clients/settings-email";
import { AreaSubPage } from "@/components/custom/area-sub-page";
import { PlanGate } from "@/components/custom/plan-gate";
import { areaSectionMetadata } from "@/lib/nav-areas";

const HREF = "/settings/email";

export const metadata = areaSectionMetadata(HREF);

export default function Page() {
  return (
    <PlanGate feature="email_channel">
      <AreaSubPage href={HREF}>
        <Suspense fallback={null}>
          <SettingsEmail />
        </Suspense>
      </AreaSubPage>
    </PlanGate>
  );
}
