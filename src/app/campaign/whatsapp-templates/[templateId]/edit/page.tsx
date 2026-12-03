import WhatsAppTemplateCreate from "@/clients/whatsapp-template-create";

export const metadata = {
  title: "Edit WhatsApp Template",
};

export default async function Page({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const { templateId } = await params;
  // proxy.ts lets only a valid id token reach this page
  // (lib/encryption-middleware).

  // No AreaSubPage: same reasoning as the create page — this screen has its
  // own heading (with a back arrow to the templates list).
  return <WhatsAppTemplateCreate templateId={templateId} />;
}
