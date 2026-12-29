import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ProfileForm } from "@/components/profile/profile-form";

export const metadata: Metadata = {
  title: "Perfil",
};

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Perfil</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie suas informações e preferências de exibição nos cards.
        </p>
      </div>

      <ProfileForm
        user={{
          name: user.name,
          email: user.email,
          handle: user.handle,
          timezone: user.timezone,
        }}
      />
    </div>
  );
}
