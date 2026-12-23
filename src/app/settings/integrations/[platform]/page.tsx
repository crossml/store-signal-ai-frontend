import StoreIntegrationDetail from "@/components/custom/store-integration-detail";
import { areaSectionMetadata } from "@/lib/nav-areas";

export const metadata = areaSectionMetadata("/settings/integrations");

export default async function Page({
  params,
}: {
  params: Promise<{ platform: string }>;
}) {
  const { platform } = await params;

  return <StoreIntegrationDetail slug={platform} />;
}
