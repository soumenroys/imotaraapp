// src/lib/admin/userSummary.ts — #352 (owner 27 Dec 2026): the honest headline for Admin → Users.
// "1,241 users" mixed real people with our own test accounts and empty guest accounts (the old app
// made a guest on every open; a few pages made one on page open). Three numbers instead:
//   real         = not a test/team account AND got at least one cloud reply (usage_events 'chat_reply')
//   neverReplied = not a test/team account AND never got a reply
//   test         = flagged internal account or a team email (lib/admin/teamAccounts.ts)
// Counts only — never names, emails or text. Pure — tested.
import { isTeamOrTestAccount } from "@/lib/admin/teamAccounts";

export interface SummaryUser { id: string; email?: string | null; app_metadata?: Record<string, unknown> | null }
export interface UserSummary { total: number; real: number; neverReplied: number; test: number }

export function summariseUsers(users: SummaryUser[], repliedIds: Set<string>, teamEmails: Set<string>): UserSummary {
  let real = 0, neverReplied = 0, test = 0;
  for (const u of users) {
    if (isTeamOrTestAccount(u, teamEmails)) test++;
    else if (repliedIds.has(u.id)) real++;
    else neverReplied++;
  }
  return { total: users.length, real, neverReplied, test };
}
