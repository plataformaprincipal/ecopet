import { T } from "@/components/shared/i18n/t";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { WorkflowCenterHub } from "@/components/features/platform/workflow-visual-builder";

export default function GestorWorkflowsPage() {
  return (
    <>
      <GestorPageHeader
        title="Workflow Center"
        description={<T k="etc.page.construtorVisualQuandoEntaoArraste" />}
      />
      <WorkflowCenterHub />
    </>
  );
}
