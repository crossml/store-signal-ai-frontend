import { Suspense } from "react";
import { notFound } from "next/navigation";

import CustomerDetail from "@/clients/customer-detail";
import { generatePageMetadata } from "@/lib/generate-page-metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;

  return generatePageMetadata({ type: "customer", id: customerId });
}

export default async function Page({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  const id = Number(customerId);
  if (!Number.isInteger(id) || id <= 0) notFound();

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
