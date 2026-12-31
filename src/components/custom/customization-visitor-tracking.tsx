import { IconChevronRight } from "@tabler/icons-react";

import { SectionCard } from "@/components/custom/section-card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Typography } from "@/components/ui/typography";

/** The store's own WordPress page to install WP Consent API; asks to log in first. */
const installUrl = (storeUrl: string) =>
  `${storeUrl.replace(/\/+$/, "")}/wp-admin/plugin-install.php?s=wp-consent-api&tab=search&type=term`;

type CustomizationVisitorTrackingProps = {
  enabled: boolean;
  onChange: (value: boolean) => void;
  /** The store's address, with its WordPress folder if it has one. */
  storeUrl?: string;
};

/**
 * The on/off switch for recording a WooCommerce store's visits. Shopify has
 * its own privacy settings, so its stores don't see it. The steps for stores
 * with a cookie banner open on a click. Saved with the rest of the form.
 */
export default function CustomizationVisitorTracking({
  enabled,
  onChange,
  storeUrl,
}: CustomizationVisitorTrackingProps) {
  return (
    <SectionCard
      title="Visitor Tracking"
      description="See what shoppers do on your store, under Guests and Customers."
    >
      <Field orientation="horizontal" className="items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <FieldLabel htmlFor="visitor-tracking-switch">
            Track Visitors
          </FieldLabel>
          <FieldDescription>
            Turn on and save. There is nothing to install.
          </FieldDescription>
        </div>
        <Typography variant="small">{enabled ? "On" : "Off"}</Typography>
        <Switch
          id="visitor-tracking-switch"
          checked={enabled}
          onCheckedChange={onChange}
          aria-label="Track visitors on your store"
        />
      </Field>

      {enabled && (
        <Collapsible className="text-sm">
          <CollapsibleTrigger className="group flex items-center gap-1.5 text-left text-muted-foreground hover:text-foreground">
            <IconChevronRight className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-90" />
            Selling in Europe or using a cookie banner? (optional)
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3 pl-5.5 text-muted-foreground">
            <p>To track only the shoppers who agree:</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5">
              <li>
                Install the free WP Consent API plugin
                {storeUrl && (
                  <>
                    {" "}
                    from{" "}
                    <a
                      href={installUrl(storeUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-foreground underline underline-offset-4"
                    >
                      your WordPress
                    </a>
                  </>
                )}
                .
              </li>
              <li>Use a cookie banner that supports it.</li>
            </ol>
          </CollapsibleContent>
        </Collapsible>
      )}
    </SectionCard>
  );
}
