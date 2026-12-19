import { T } from "@/components/shared/i18n/t";
import { AppHeader } from "@/components/layouts/app-header";
import { FamilyPets, GroupPanel } from "@/components/features/offers/group-panel";

export default function Page() {
  return (
    <>
      <AppHeader title={<T k="offers.group.familyTitle" />} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-10 p-4 lg:p-8">
        <GroupPanel kind="family" />
        <FamilyPets />
      </main>
    </>
  );
}
