import { getMember } from "@/lib/auth/session";
import { roleLabels } from "@/lib/auth/roles";
import { UserMenuButton } from "./user-menu-button";

export async function UserMenu() {
  const member = await getMember();
  if (!member) return null;

  return (
    <UserMenuButton
      displayName={member.displayName}
      email={member.email}
      initials={member.initials}
      roleLabel={roleLabels[member.role]}
    />
  );
}

export function UserMenuFallback() {
  return <span className="block size-9 rounded-full bg-subtle" aria-hidden="true" />;
}
