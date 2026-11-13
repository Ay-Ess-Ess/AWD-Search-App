"use client";

/**
 * The "Install steps" card of Admin → Extension: the same steps that people
 * without the extension see on the Search page, so an admin can check them.
 */
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { useT } from "@/i18n";

export function InstallStepsCard() {
  const t = useT();

  return (
    <Card>
      <CardHeader
        title={t.adminExtension.install.heading}
        description={t.adminExtension.install.description}
      />
      <CardBody>
        <ol className="list-decimal space-y-1 pl-5 text-base text-fg">
          {t.extension.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}
