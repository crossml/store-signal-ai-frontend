"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { IconArrowRight } from "@tabler/icons-react";

import {
  SHOPIFY_INSTALL_FROM_SETTINGS_KEY,
  SHOPIFY_OAUTH_PENDING_KEY,
  STORE_PLATFORMS,
} from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { GetShopifyInstallLink } from "@/redux/api-slice/onboarding-slice";
import { useAppDispatch } from "@/redux/hooks";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";

export function StoreSetupForm({
  redirectToSetting = false,
}: {
  /** Pass true when the form is opened from Settings → Stores, so the
   * connect returns the user there instead of the onboarding page. */
  redirectToSetting?: boolean;
}) {
  // Magento is commented out in STORE_PLATFORMS until its connect flow
  // ships, so Shopify is the only platform.
  const platform = STORE_PLATFORMS[0];
  const dispatch = useAppDispatch();
  // True from the click until the browser leaves for Shopify.
  const [opening, setOpening] = useState(false);

  // Back from Shopify restores this page from the back/forward cache with
  // the button still "Opening…": make it usable again.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setOpening(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const install = async () => {
    setOpening(true);
    // The backend builds Shopify's install page from the app's client id.
    const result = await dispatch(GetShopifyInstallLink());
    if (!GetShopifyInstallLink.fulfilled.match(result)) {
      setOpening(false);
      return;
    }
    // Full-page hop to Shopify to install the app. Shopify then opens our
    // app URL with a signed shop and ShopifyOauthReturn starts the connect.
    // If it doesn't, ShopifyOauthReturn finds the pending flag on the way back.
    sessionStorage.setItem(SHOPIFY_OAUTH_PENDING_KEY, "1");
    if (redirectToSetting) {
      sessionStorage.setItem(SHOPIFY_INSTALL_FROM_SETTINGS_KEY, "1");
    } else {
      sessionStorage.removeItem(SHOPIFY_INSTALL_FROM_SETTINGS_KEY);
    }
    window.location.assign(result.payload);
  };

  return (
    <FieldGroup>
      <Field>
        <FieldLabel>Platform</FieldLabel>
        <Field orientation="horizontal" className="rounded-md border p-4">
          <FieldContent>
            <FieldTitle className="flex items-center gap-2">
              <Image
                src={platform.icon}
                alt=""
                width={24}
                height={24}
                className="size-6 object-contain"
              />
              {platform.label}
            </FieldTitle>
            <FieldDescription>{platform.description}</FieldDescription>
          </FieldContent>
        </Field>
      </Field>
      <Field>
        <Button
          size="lg"
          className="relative"
          onClick={install}
          disabled={opening}
        >
          {opening ? "Opening Shopify…" : "Install On Shopify"}
          {opening ? (
            <Spinner className="absolute right-4" />
          ) : (
            <IconArrowRight className="absolute right-4" />
          )}
        </Button>
      </Field>
    </FieldGroup>
  );
}
