import { Suspense } from "react";
import { notFound } from "next/navigation";

import OrderDetail from "@/clients/order-detail";
import { readRouteId } from "@/lib/id-cipher";

export const metadata = {
  title: "Order",
};

export default async function Page({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const id = readRouteId(orderId);
  if (!id) notFound();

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
