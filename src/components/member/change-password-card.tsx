"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage } from "@/lib/auth/messages";
import { newPasswordProblem } from "@/lib/auth/password";
import { createClient } from "@/lib/supabase/client";

const EMPTY = { current: "", next: "", confirmation: "" };

const FIELDS = [
  { key: "current", label: "Kata Sandi Saat Ini", autoComplete: "current-password" },
  { key: "next", label: "Kata Sandi Baru", autoComplete: "new-password" },
  { key: "confirmation", label: "Ulangi Kata Sandi Baru", autoComplete: "new-password" },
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
    <Card id="kata-sandi" className="border-white/10 bg-asphalt/60 scroll-mt-24">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-muted-gold" />
          <span>Ganti Kata Sandi</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {saved && (
            <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/60 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Kata sandi berhasil diganti. Perangkat lain perlu masuk kembali.
            </p>
          )}
          {problem && (
            <p role="alert" className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/60 p-3 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {problem}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {FIELDS.map(({ key, label, autoComplete }) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`password-${key}`}>{label}</Label>
                <Input
                  id={`password-${key}`}
                  type="password"
                  autoComplete={autoComplete}
                  required
                  value={values[key]}
                  onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/forgot-password" className="text-xs text-muted-gold hover:underline">
              Lupa kata sandi saat ini?
            </Link>
            <Button type="submit" disabled={saving} className="gap-2 font-bold">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              <span>Simpan Kata Sandi</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
