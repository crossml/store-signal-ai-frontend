"use client";

import { Suspense } from "react";

import { AuthShell } from "@/components/custom/auth-shell";
import { LoginForm } from "@/components/custom/login-form";
import { ShopifyInstallNotice } from "@/components/custom/shopify-install-notice";

export default function Login() {
  return (
    <AuthShell>
      {/* Install from Shopify while logged out: a setup screen while it
          runs, then says what happened above the form. It reads the URL's
          query, hence the Suspense boundary. */}
      <Suspense fallback={null}>
        <ShopifyInstallNotice>
          <LoginForm />
        </ShopifyInstallNotice>
      </Suspense>
    </AuthShell>
  );
}
