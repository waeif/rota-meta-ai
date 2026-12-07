"use client";

import { useState, useTransition } from "react";
import { roleLabels } from "@/lib/auth/roles";
import { formatDate } from "@/lib/format";
import { changeMemberRole, setMemberActive } from "@/lib/members/actions";
import { assignableRoles, type MemberRow } from "@/lib/members/types";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { inputStyles } from "@/components/ui/field";

function MemberItem({
  member,
  isSelf,
}: {
  member: MemberRow;
  isSelf: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const locked = member.role === "ana_admin" || isSelf;

  function run(
    action: () => Promise<{ ok: true } | { ok: false; error: string }>,
  ) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <li className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-medium text-ink">
            {member.fullName || member.email}
          </span>
          {isSelf && <Badge tone="accent">Sen</Badge>}
          {!member.isActive && <Badge tone="danger">Pasif</Badge>}
        </div>
        <p className="truncate text-xs text-muted">
          {member.email} · {formatDate(member.createdAt)} tarihinde eklendi
        </p>
        {error && (
          <p role="alert" className="mt-1 text-xs text-[#a2452f]">
            {error}
          </p>
        )}
      </div>

      {locked ? (
        <div className="flex items-center gap-2 sm:justify-end">
          <Badge tone={member.role === "ana_admin" ? "accent" : "neutral"}>
            {roleLabels[member.role]}
          </Badge>
          <span className="text-xs text-muted">
            {member.role === "ana_admin"
              ? "Panelden değiştirilemez"
              : "Kendi hesabın"}
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <label className="sr-only" htmlFor={`role-${member.id}`}>
            {member.fullName || member.email} rolü
          </label>
          <select
            id={`role-${member.id}`}
            value={member.role}
            disabled={pending}
            onChange={(event) => {
              const role = event.target.value;
              run(() => changeMemberRole(member.id, role));
            }}
            className={`${inputStyles} h-8 w-auto py-0 text-xs`}
          >
            {assignableRoles.map((role) => (
              <option key={role} value={role}>
                {roleLabels[role]}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(() => setMemberActive(member.id, !member.isActive))
            }
            className={buttonStyles({
              variant: member.isActive ? "ghost" : "secondary",
              size: "sm",
            })}
          >
            {member.isActive ? "Pasif yap" : "Aktif yap"}
          </button>
        </div>
      )}
    </li>
  );
}

export function MemberList({
  members,
  currentUserId,
}: {
  members: MemberRow[];
  currentUserId: string;
}) {
  const activeCount = members.filter((member) => member.isActive).length;

  return (
    <Card padded={false}>
      <CardHeader
        title="Üyeler"
        description={`${members.length} üye, ${activeCount} aktif. Pasif üyeler panele giremez; istediğinde tekrar aktif yapabilirsin.`}
        className="mb-0 border-b border-line px-5 py-4 sm:px-6"
      />
      <ul className="divide-y divide-line">
        {members.map((member) => (
          <MemberItem
            key={member.id}
            member={member}
            isSelf={member.id === currentUserId}
          />
        ))}
      </ul>
    </Card>
  );
}
