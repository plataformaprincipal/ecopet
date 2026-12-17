import { T } from "@/components/shared/i18n/t";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { BackupCenterPanel } from "@/components/features/platform/gestor-centers";

export default function GestorBackupsPage() {
  return (
    <>
      <GestorPageHeader title="Backup Center" description={<T k="etc.page.backupAutomaticoManualSnapshotsE" />} />
      <BackupCenterPanel />
    </>
  );
}
