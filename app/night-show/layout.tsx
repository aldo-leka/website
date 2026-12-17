import { AppNavigation } from "@/components/AppNavigation";
import { apps } from "@/lib/apps";
import { appNavLabels } from "@/lib/i18n-helpers";
import { getI18n } from "@/lib/i18n-server";

export default async function NightShowLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  return (
    <>
      <AppNavigation app="nightShow" labels={appNavLabels(t, apps.nightShow.name)} />
      {children}
    </>
  );
}
