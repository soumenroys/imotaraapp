// src/lib/connect/familySeats.ts
// #309 ⑦ care-home seat (owner 24 Dec 2026):
//   • Only organisations with org_settings.family_seats === true (Imotara admin
//     switches it on for old-age homes; OFF by default) give a seat to a
//     relative linked to one of their residents. Companies, schools and NGOs
//     never learn about anyone's family.
//   • The relative takes a seat in the home's licence and the home sees the
//     name. If the relative already holds a seat in another organisation, has a
//     personal paid plan, the home is full, or the home removed them, they keep
//     what they have — no home seat — and the home still sees the name in its
//     "Family of residents" list ("has their own plan").
//   • Relatives holding a family seat may NOT open the home's dashboard or
//     member list (enforced in api/org/_auth.ts).
// Only rows with org_members.family_of_user_id set are ever touched here; a
// relative who is also staff (no family_of_user_id) is left alone.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentConsultant } from "@/lib/connect/currentConsultant";
import { assignOrgLicense, revokeOrgLicense, checkOrgSeatAvailable } from "@/lib/imotara/org";

export interface SeatTarget { orgId: string; elderId: string }
export interface ManagedSeat { orgId: string; elderId: string | null }

export interface SeatPlanInput {
  /** Live links whose elder is a resident of a seat-giving org, oldest link first. */
  desired: SeatTarget[];
  /** The relative's ACTIVE family-seat rows (family_of_user_id set). */
  managed: ManagedSeat[];
  /** The relative has an active membership that is NOT a family seat. */
  otherActiveMembership: boolean;
  /** The relative pays for their own plan (a seat would drop it to free on release). */
  hasPersonalPlan: boolean;
  /** Orgs where the relative's row is 'removed' (the home or another flow removed them). */
  removedOrgIds: string[];
}

export type SeatAction =
  | { kind: "release"; orgId: string }
  | { kind: "repoint"; orgId: string; elderId: string }
  | { kind: "take"; candidates: SeatTarget[] };

/** Pure: what to do so the relative's family seat matches their live links. */
export function planFamilySeat(input: SeatPlanInput): SeatAction[] {
  const actions: SeatAction[] = [];
  const wantByOrg = new Map<string, string[]>();
  for (const d of input.desired) {
    const list = wantByOrg.get(d.orgId) ?? [];
    if (!list.includes(d.elderId)) list.push(d.elderId);
    wantByOrg.set(d.orgId, list);
  }

  let keeps = false;
  for (const m of input.managed) {
    const elders = wantByOrg.get(m.orgId);
    if (!elders || keeps) {
      // Not wanted any more — or a second family seat (one seat at a time).
      actions.push({ kind: "release", orgId: m.orgId });
      continue;
    }
    keeps = true;
    if (!m.elderId || !elders.includes(m.elderId)) {
      actions.push({ kind: "repoint", orgId: m.orgId, elderId: elders[0] });
    }
  }

  if (!keeps && !input.otherActiveMembership && !input.hasPersonalPlan) {
    const removed = new Set(input.removedOrgIds);
    const candidates = input.desired.filter((d) => !removed.has(d.orgId));
    if (candidates.length) actions.push({ kind: "take", candidates });
  }
  return actions;
}

/** Pure: does this organisation give family seats right now? */
export function orgGivesFamilySeats(org: {
  status?: string | null; expires_at?: string | null; org_settings?: unknown;
}, now = Date.now()): boolean {
  const s = (org.org_settings ?? {}) as Record<string, unknown>;
  if (s.family_seats !== true) return false;
  if (org.status !== "active") return false;
  if (org.expires_at && new Date(org.expires_at).getTime() < now) return false;
  return true;
}

const CHUNK = 200;
function chunks<T>(xs: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += CHUNK) out.push(xs.slice(i, i + CHUNK));
  return out;
}

/**
 * For each elder: the seat-giving org they live in (active, not a family seat
 * themselves), or nothing. One org per elder (a user holds one seat at a time).
 */
export async function residentOrgs(db: SupabaseClient, elderIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const ids = [...new Set(elderIds)];
  if (!ids.length) return out;
  const rows: { org_id: string; user_id: string }[] = [];
  for (const c of chunks(ids)) {
    const { data } = await db.from("org_members")
      .select("org_id, user_id, family_of_user_id")
      .in("user_id", c).eq("status", "active").is("family_of_user_id", null);
    for (const r of data ?? []) rows.push({ org_id: String(r.org_id), user_id: String(r.user_id) });
  }
  const orgIds = [...new Set(rows.map((r) => r.org_id))];
  const giving = new Set<string>();
  for (const c of chunks(orgIds)) {
    const { data } = await db.from("organizations").select("id, status, expires_at, org_settings").in("id", c);
    for (const o of data ?? []) if (orgGivesFamilySeats(o)) giving.add(String(o.id));
  }
  for (const r of rows) if (giving.has(r.org_id) && !out.has(r.user_id)) out.set(r.user_id, r.org_id);
  return out;
}

/** Elders this relative has a LIVE link with, oldest link first. */
async function liveEldersOf(db: SupabaseClient, relativeId: string): Promise<string[]> {
  const { data: links } = await db.from("connect_family_links")
    .select("elder_id, created_at").eq("relative_id", relativeId).eq("status", "accepted")
    .order("created_at", { ascending: true });
  const elderIds = [...new Set((links ?? []).map((l) => String(l.elder_id)))];
  if (!elderIds.length) return [];
  const { data: rel } = await currentConsultant<{ status: string }>(db, relativeId, "status");
  if (rel?.status !== "approved") return [];
  const { data: elders } = await db.from("connect_family_elders")
    .select("user_id, status").in("user_id", elderIds);
  const approved = new Set((elders ?? []).filter((e) => e.status === "approved").map((e) => String(e.user_id)));
  return elderIds.filter((id) => approved.has(id));
}

async function hasPersonalPlan(db: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await db.from("licenses").select("tier, org_id, status").eq("user_id", userId).maybeSingle();
  return !!data && data.status === "valid" && !data.org_id && !!data.tier && data.tier !== "free";
}

/** Make ONE relative's family seat match their live links. Never throws. */
export async function syncRelativeSeat(db: SupabaseClient, relativeId: string): Promise<void> {
  try {
    const elders = await liveEldersOf(db, relativeId);
    const homes = await residentOrgs(db, elders);
    const desired: SeatTarget[] = elders
      .filter((e) => homes.has(e))
      .map((e) => ({ orgId: homes.get(e)!, elderId: e }));

    const { data: rows } = await db.from("org_members")
      .select("org_id, status, family_of_user_id").eq("user_id", relativeId);
    const managed: ManagedSeat[] = [];
    const removedOrgIds: string[] = [];
    let otherActiveMembership = false;
    for (const r of rows ?? []) {
      if (r.status === "active" && r.family_of_user_id) managed.push({ orgId: String(r.org_id), elderId: String(r.family_of_user_id) });
      else if (r.status === "active") otherActiveMembership = true;
      else if (r.status === "removed") removedOrgIds.push(String(r.org_id));
    }

    const plan = planFamilySeat({
      desired, managed, otherActiveMembership, removedOrgIds,
      hasPersonalPlan: await hasPersonalPlan(db, relativeId),
    });

    for (const a of plan) {
      if (a.kind === "release") {
        await revokeOrgLicense(relativeId, a.orgId, undefined, "system", "Family link no longer live (#309 family seat)");
        // Drop the released row so a later live link can seat them again; the
        // audit log keeps the history. A row the HOME removed stays 'removed'.
        await db.from("org_members").delete()
          .eq("org_id", a.orgId).eq("user_id", relativeId).eq("status", "removed").not("family_of_user_id", "is", null);
      } else if (a.kind === "repoint") {
        await db.from("org_members").update({ family_of_user_id: a.elderId })
          .eq("org_id", a.orgId).eq("user_id", relativeId).eq("status", "active");
      } else {
        for (const c of a.candidates) {
          if (!(await checkOrgSeatAvailable(c.orgId))) continue;
          // insert (not upsert): if two syncs race, the unique (org_id, user_id) lets one win.
          const { error } = await db.from("org_members").insert({
            org_id: c.orgId, user_id: relativeId, role: "member", status: "active",
            family_of_user_id: c.elderId, joined_at: new Date().toISOString(),
            report_consent: false, // never in the home's per-person reports (default is true)
          });
          if (error) continue;
          const lic = await assignOrgLicense(relativeId, c.orgId, undefined, "family_seat");
          if (lic.ok) break;
          await db.from("org_members").delete().eq("org_id", c.orgId).eq("user_id", relativeId).eq("status", "active");
        }
      }
    }
  } catch (err) {
    console.error("[familySeats] sync failed:", err instanceof Error ? err.message : err);
  }
}

/** Sync a user in BOTH roles: their own seat as a relative, and every relative linked to them as elder. */
export async function syncFamilySeats(db: SupabaseClient, userId: string): Promise<void> {
  try {
    await syncRelativeSeat(db, userId);
    const { data: links } = await db.from("connect_family_links")
      .select("relative_id").eq("elder_id", userId).in("status", ["accepted", "removed", "declined"]);
    for (const rid of new Set((links ?? []).map((l) => String(l.relative_id)))) {
      if (rid !== userId) await syncRelativeSeat(db, rid);
    }
  } catch (err) {
    console.error("[familySeats] syncFamilySeats failed:", err instanceof Error ? err.message : err);
  }
}

/** Switch turned on/off for an org: re-sync every relative touching it. */
export async function syncOrgFamilySeats(db: SupabaseClient, orgId: string): Promise<void> {
  try {
    const relatives = new Set<string>();
    // Relatives already seated here (switch OFF ⇒ released).
    const { data: seated } = await db.from("org_members").select("user_id")
      .eq("org_id", orgId).eq("status", "active").not("family_of_user_id", "is", null);
    for (const r of seated ?? []) relatives.add(String(r.user_id));
    // Relatives of residents (switch ON ⇒ seated). Page past the 1,000-row cap.
    for (let from = 0; ; from += 1000) {
      const { data: members } = await db.from("org_members").select("user_id")
        .eq("org_id", orgId).eq("status", "active").is("family_of_user_id", null)
        .order("user_id").range(from, from + 999);
      const ids = (members ?? []).map((m) => String(m.user_id));
      for (const c of chunks(ids)) {
        const { data: links } = await db.from("connect_family_links").select("relative_id")
          .in("elder_id", c).eq("status", "accepted");
        for (const l of links ?? []) relatives.add(String(l.relative_id));
      }
      if (ids.length < 1000) break;
    }
    for (const rid of relatives) await syncRelativeSeat(db, rid);
  } catch (err) {
    console.error("[familySeats] syncOrgFamilySeats failed:", err instanceof Error ? err.message : err);
  }
}

export interface FamilyOfResident {
  relativeName: string;
  residentName: string;
  relation: string;
  seat: "home" | "own_plan";
}

async function nameOf(db: SupabaseClient, userId: string): Promise<string> {
  const { data: c } = await currentConsultant<{ display_name: string | null }>(db, userId, "display_name");
  if (c?.display_name) return c.display_name;
  const { data } = await db.auth.admin.getUserById(userId);
  const meta = (data?.user?.user_metadata ?? {}) as Record<string, unknown>;
  const n = (meta.full_name ?? meta.name ?? "") as string;
  return n.trim() || data?.user?.email || "—";
}

/** The home's "Family of residents" list (owner/admin only). Empty unless the switch is on. */
export async function familyOfResidents(db: SupabaseClient, orgId: string): Promise<FamilyOfResident[]> {
  const { data: org } = await db.from("organizations").select("status, expires_at, org_settings").eq("id", orgId).maybeSingle();
  if (!org || !orgGivesFamilySeats(org)) return [];

  const seatedHere = new Map<string, string>(); // relative → elder
  const { data: seated } = await db.from("org_members").select("user_id, family_of_user_id")
    .eq("org_id", orgId).eq("status", "active").not("family_of_user_id", "is", null);
  for (const r of seated ?? []) seatedHere.set(String(r.user_id), String(r.family_of_user_id));

  const out: FamilyOfResident[] = [];
  for (let from = 0; ; from += 1000) {
    const { data: members } = await db.from("org_members").select("user_id")
      .eq("org_id", orgId).eq("status", "active").is("family_of_user_id", null)
      .order("user_id").range(from, from + 999);
    const ids = (members ?? []).map((m) => String(m.user_id));
    for (const c of chunks(ids)) {
      const { data: links } = await db.from("connect_family_links")
        .select("elder_id, relative_id, relation").in("elder_id", c).eq("status", "accepted");
      for (const l of links ?? []) {
        const rid = String(l.relative_id), eid = String(l.elder_id);
        const live = await liveEldersOf(db, rid);
        if (!live.includes(eid)) continue;
        out.push({
          relativeName: await nameOf(db, rid),
          residentName: await nameOf(db, eid),
          relation: String(l.relation),
          seat: seatedHere.has(rid) ? "home" : "own_plan",
        });
      }
    }
    if (ids.length < 1000) break;
  }
  return out.sort((a, b) => a.residentName.localeCompare(b.residentName) || a.relativeName.localeCompare(b.relativeName));
}

/** True when this membership is a family seat (the guard refuses the home's dashboard). */
export function isFamilySeat(row: { family_of_user_id?: string | null } | null | undefined): boolean {
  return !!row?.family_of_user_id;
}

/**
 * Account deletion: end this user's family links and release the care-home
 * seats that hang on them — BEFORE auth.users is deleted. Otherwise
 * org_members.family_of_user_id is set to null by the foreign key and a
 * relative would silently become an ordinary home member (dashboard access).
 */
export async function endFamilyForDeletedAccount(db: SupabaseClient, userId: string): Promise<string | null> {
  try {
    const { error } = await db.from("connect_family_links")
      .update({ status: "removed", removed_at: new Date().toISOString(), removed_by: userId })
      .or(`elder_id.eq.${userId},relative_id.eq.${userId}`)
      .in("status", ["pending", "accepted"]);
    if (error) return `family links: ${error.message}`;
    await syncFamilySeats(db, userId);
    return null;
  } catch (e) {
    return `family links: ${e instanceof Error ? e.message : String(e)}`;
  }
}
