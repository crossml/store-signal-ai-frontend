import { notFound } from "next/navigation";
import EmailTemplateForm from "@/clients/email-template-form";
import { readRouteId } from "@/lib/id-cipher";

export const metadata = {
  title: "Edit Email Template",
};

export default async function Page({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const { templateId } = await params;
  const id = readRouteId(templateId);
  if (!id) notFound();
  return <EmailTemplateForm templateId={id} />;
}
