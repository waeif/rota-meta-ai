import { getSessionUser } from "@/lib/auth/session";
import { UserMenuButton } from "./user-menu-button";

export async function UserMenu() {
  const user = await getSessionUser();
  if (!user) return null;

  return <UserMenuButton displayName={user.displayName} email={user.email} initials={user.initials} />;
}

export function UserMenuFallback() {
  return <span className="block size-9 rounded-full bg-subtle" aria-hidden="true" />;
}
