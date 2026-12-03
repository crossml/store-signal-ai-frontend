import CampaignDetail from "@/clients/campaign-detail";

export const metadata = {
  title: "Campaign",
};

export default async function Page({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  // proxy.ts lets only a valid id token reach this page
  // (lib/encryption-middleware).
  return <CampaignDetail campaignId={campaignId} />;
}
