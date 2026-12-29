"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { authErrorMessage } from "@/lib/auth/messages";

const MIN_LENGTH = 6;

type Status = "checking" | "ready" | "invalid" | "done";

export default function ResetPasswordPage() {
  const [status, setStatus] = React.useState<Status>("checking");
  const [password, setPassword] = React.useState("");
  const [confirmation, setConfirmation] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;

    async function openSession() {
      // The emailed link carries the session in the URL fragment
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      const supabase = createClient();

      if (accessToken && refreshToken) {
        window.history.replaceState(null, "", window.location.pathname);
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        return !error;
      }
      if (hash.get("error")) return false;

      const { data } = await supabase.auth.getSession();
      return !!data.session;
    }

    openSession()
      .catch(() => false)
      .then((ok) => {
        if (active) setStatus((prev) => (prev === "checking" ? (ok ? "ready" : "invalid") : prev));
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (password.length < MIN_LENGTH) {
      setErrorMessage(`Kata sandi minimal ${MIN_LENGTH} karakter.`);
      return;
    }
    if (password !== confirmation) {
      setErrorMessage("Kedua kata sandi belum sama.");
      return;
    }

    setSaving(true);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) setErrorMessage(authErrorMessage(error));
      else setStatus("done");
    } catch {
      setErrorMessage("Kata sandi belum tersimpan. Periksa koneksi internet Anda lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-white/10 bg-asphalt/80 shadow-2xl backdrop-blur-md">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="text-2xl font-display font-black uppercase text-bone">
          Kata Sandi Baru
        </CardTitle>
        <CardDescription className="text-xs text-bone-muted">
          Buat kata sandi baru untuk akun Anda.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {status === "checking" && (
          <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-bone-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Memeriksa tautan...
          </p>
        )}

        {status === "invalid" && (
          <div className="space-y-4 py-4 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
            <p className="text-sm text-bone">Tautan ini tidak berlaku atau sudah kedaluwarsa.</p>
            <Link href="/forgot-password" className="block">
              <Button className="w-full">Minta Tautan Baru</Button>
            </Link>
          </div>
        )}

        {status === "done" && (
          <div role="status" className="space-y-4 py-4 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
            <p className="text-sm text-bone">Kata sandi berhasil diperbarui.</p>
            <Link href="/member" className="block">
              <Button className="w-full">Buka Portal Anggota</Button>
            </Link>
          </div>
        )}

        {status === "ready" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <p role="alert" className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 p-3 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {errorMessage}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="new-password">Kata Sandi Baru</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Ulangi Kata Sandi Baru</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full gap-2" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              <span>Simpan Kata Sandi</span>
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
