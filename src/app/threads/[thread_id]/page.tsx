import ThreadDetail from "@/clients/thread-detail";
import { generatePageMetadata } from "@/lib/generate-page-metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ thread_id: string }>;
}) {
  const { thread_id } = await params;
  return generatePageMetadata({ type: "thread", id: thread_id });
}

export default async function Page({
  params,
}: {
  params: Promise<{ thread_id: string }>;
}) {
  const { thread_id } = await params;
  return <ThreadDetail threadId={thread_id} />;
}
