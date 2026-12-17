import { T } from "@/components/shared/i18n/t";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { EventCenterPanel } from "@/components/features/platform/gestor-centers";

export default function GestorEventsPage() {
  return (
    <>
      <GestorPageHeader title="Event Center" description={<T k="etc.page.centralDeEventosAlimentandoBi" />} />
      <EventCenterPanel />
    </>
  );
}
