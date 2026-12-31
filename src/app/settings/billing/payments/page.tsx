import { AccessGate } from "@/components/custom/access-gate";
import PaymentHistoryClient from "@/clients/payment-history";
import { areaSectionMetadata, findAreaSection } from "@/lib/nav-areas";

const HREF = "/settings/billing/payments";

export const metadata = areaSectionMetadata(HREF);

export default function Page() {
  const { section } = findAreaSection(HREF)!;
  // Owner-only, like the billing APIs.
  return (
    <AccessGate>
      <PaymentHistoryClient
        title={section.title}
        description={section.pageDescription ?? section.description}
      />
    </AccessGate>
  );
}
