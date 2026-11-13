"use client";

/**
 * A warning for every airline that is switched on without a default pricing
 * rule, with a link to the page where the rule can be added.
 */
import { Banner } from "@/components/ui/banner";
import { ButtonLink } from "@/components/ui/button";
import type { Airline } from "@/core/types";
import { useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";

export function DefaultRuleWarnings({ airlines }: { airlines: readonly Airline[] }) {
  const t = useT();

  if (airlines.length === 0) return null;

  return (
    <div className="space-y-2">
      {airlines.map((airline) => (
        // The airline's name is the title, so it is clear which airline "this airline" is.
        <Banner
          key={airline.id}
          tone="warning"
          title={airline.name}
          actions={
            <ButtonLink href={ROUTES.managePricing} size="sm">
              {t.adminAirlines.openPricing}
            </ButtonLink>
          }
        >
          {t.adminAirlines.needsDefaultRule}
        </Banner>
      ))}
    </div>
  );
}
