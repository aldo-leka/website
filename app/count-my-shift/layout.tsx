import { AppNavigation } from "@/components/AppNavigation";
import { apps } from "@/lib/apps";
import { appNavLabels } from "@/lib/i18n-helpers";
import { getI18n } from "@/lib/i18n-server";

export default async function CountMyShiftLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  return (
    <>
      <AppNavigation app="countMyShift" labels={appNavLabels(t, apps.countMyShift.name)} />
      {children}
    </>
  );
}
