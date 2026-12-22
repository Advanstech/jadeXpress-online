"use client";

import { useEffect, useState } from "react";
import { KeyRound, Mail, Pencil, Plus, Search, ShieldCheck, UserCheck, UserRoundX, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { AdminBadge, AdminEmpty, AdminError, AdminPageHeader, AdminPagination, AdminStat } from "@/components/admin/AdminUI";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminStaff, useInvalidateAdmin, type AdminStaffMember } from "@/hooks/useAdmin";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAdmin, useAuth } from "@/context/AuthContext";
import { api, decodeJwt, getTokens } from "@/lib/api";
import { formatDate } from "@/lib/format";

const PAGE_SIZE = 15;
const roles = ["manager", "supervisor", "cashier", "pharmacist", "stock_officer"] as const;
const elevatedRoles = ["owner", "root", "super_admin"];

interface StaffForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: string;
}

const blankForm: StaffForm = { firstName: "", lastName: "", email: "", phone: "", role: "cashier" };

export default function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const { data, isLoading, isFetching, isError, refetch } = useAdminStaff({ page, limit: PAGE_SIZE, search: debouncedSearch });
  const invalidate = useInvalidateAdmin();
  const { role } = useAdmin();
  const { user } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminStaffMember | null>(null);
  const [form, setForm] = useState<StaffForm>(blankForm);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canManage = ["owner", "manager", "root", "super_admin"].includes(role ?? "");
  const isSystemAdmin = ["root", "super_admin"].includes(role ?? "");
  const canManageMember = (member: AdminStaffMember) => canManage && (isSystemAdmin || !elevatedRoles.includes(member.role));
  const staff = data?.staff ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const safePage = Math.min(page, totalPages);
  const formRoles = form.role && !roles.includes(form.role as (typeof roles)[number]) ? [...roles, form.role] : roles;
  const canEditRole = !editing || (editing.id !== user?.id && canManageMember(editing));

  useEffect(() => {
    if (!dialogOpen) return;
    setForm(editing ? { firstName: editing.firstName, lastName: editing.lastName ?? "", email: editing.email ?? "", phone: editing.phone ?? "", role: editing.role } : blankForm);
  }, [dialogOpen, editing]);

  const openCreate = () => { setEditing(null); setForm(blankForm); setDialogOpen(true); };
  const openEdit = (member: AdminStaffMember) => {
    if (!canManageMember(member)) { toast.error("Owner and system administrator access can only be changed by a system administrator."); return; }
    setEditing(member);
    setDialogOpen(true);
  };

  const save = async () => {
    if (!canManage || (editing && !canManageMember(editing))) { toast.error("You do not have permission to change this staff account."); return; }
    if (!form.firstName.trim() || !form.lastName.trim()) { toast.error("First and last name are required."); return; }
    if (!editing && !form.email.trim()) { toast.error("An email is required so the new staff member can receive credentials."); return; }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`staff/${editing.id}`, { firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim() || undefined, phone: form.phone.trim() || undefined, ...(canEditRole ? { role: form.role } : {}) });
        toast.success(`${form.firstName}'s access has been updated.`);
      } else {
        const tokens = getTokens();
        const storeId = tokens ? decodeJwt(tokens.accessToken)?.storeId : undefined;
        if (!storeId) throw new Error("No branch is attached to your staff session.");
        await api.post("staff", { storeId, firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim(), phone: form.phone.trim() || undefined, role: form.role });
        toast.success(`${form.firstName} has been onboarded. Temporary credentials are being sent by email.`);
      }
      setDialogOpen(false);
      invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save this staff account.");
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (member: AdminStaffMember, active: boolean) => {
    if (!canManageMember(member)) { toast.error("Owner and system administrator access can only be changed by a system administrator."); return; }
    if (member.id === user?.id && !active) { toast.error("You cannot deactivate your own signed-in account."); return; }
    if (!active && !window.confirm(`Deactivate ${member.firstName}'s account? Their sales and audit history will be preserved.`)) return;
    setBusyId(member.id);
    try {
      if (active) await api.put(`staff/${member.id}`, { isActive: true });
      else await api.patch(`staff/${member.id}/deactivate`);
      toast.success(`${member.firstName}'s account is now ${active ? "active" : "inactive"}.`);
      invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't change account access.");
    } finally {
      setBusyId(null);
    }
  };

  const resendCredentials = async (member: AdminStaffMember) => {
    if (!canManageMember(member)) { toast.error("Owner and system administrator access can only be changed by a system administrator."); return; }
    if (!member.email) { toast.error("Add an email to this account before resending credentials."); return; }
    setBusyId(member.id);
    try {
      await api.post(`staff/${member.id}/resend-credentials`);
      toast.success(`A new temporary PIN has been sent to ${member.email}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't resend credentials.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader eyebrow="Access · Team administration" title="Users & Staff" description="Onboard your team, assign least-privilege roles, restore or retire access, and resend credentials without losing anyone's sales history." actions={canManage && <Button size="sm" onClick={openCreate}><Plus className="mr-2 size-4" />Add staff member</Button>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat label="Team members" value={isLoading ? "…" : total} icon={UsersRound} hint="Matching current search" />
        <AdminStat label="Active on this page" value={staff.filter((member) => member.isActive).length} icon={UserCheck} tone="brass" hint="Can sign in" />
        <AdminStat label="Managers on this page" value={staff.filter((member) => ["owner", "manager", "root", "super_admin"].includes(member.role)).length} icon={ShieldCheck} tone="cocoa" hint="Elevated access" />
        <AdminStat label="Inactive on this page" value={staff.filter((member) => !member.isActive).length} icon={UserRoundX} hint="History preserved" />
      </div>

      {!canManage && <div className="rounded-2xl border border-amber-600/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">You can view the team directory, but only an owner or manager can change staff access.</div>}
      <div className="relative max-w-xl"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name, email or phone…" className="h-11 rounded-xl bg-card pl-9 shadow-soft" /></div>

      {isError && <AdminError message="The staff directory could not be loaded." onRetry={() => void refetch()} />}
      {isLoading ? <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div> : staff.length === 0 ? <AdminEmpty icon={UsersRound} title="No staff members match" description="Try a different search, or onboard a new team member." action={canManage && <Button onClick={openCreate}><Plus className="mr-2 size-4" />Add staff</Button>} /> : (
        <>
          <div className="space-y-3 lg:hidden">{staff.map((member) => <article key={member.id} className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft"><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 font-display font-semibold text-primary">{member.firstName.slice(0, 1)}</span><div className="min-w-0 flex-1"><p className="font-medium text-foreground">{member.firstName} {member.lastName}{member.id === user?.id && <span className="ml-1 text-xs text-muted-foreground">(you)</span>}</p><p className="truncate text-xs text-muted-foreground">{member.email || member.phone || "No contact details"}</p></div><AdminBadge tone={member.isActive ? "success" : "neutral"}>{member.isActive ? "Active" : "Inactive"}</AdminBadge></div><div className="mt-3 flex flex-wrap items-center gap-2"><AdminBadge tone="jade">{member.role.replaceAll("_", " ")}</AdminBadge>{member.requiresPasswordChange && <AdminBadge tone="warning">Password setup pending</AdminBadge>}</div>{canManage && (canManageMember(member) ? <div className="mt-4 grid grid-cols-3 gap-2"><Button size="sm" variant="outline" onClick={() => openEdit(member)}><Pencil className="size-4" /><span className="sr-only">Edit</span></Button><Button size="sm" variant="outline" disabled={busyId === member.id} onClick={() => void resendCredentials(member)}><KeyRound className="size-4" /><span className="sr-only">Resend credentials</span></Button><Button size="sm" variant={member.isActive ? "destructive" : "default"} disabled={busyId === member.id || (member.id === user?.id && member.isActive)} onClick={() => void setActive(member, !member.isActive)}>{member.isActive ? <UserRoundX className="size-4" /> : <UserCheck className="size-4" />}<span className="sr-only">{member.isActive ? "Deactivate" : "Reactivate"}</span></Button></div> : <p className="mt-3 text-xs text-muted-foreground">Protected account · system administrator only.</p>)}</article>)}</div>

          <div className="hidden overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft lg:block"><table className="w-full text-sm"><thead><tr className="border-b border-border/60 bg-secondary/30 text-left text-[11px] uppercase tracking-[0.12em] text-muted-foreground"><th className="px-5 py-3.5 font-semibold">Team member</th><th className="px-4 py-3.5 font-semibold">Role</th><th className="px-4 py-3.5 font-semibold">Status</th><th className="px-4 py-3.5 font-semibold">Security</th><th className="px-4 py-3.5 font-semibold">Joined</th>{canManage && <th className="px-5 py-3.5 text-right font-semibold">Access actions</th>}</tr></thead><tbody className="divide-y divide-border/60">{staff.map((member) => <tr key={member.id} className="hover:bg-secondary/20"><td className="px-5 py-4"><div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 font-display font-semibold text-primary">{member.firstName.slice(0, 1)}</span><div><p className="font-medium text-foreground">{member.firstName} {member.lastName}{member.id === user?.id && <span className="ml-1 text-xs text-muted-foreground">(you)</span>}</p><p className="text-xs text-muted-foreground">{member.email || "No email"}{member.phone ? ` · ${member.phone}` : ""}</p></div></div></td><td className="px-4 py-4"><AdminBadge tone="jade">{member.role.replaceAll("_", " ")}</AdminBadge></td><td className="px-4 py-4"><AdminBadge tone={member.isActive ? "success" : "neutral"}>{member.isActive ? "Active" : "Inactive"}</AdminBadge></td><td className="px-4 py-4 text-xs text-muted-foreground">{member.requiresPasswordChange ? "Temporary password" : member.requiresPinChange ? "PIN change required" : "Credentials set"}</td><td className="whitespace-nowrap px-4 py-4 text-xs text-muted-foreground">{formatDate(member.createdAt)}</td>{canManage && <td className="px-5 py-4">{canManageMember(member) ? <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => openEdit(member)} aria-label={`Edit ${member.firstName}`}><Pencil className="size-4" /></Button><Button size="sm" variant="ghost" disabled={busyId === member.id} onClick={() => void resendCredentials(member)} aria-label={`Resend credentials to ${member.firstName}`}><KeyRound className="size-4" /></Button><Button size="sm" variant={member.isActive ? "outline" : "default"} disabled={busyId === member.id || (member.id === user?.id && member.isActive)} onClick={() => void setActive(member, !member.isActive)}>{member.isActive ? "Deactivate" : "Reactivate"}</Button></div> : <span className="block text-right text-xs text-muted-foreground">System admin only</span>}</td>}</tr>)}</tbody></table></div>
          <AdminPagination page={safePage} totalPages={totalPages} total={total} limit={PAGE_SIZE} onPageChange={setPage} disabled={isFetching} noun="staff members" />
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader className="text-left"><DialogTitle className="font-display text-xl">{editing ? `Edit ${editing.firstName}'s access` : "Onboard a staff member"}</DialogTitle><DialogDescription>{editing ? "Update contact details or change the role. Existing sales, shifts and audit logs stay attached to this account." : "A temporary PIN and password are generated securely and emailed to the new team member."}</DialogDescription></DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="staff-first">First name</Label><Input id="staff-first" value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label htmlFor="staff-last">Last name</Label><Input id="staff-last" value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="staff-email">Email</Label><Input id="staff-email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="name@jadexpressgh.com" /></div>
            <div className="space-y-1.5"><Label htmlFor="staff-phone">Phone</Label><Input id="staff-phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="024…" /></div>
            <div className="space-y-1.5"><Label>Role</Label><Select value={form.role} onValueChange={(value) => setForm((f) => ({ ...f, role: value }))} disabled={!canEditRole}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{formRoles.map((item) => <SelectItem key={item} value={item} className="capitalize">{item.replaceAll("_", " ")}</SelectItem>)}</SelectContent></Select>{editing?.id === user?.id && <p className="text-xs text-muted-foreground">Your signed-in account&apos;s role is locked to prevent accidental lockout.</p>}</div>
          </div>
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="mr-1.5 inline size-4 text-primary" />Give the smallest role needed for the job. Managers can change stock and staff access; cashiers should only operate the till. Owner and system administrator accounts have additional server-side protection.</div>
          <DialogFooter className="flex-row justify-end gap-2 sm:space-x-0"><Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button><Button onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : editing ? "Save access changes" : "Create account & email credentials"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
