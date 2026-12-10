import { notFound } from "next/navigation";
import SegmentCreate from "@/clients/segment-create";
import { readRouteId } from "@/lib/id-cipher";

export const metadata = {
  title: "Edit Segment",
};

export default async function Page({
  params,
}: {
  params: Promise<{ segmentId: string }>;
}) {
  const { segmentId } = await params;
  if (!readRouteId(segmentId)) notFound();
  return <SegmentCreate segmentId={segmentId} />;
}
