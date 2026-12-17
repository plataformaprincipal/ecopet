import { T } from "@/components/shared/i18n/t";
import { GestorModerationPanel } from "@/components/features/gestor/gestor-moderation";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";

export default function GestorSocialPage() {
  return (
    <>
      <GestorPageHeader title={<T k="etc.page.redeSocialModeracao" />} description={<T k="etc.page.denunciasSpamMausTratosConteudo" />} />
      <GestorModerationPanel />
    </>
  );
}
