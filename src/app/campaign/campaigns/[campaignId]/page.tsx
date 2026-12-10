import { notFound } from "next/navigation";

import CampaignDetail from "@/clients/campaign-detail";
import { readRouteId } from "@/lib/id-cipher";

export const metadata = {
  title: "Campaign",
};

export default async function Page({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  const id = readRouteId(campaignId);
  if (!id) notFound();
  return <CampaignDetail campaignId={id} />;
}
