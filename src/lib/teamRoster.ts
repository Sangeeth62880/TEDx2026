import { TODO, type TeamMember } from "@/content/content";

export function teamSlug(name: string) {
  return name.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function teamRoster(members: TeamMember[]) {
  const roles = new Map<string, TeamMember[]>();
  for (const member of members) {
    const role = member.role?.startsWith(TODO) ? "" : member.role || "";
    const group = roles.get(role);
    if (group) group.push(member);
    else roles.set(role, [member]);
  }
  const seen = new Map<string, number>();
  return [...roles].flatMap(([role, group]) => group.map((member, index) => {
    const key = teamSlug(member.name) || "member";
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return { member, group: index === 0 ? role : "", slug: count === 1 ? key : `${key}-${count}` };
  }));
}

export type TeamRoster = ReturnType<typeof teamRoster>;
