"use client";

import * as React from "react";
import { LoadError } from "@/components/ui/notice";
import { ChangePasswordCard } from "@/components/member/change-password-card";
import {
  Feedback,
  Field,
  ListPlaceholder,
  PageHeader,
  Section,
  TextArea,
  TextInput,
  primaryButton,
} from "@/components/member/page-parts";
import { useMember } from "@/context/member-context";

export default function MemberProfilePage() {
  const { member, loading: memberLoading, refreshMember } = useMember();
  const [saved, setSaved] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [form, setForm] = React.useState({
    fullName: "",
    displayName: "",
    email: "",
    phoneNumber: "",
    city: "",
    bloodType: "",
    motorcycleModel: "",
    motorcyclePlate: "",
    motorcycleYear: "2024",
    emergencyContactName: "",
    emergencyContactPhone: "",
    bio: "",
  });

  // Populate form with authenticated member data when loaded
  React.useEffect(() => {
    if (member) {
      setForm({
        fullName: member.fullName || "",
        displayName: member.displayName || "",
        email: member.email || "",
        phoneNumber: member.phoneNumber || "",
        city: member.city || "",
        bloodType: member.bloodType || "",
        motorcycleModel: member.motorcycleModel || "",
        motorcyclePlate: member.motorcyclePlate || "",
        motorcycleYear: String(member.motorcycleYear || "2024"),
        emergencyContactName: member.emergencyContactName || "",
        emergencyContactPhone: member.emergencyContactPhone || "",
        bio: member.bio || "",
      });
    }
  }, [member]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/member/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const json = await res.json();
      if (json.success) {
        setSaved(true);
        await refreshMember();
        setTimeout(() => setSaved(false), 4000);
      } else {
        setErrorMsg(json.message || "Gagal memperbarui profil.");
      }
    } catch (err) {
      console.error("Save profile error:", err);
      setErrorMsg("Terjadi kendala jaringan saat menyimpan profil.");
    } finally {
      setSaving(false);
    }
  };

  if (!member) {
    return memberLoading ? (
      <ListPlaceholder label="Memuat profil" />
    ) : (
      // Saving an empty form would overwrite the stored profile
      <LoadError what="profil Anda" onRetry={refreshMember} />
    );
  }

  return (
    <div className="max-w-4xl space-y-10 text-neutral-200">
      <PageHeader
        title="Profil Anda"
        description="Pastikan nomor WhatsApp dan kontak darurat selalu benar. Pengurus memakainya saat touring."
      />

      <form onSubmit={handleSubmit} className="space-y-10">
        <Section title="Data diri">
          <div className="grid grid-cols-1 gap-6 pt-5 sm:grid-cols-2">
            <Field id="fullName" label="Nama lengkap">
              <TextInput
                id="fullName"
                required
                autoComplete="name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </Field>
            <Field id="displayName" label="Nama panggilan (opsional)">
              <TextInput
                id="displayName"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              />
            </Field>
            <Field id="email" label="Email" hint="Hubungi pengurus untuk mengganti email.">
              <TextInput id="email" value={form.email} disabled />
            </Field>
            <Field id="phoneNumber" label="Nomor WhatsApp">
              <TextInput
                id="phoneNumber"
                type="tel"
                required
                autoComplete="tel"
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              />
            </Field>
            <Field id="city" label="Kota domisili">
              <TextInput
                id="city"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </Field>
            <Field id="bloodType" label="Golongan darah (opsional)">
              <TextInput
                id="bloodType"
                placeholder="Contoh: O+"
                value={form.bloodType}
                onChange={(e) => setForm({ ...form, bloodType: e.target.value })}
              />
            </Field>
            <Field id="bio" label="Tentang Anda (opsional)" className="sm:col-span-2">
              <TextArea
                id="bio"
                rows={3}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
              />
            </Field>
          </div>
        </Section>

        <Section title="Motor">
          <div className="grid grid-cols-1 gap-6 pt-5 sm:grid-cols-2">
            <Field id="motorcycleModel" label="Merek dan tipe">
              <TextInput
                id="motorcycleModel"
                placeholder="Contoh: Kawasaki Versys 650"
                value={form.motorcycleModel}
                onChange={(e) => setForm({ ...form, motorcycleModel: e.target.value })}
              />
            </Field>
            <Field id="motorcyclePlate" label="Nomor polisi">
              <TextInput
                id="motorcyclePlate"
                placeholder="Contoh: KB 1234 AB"
                value={form.motorcyclePlate}
                onChange={(e) => setForm({ ...form, motorcyclePlate: e.target.value })}
              />
            </Field>
          </div>
        </Section>

        <Section title="Kontak darurat">
          <div className="grid grid-cols-1 gap-6 pt-5 sm:grid-cols-2">
            <Field id="emergencyContactName" label="Nama">
              <TextInput
                id="emergencyContactName"
                placeholder="Keluarga atau kerabat terdekat"
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
              />
            </Field>
            <Field id="emergencyContactPhone" label="Nomor telepon">
              <TextInput
                id="emergencyContactPhone"
                type="tel"
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
              />
            </Field>
          </div>
        </Section>

        <div className="space-y-4">
          {saved && <Feedback type="success">Profil tersimpan.</Feedback>}
          {errorMsg && <Feedback type="error">{errorMsg}</Feedback>}
          <button type="submit" disabled={saving} className={`${primaryButton} min-h-12 w-full sm:w-auto`}>
            {saving ? "Menyimpan..." : "Simpan profil"}
          </button>
        </div>
      </form>

      <ChangePasswordCard />
    </div>
  );
}
