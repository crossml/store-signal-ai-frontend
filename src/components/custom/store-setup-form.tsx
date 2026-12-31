"use client";

// Custom stores and Magento are commented out for now. To bring them back, uncomment the lines marked
// "Custom store" in this file.
import { type FormEvent, useEffect, useState } from "react";
import Image from "next/image";
// Custom store: import { useSession } from "next-auth/react";
import { IconArrowRight } from "@tabler/icons-react";

import {
  SHOPIFY_INSTALL_FROM_SETTINGS_KEY,
  SHOPIFY_OAUTH_PENDING_KEY,
  STORE_PLATFORMS,
  type StorePlatform,
} from "@/lib/config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import {
  // Custom store: CreateCustomStore,
  GetShopifyInstallLink,
  StartWooCommerceOauth,
} from "@/redux/api-slice/onboarding-slice";
import { useAppDispatch } from "@/redux/hooks";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";

// Custom stores and Magento are not offered while they are commented out.
const OFFERED_PLATFORMS = STORE_PLATFORMS.filter(
  (option) => option.value === "shopify" || option.value === "woocommerce",
);

export function StoreSetupForm({
  redirectToSetting = false,
  onRedirect,
  // Custom store: onCustomStoreAdded,
}: {
  /** Pass true when the form is opened from Settings → Stores, so the
   * connect returns the user there instead of the onboarding page. */
  redirectToSetting?: boolean;
  /** Called right before the browser leaves for the store's platform, so an
   * unsaved-changes prompt can let it go. */
  onRedirect?: () => void;
  /** Called once a custom store is created (the session is already
   * refreshed by then, so onboarding shows the next step). */
  onCustomStoreAdded?: () => void;
}) {
  const dispatch = useAppDispatch();
  // Custom store: const { update } = useSession();
  const [platform, setPlatform] = useState<StorePlatform>("shopify");
  // True from the click until the browser leaves for the store's platform.
  const [opening, setOpening] = useState(false);
  // The WooCommerce store's address, as typed (the backend cleans it).
  const [wooUrl, setWooUrl] = useState("");
  // Custom store: its website address, as typed (the backend cleans it).
  // const [url, setUrl] = useState("");
  // const [adding, setAdding] = useState(false);

  // Back from the platform's page restores this page from the back/forward cache with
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
    onRedirect?.();
    window.location.assign(result.payload);
  };

  // Full-page hop to the store's own approval page; WooCommerceReturn takes
  // over when the store sends the browser back.
  const connectWooCommerce = async (event: FormEvent) => {
    event.preventDefault();
    setOpening(true);
    const result = await dispatch(
      StartWooCommerceOauth({ url: wooUrl.trim(), redirectToSetting }),
    );
    if (!StartWooCommerceOauth.fulfilled.match(result)) {
      setOpening(false);
      return;
    }
    onRedirect?.();
    window.location.assign(result.payload);
  };

  // Custom store: create it; our team connects its data afterwards.
  // const addCustomStore = async (event: FormEvent) => {
  //   event.preventDefault();
  //   setAdding(true);
  //   const result = await dispatch(CreateCustomStore(url));
  //   if (!CreateCustomStore.fulfilled.match(result)) {
  //     setAdding(false);
  //     return;
  //   }
  //   // The first store moves onboarding on; the session carries the step.
  //   await update();
  //   setAdding(false);
  //   setUrl("");
  //   onCustomStoreAdded?.();
  // };

  return (
    <FieldGroup>
      <Field>
        <FieldLabel id="store-platform-label">Platform</FieldLabel>
        <RadioGroup
          value={platform}
          aria-labelledby="store-platform-label"
          className="gap-3"
          disabled={opening}
          onValueChange={(value) => setPlatform(value as StorePlatform)}
        >
          {OFFERED_PLATFORMS.map((option) => (
            <FieldLabel
              key={option.value}
              htmlFor={`store-platform-${option.value}`}
            >
              <Field
                orientation="horizontal"
                data-disabled={option.comingSoon || undefined}
              >
                <RadioGroupItem
                  value={option.value}
                  id={`store-platform-${option.value}`}
                  disabled={option.comingSoon}
                />
                <FieldContent>
                  <FieldTitle className="flex items-center gap-2">
                    <Image
                      src={option.icon}
                      alt=""
                      width={24}
                      height={24}
                      className="size-6 object-contain"
                    />
                    {option.label}
                    {option.comingSoon && (
                      <Badge variant="secondary">Coming Soon</Badge>
                    )}
                  </FieldTitle>
                  {/* Fill the line: the field's default balances the lines,
                      which breaks early and leaves the right side empty. */}
                  <FieldDescription className="text-pretty!">
                    {option.description}
                  </FieldDescription>
                </FieldContent>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
      </Field>

      {/* Custom store: its website address form, shown when "custom" is picked.
        <form onSubmit={addCustomStore} className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="custom-store-url">Store Website</FieldLabel>
            <Input
              id="custom-store-url"
              inputMode="url"
              autoComplete="url"
              placeholder="mystore.com"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              disabled={adding}
            />
            <FieldDescription>
              Your store&apos;s main website address. Our team then connects its
              products and orders with you.
            </FieldDescription>
          </Field>
          <Button
            type="submit"
            size="lg"
            className="relative"
            disabled={adding || !url.trim()}
          >
            {adding ? "Adding Store…" : "Add Store"}
            {adding ? (
              <Spinner className="absolute right-4" />
            ) : (
              <IconArrowRight className="absolute right-4" />
            )}
          </Button>
        </form>
      */}
      {platform === "shopify" && (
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
      )}
      {platform === "woocommerce" && (
        <form onSubmit={connectWooCommerce} className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="woocommerce-url">Store Website</FieldLabel>
            <Input
              id="woocommerce-url"
              inputMode="url"
              autoComplete="url"
              placeholder="mystore.com"
              value={wooUrl}
              onChange={(event) => setWooUrl(event.target.value)}
              disabled={opening}
            />
            <FieldDescription>
              Log in to your store as an administrator if it asks, then choose
              Approve.
            </FieldDescription>
          </Field>
          <Button
            type="submit"
            size="lg"
            className="relative"
            disabled={opening || !wooUrl.trim()}
          >
            {opening ? "Opening Your Store…" : "Connect WooCommerce"}
            {opening ? (
              <Spinner className="absolute right-4" />
            ) : (
              <IconArrowRight className="absolute right-4" />
            )}
          </Button>
        </form>
      )}
    </FieldGroup>
  );
}
