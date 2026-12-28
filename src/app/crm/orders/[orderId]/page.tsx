import { Suspense } from "react";
import { notFound } from "next/navigation";

import OrderDetail from "@/clients/order-detail";
import { generatePageMetadata } from "@/lib/generate-page-metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;

  return generatePageMetadata({
    type: "order",
    id: orderId,
  });
}

export default async function Page({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const id = Number(orderId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  // No SubPageShell: its heading would sit directly above the order's own
  // number, which is the real heading of this page.
  return (
    <div className="flex flex-col gap-6 p-4">
      <Suspense fallback={null}>
        <OrderDetail orderId={id} />
      </Suspense>
    </div>
  );
}
