import { isRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import type { MemberRow } from "./types";

type ProfileRow = {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
};

/** Oturumdaki üyenin yetkisiyle (RLS) üyeleri listeler: önce Ana Admin, sonra eklenme sırası. */
export async function listMembers(): Promise<{
  members: MemberRow[];
  error: boolean;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active, created_at")
    .order("created_at", { ascending: true })
    .returns<ProfileRow[]>();
  if (error || !data) return { members: [], error: true };

  const members = data.flatMap((row): MemberRow[] =>
    isRole(row.role)
      ? [
          {
            id: row.id,
            email: row.email,
            fullName: row.full_name,
            role: row.role,
            isActive: row.is_active,
            createdAt: row.created_at,
          },
        ]
      : [],
  );
  members.sort(
    (a, b) => Number(b.role === "ana_admin") - Number(a.role === "ana_admin"),
  );
  return { members, error: false };
}
