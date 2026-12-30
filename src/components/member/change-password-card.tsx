"use client";

import * as React from "react";
import Link from "next/link";
import {
  Feedback,
  Field,
  Section,
  TextInput,
  secondaryButton,
  textLink,
} from "@/components/member/page-parts";
import { authErrorMessage } from "@/lib/auth/messages";
import { newPasswordProblem } from "@/lib/auth/password";
import { createClient } from "@/lib/supabase/client";

const EMPTY = { current: "", next: "", confirmation: "" };

const FIELDS = [
  { key: "current", label: "Kata sandi saat ini", autoComplete: "current-password" },
  { key: "next", label: "Kata sandi baru", autoComplete: "new-password" },
  { key: "confirmation", label: "Ulangi kata sandi baru", autoComplete: "new-password" },
] as const;

/** Change the password. Returns the problem to show, or null when it was changed. */
async function changePassword(current: string, next: string): Promise<string | null> {
  const { auth } = createClient();
  const { data } = await auth.getUser();
  if (!data.user?.email) return "Sesi Anda sudah berakhir. Silakan masuk kembali.";

  // Someone who finds an open session must not be able to take over the account
  const check = await auth.signInWithPassword({ email: data.user.email, password: current });
  if (check.error) {
    return check.error.code === "invalid_credentials"
      ? "Kata sandi saat ini salah."
      : authErrorMessage(check.error);
  }

  const { error } = await auth.updateUser({ password: next });
  if (error) return authErrorMessage(error);

  // Other devices have to sign in again with the new password
  await auth.signOut({ scope: "others" });
  return null;
}

export function ChangePasswordCard() {
  const [values, setValues] = React.useState(EMPTY);
  const [saving, setSaving] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const invalid = newPasswordProblem(values.next, values.confirmation);
    setProblem(invalid);
    if (invalid) return;

    setSaving(true);
    try {
      const failed = await changePassword(values.current, values.next);
      setProblem(failed);
      if (!failed) {
        setSaved(true);
        setValues(EMPTY);
      }
    } catch {
      setProblem("Kata sandi belum tersimpan. Periksa koneksi internet Anda lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section id="kata-sandi" title="Ganti kata sandi">
      <form onSubmit={handleSubmit} className="space-y-6 pt-5">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          {FIELDS.map(({ key, label, autoComplete }) => (
            <Field key={key} id={`password-${key}`} label={label}>
              <TextInput
                id={`password-${key}`}
                type="password"
                autoComplete={autoComplete}
                required
                value={values[key]}
                onChange={(e) => setValues({ ...values, [key]: e.target.value })}
              />
            </Field>
          ))}
        </div>
        {saved && (
          <Feedback type="success">Kata sandi berhasil diganti. Perangkat lain perlu masuk kembali.</Feedback>
        )}
        {problem && <Feedback type="error">{problem}</Feedback>}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <button type="submit" disabled={saving} className={secondaryButton}>
            {saving ? "Menyimpan..." : "Simpan kata sandi"}
          </button>
          <Link href="/forgot-password" className={textLink}>
            Lupa kata sandi saat ini?
          </Link>
        </div>
      </form>
    </Section>
  );
}
