import { notFound } from "next/navigation";
import CampaignCreate from "@/clients/campaign-create";
import { readRouteId } from "@/lib/id-cipher";

export const metadata = {
  title: "Edit Campaign",
};

export default async function Page({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  if (!readRouteId(campaignId)) notFound();
  return <CampaignCreate campaignId={campaignId} />;
}
