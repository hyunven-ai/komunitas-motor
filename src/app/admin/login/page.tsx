"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/admin/ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { authErrorMessage } from "@/lib/auth/messages";
import { safeRedirectPath } from "@/lib/auth/redirect";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    const isMock =
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

    if (isMock) {
      setTimeout(() => {
        router.push("/admin");
      }, 600);
      return;
    }

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErrorMessage(authErrorMessage(error));
        setLoading(false);
        return;
      }

      if (data?.user) {
        // Strict role validation for admin access
        const { data: roles } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", data.user.id);

        const hasAdminRole = roles?.some((r: { role: string }) =>
          ["super_admin", "chairman", "admin", "treasurer", "event_officer", "moderator"].includes(r.role)
        );

        if (!hasAdminRole) {
          await supabase.auth.signOut();
          setErrorMessage(
            "Akses ditolak: Akun Anda tidak memiliki wewenang administrator pengurus. Silakan masuk melalui Portal Anggota."
          );
          setLoading(false);
          return;
        }

        const target = new URLSearchParams(window.location.search).get("redirectTo");
        router.push(safeRedirectPath(target, ["/admin"], "/admin"));
      }
    } catch {
      setErrorMessage("Gagal menghubungkan ke server autentikasi.");
      setLoading(false);
    }
  };

  return (
    <div className="admin-portal-theme flex min-h-screen flex-col items-center justify-center bg-[#080b10] px-4 py-12 text-white">
      <main className="w-full max-w-sm">
        <Link href="/" className="inline-block" aria-label="Kembali ke situs publik">
          <Image src="/logo.png" alt="Borneo Brotherhood" width={260} height={58} priority className="h-12 w-auto object-contain" />
        </Link>

        <h1 className="mt-10 font-display text-4xl font-bold uppercase leading-tight tracking-tight">Panel pengurus</h1>
        <p className="mt-2 text-sm leading-relaxed text-neutral-400">Khusus pengurus komunitas. Masuk dengan akun pengurus.</p>

        {errorMessage && (
          <p role="alert" className="mt-6 border-l-2 border-red-500! pl-3 text-sm leading-relaxed text-red-300">
            {errorMessage}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="admin-email" className="text-sm font-medium normal-case tracking-normal text-neutral-300">
              Email
            </Label>
            <Input
              id="admin-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 text-base"
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="admin-password" className="text-sm font-medium normal-case tracking-normal text-neutral-300">
                Kata sandi
              </Label>
              <Link href="/forgot-password" className="text-sm text-neutral-400 underline-offset-4 hover:text-white hover:underline">
                Lupa kata sandi?
              </Link>
            </div>
            <Input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 text-base"
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Memeriksa akun..." : "Masuk"}
          </Button>
        </form>

        <div className="mt-8 border-t border-white/10 pt-5 text-sm text-neutral-400">
          Bukan pengurus?{" "}
          <Link href="/login" className="text-white underline underline-offset-4">
            Masuk sebagai anggota
          </Link>
        </div>
      </main>
    </div>
  );
}
