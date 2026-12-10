import { AccessGate } from "@/components/custom/access-gate";
import PaymentHistoryClient from "@/clients/payment-history";

export const metadata = {
  title: "Payment History",
};

export default function Page() {
  // Owner-only, like the billing APIs.
  return (
    <AccessGate>
      <PaymentHistoryClient
        title="Payment History"
        description="Every payment on your account, with invoices and retries."
      />
    </AccessGate>
  );
}
