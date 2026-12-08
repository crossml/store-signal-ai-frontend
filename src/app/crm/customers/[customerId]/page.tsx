import { Suspense } from "react";
import { notFound } from "next/navigation";

import CustomerDetail from "@/clients/customer-detail";
import { readRouteId } from "@/lib/id-cipher";

export const metadata = {
  title: "Customer",
};

export default async function Page({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  const id = readRouteId(customerId);
  if (!id) notFound();

  // No SubPageShell here: its heading would sit directly above the
  // customer's name, which is the real heading of this page.
  return (
    <div className="flex flex-col gap-6 p-4">
      <Suspense fallback={null}>
        <CustomerDetail customerId={id} />
      </Suspense>
    </div>
  );
}
