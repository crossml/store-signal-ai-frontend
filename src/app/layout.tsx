import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "@/app/globals.css";
import { cn } from "@/lib/utils";
import { PRODUCT_NAME } from "@/lib/brand";
import { TooltipProvider } from "@/components/ui/tooltip";
import MainLayout from "@/app/main-layout";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/app/Sessionproviders";
import StoreProvider from "@/redux/store-provider";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    template: `%s | ${PRODUCT_NAME}`,
    default: PRODUCT_NAME,
  },
  description:
    "Store Signals AI Analytics is a master dashboard for all your store's analytics needs. It provides insights into sales, customer behavior, and inventory management, helping you make informed decisions to grow your business.",
};

// Every page is rendered per request, never prerendered. A prerendered page
// is cached by the CDN (CloudFront) for everyone, so the proxy's checks
// (logged out → /login, logged in → off the sign-in pages, onboarding,
// switched-off screens) would not run for it.
export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        geistSans.variable,
        geistMono.variable,
        "font-sans",
        inter.variable,
      )}
      data-scroll-behavior="smooth"
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        <Providers>
          <StoreProvider>
            <TooltipProvider>
              <MainLayout>{children}</MainLayout>
            </TooltipProvider>
            <Toaster theme="light" />
          </StoreProvider>
        </Providers>
      </body>
    </html>
  );
}
