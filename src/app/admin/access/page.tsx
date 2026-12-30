"use client";

import * as React from "react";
import type { AccessData, AccessPerson } from "@/app/api/admin/access/route";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, PageTitle } from "@/components/admin/ui";
import { ListPlaceholder } from "@/components/member/page-parts";
import { LoadError } from "@/components/ui/notice";
import { lastAdminData, loadAdminData, sendAdminChange } from "@/lib/admin-data";
import {
  ACCESS_GROUPS,
  EDITABLE_ROLES,
  ROLE_LABELS,
  switchAccess,
  type EditableRole,
} from "@/lib/permissions/access-areas";
import type { Permission } from "@/lib/permissions/matrix";
import { cn } from "@/lib/utils";

const DATA_URL = "/api/admin/access";
const selectClass =
  "h-11 rounded-md border border-white/20! bg-[#0b0d14] px-3 text-sm text-white focus-visible:outline-2 focus-visible:outline-white md:h-10";

type Send = (method: "PUT" | "POST", body: unknown) => Promise<boolean>;

const sameAccess = (a: Permission[], b: Permission[]) => a.length === b.length && a.every((p) => b.includes(p));

function RoleAccessForm({ data, busy, send }: { data: AccessData; busy: boolean; send: Send }) {
  const [role, setRole] = React.useState<EditableRole>("treasurer");
  // Unsaved switches per role, so looking at another role does not lose them
  const [drafts, setDrafts] = React.useState<Partial<Record<EditableRole, Permission[]>>>({});
  const chosen = drafts[role] ?? data.access[role];
  const changed = !sameAccess(chosen, data.access[role]);
  const setDraft = (value?: Permission[]) => setDrafts((all) => ({ ...all, [role]: value }));

  const save = async () => {
    if (await send("PUT", { role, permissions: chosen })) setDraft(undefined);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Akses tiap peran</CardTitle>
        <CardDescription>Berlaku untuk semua akun dengan peran itu. Super Admin selalu punya semua akses.</CardDescription>
      </CardHeader>
      <CardContent>
        <div role="group" aria-label="Pilih peran" className="flex gap-6 overflow-x-auto border-b border-white/15">
          {EDITABLE_ROLES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === role}
              onClick={() => setRole(option)}
              className={cn(
                "flex min-h-11 items-center whitespace-nowrap border-b-2 text-sm font-medium transition-colors",
                option === role ? "border-red-600! text-white" : "border-transparent! text-neutral-400 hover:text-white"
              )}
            >
              {ROLE_LABELS[option]}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-x-12 gap-y-8 lg:grid-cols-2">
          {ACCESS_GROUPS.map((group) => (
            <fieldset key={group.title} disabled={busy} className="min-w-0">
              <legend className="pb-1 text-sm font-semibold text-white">{group.title}</legend>
              <div className="divide-y divide-white/10 border-t border-white/10">
                {group.areas.map((area) => (
                  <label key={area.permission} className="flex cursor-pointer items-start gap-3 py-3">
                    <input
                      type="checkbox"
                      checked={chosen.includes(area.permission)}
                      onChange={(e) => setDraft(switchAccess(chosen, area.permission, e.target.checked))}
                      className="mt-0.5 h-5 w-5 shrink-0 accent-red-600"
                    />
                    <span>
                      <span className="block text-sm font-medium text-white">{area.label}</span>
                      <span className="mt-0.5 block text-sm text-neutral-400">{area.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button onClick={save} disabled={busy || !changed}>
            Simpan akses {ROLE_LABELS[role]}
          </Button>
          {changed && (
            <Button variant="ghost" onClick={() => setDraft(undefined)} disabled={busy}>
              Batalkan
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function PersonRow({ person, busy, send }: { person: AccessPerson; busy: boolean; send: Send }) {
  const [role, setRole] = React.useState(person.role);

  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-white">{person.name}</p>
        <p className="mt-0.5 text-sm tabular-nums text-neutral-400">{person.memberNumber ?? "Tanpa nomor anggota"}</p>
      </div>
      {person.role === "super_admin" ? (
        <p className="text-sm text-neutral-400">Super Admin, tidak bisa diubah</p>
      ) : (
        <div className="flex gap-3">
          <select
            aria-label={`Peran ${person.name}`}
            value={role}
            disabled={busy}
            onChange={(e) => setRole(e.target.value as AccessPerson["role"])}
            className={cn(selectClass, "min-w-0 flex-1 sm:w-48 sm:flex-none")}
          >
            {EDITABLE_ROLES.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option]}
              </option>
            ))}
            <option value="member">Anggota biasa</option>
          </select>
          <Button
            variant="outline"
            disabled={busy || role === person.role}
            onClick={() => send("POST", { userId: person.userId, role })}
          >
            Simpan
          </Button>
        </div>
      )}
    </li>
  );
}

function StaffList({ people, busy, send }: { people: AccessPerson[]; busy: boolean; send: Send }) {
  const [userId, setUserId] = React.useState("");
  const [role, setRole] = React.useState<EditableRole>("treasurer");
  const members = people.filter((p) => p.role === "member");

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await send("POST", { userId, role })) setUserId("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Akun pengurus</CardTitle>
        <CardDescription>Peran baru langsung berlaku. Pengurus itu cukup memuat ulang halaman.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-white/10 border-t border-white/10">
          {people
            .filter((p) => p.role !== "member")
            .map((person) => (
              <PersonRow key={`${person.userId}-${person.role}`} person={person} busy={busy} send={send} />
            ))}
        </ul>

        <form onSubmit={add} className="mt-6 space-y-3 border-t border-white/10 pt-6">
          <h4 className="text-sm font-semibold text-white">Tambah pengurus</h4>
          {members.length ? (
            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                aria-label="Anggota"
                required
                value={userId}
                disabled={busy}
                onChange={(e) => setUserId(e.target.value)}
                className={cn(selectClass, "min-w-0 sm:flex-1")}
              >
                <option value="">Pilih anggota</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {[m.name, m.memberNumber].filter(Boolean).join(", ")}
                  </option>
                ))}
              </select>
              <select
                aria-label="Peran baru"
                value={role}
                disabled={busy}
                onChange={(e) => setRole(e.target.value as EditableRole)}
                className={cn(selectClass, "sm:w-48")}
              >
                {EDITABLE_ROLES.map((option) => (
                  <option key={option} value={option}>
                    {ROLE_LABELS[option]}
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={busy || !userId}>
                Jadikan pengurus
              </Button>
            </div>
          ) : (
            <p className="text-sm text-neutral-400">
              Belum ada anggota yang bisa dipilih. Setujui pendaftarannya dulu di Review Pendaftaran.
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

export default function AdminAccessPage() {
  const [data, setData] = React.useState<AccessData | null>(() => lastAdminData<AccessData>(DATA_URL) ?? null);
  const [failed, setFailed] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);

  const load = React.useCallback(async () => {
    const json = await loadAdminData<AccessData>(DATA_URL).catch(() => null);
    if (json?.success && json.data) setData(json.data);
    setFailed(!json?.success);
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request
    load();
  }, [load]);

  const send: Send = async (method, body) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await sendAdminChange(DATA_URL, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      setNotice({ ok: json.success, text: json.message });
      if (json.success) await load();
      return json.success;
    } catch {
      setNotice({ ok: false, text: "Perubahan belum tersimpan. Periksa koneksi lalu coba lagi." });
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-8">
      <PageTitle title="Hak akses">Atur apa yang boleh dilakukan pengurus, dan siapa yang menjadi pengurus.</PageTitle>

      {notice && (
        <p
          role={notice.ok ? "status" : "alert"}
          className={cn(
            "sticky top-4 z-20 border-l-2 bg-[#171b28] p-4 text-sm",
            notice.ok ? "border-emerald-500! text-emerald-200" : "border-red-500! text-red-200"
          )}
        >
          {notice.text}
        </p>
      )}
      {failed && <LoadError what="hak akses" onRetry={load} />}

      {data ? (
        <>
          <RoleAccessForm data={data} busy={busy} send={send} />
          <StaffList people={data.people} busy={busy} send={send} />
        </>
      ) : (
        !failed && <ListPlaceholder label="Memuat hak akses" rows={4} />
      )}
    </div>
  );
}
