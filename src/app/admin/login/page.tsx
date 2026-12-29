"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Shield, KeyRound, Mail, AlertCircle, Loader2, ArrowRight, Lock, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0b0d14] px-4 py-12 text-[#f1f5f9] relative overflow-hidden selection:bg-red-600 selection:text-white">
      {/* Background cosmic radial glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-red-600/10 via-neutral-500/5 to-transparent blur-[120px] rounded-full pointer-events-none" />

      {/* Top Logo */}
      <Link href="/" className="mb-6 flex flex-col items-center gap-2 group relative z-10 text-center">
        <Image
          src="/logo.png"
          alt="Borneo Brotherhood"
          width={260}
          height={58}
          priority
          className="h-14 sm:h-16 w-auto object-contain transition-transform group-hover:scale-105 drop-shadow-[0_2px_14px_rgba(239,68,68,0.35)]"
        />
        <span className="text-[10px] tracking-widest text-red-400 font-mono uppercase font-semibold flex items-center justify-center gap-1.5">
          Executive Control Desk <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30 font-mono">HQ</span>
        </span>
      </Link>

      <main className="w-full max-w-md relative z-10">
        <Card className="border-white/[0.08] bg-[#131724] shadow-2xl backdrop-blur-md text-[#f1f5f9]">
          <CardHeader className="space-y-1.5 text-center pb-4">
            <div className="mx-auto mb-1 flex h-10 w-10 items-center justify-center rounded-xl bg-red-950/60 border border-red-500/30 text-red-400">
              <Lock className="h-5 w-5" />
            </div>
            <CardTitle className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Login Pengurus & Admin
            </CardTitle>
            <CardDescription className="text-xs text-slate-400">
              Akses terbatas khusus Dewan Pengurus, Tim Sekretariat & Bendahara Komunitas.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMessage && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 p-3 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-email" className="text-xs font-medium text-slate-300">
                  Email Administrator HQ
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <Input
                    id="admin-email"
                    type="email"
                    placeholder="admin@brotherhood.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9 h-10 text-xs bg-[#171b29] border-white/10 text-white placeholder-slate-500 focus:border-red-500/50"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="admin-password" className="text-xs font-medium text-slate-300">
                    Kata Sandi Keamanan
                  </Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Bantuan sandi?
                  </Link>
                </div>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <Input
                    id="admin-password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 h-10 text-xs bg-[#171b29] border-white/10 text-white placeholder-slate-500 focus:border-red-500/50"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-10 font-semibold text-xs bg-red-600 hover:bg-red-700 text-white shadow-[0_0_15px_rgba(220,38,38,0.35)] mt-2 transition-all"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    <span>Mengautentikasi Sesi HQ...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk ke Panel Pengurus</span>
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="flex flex-col gap-3 pt-0 text-center">
            <div className="w-full pt-3 border-t border-white/[0.06]">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-red-500" />
                <span>Bukan pengurus? Masuk sebagai Anggota Komunitas</span>
              </Link>
            </div>
          </CardFooter>
        </Card>
      </main>

      {/* Footer Back Link */}
      <p className="mt-6 text-center text-xs text-slate-400 relative z-10">
        <Link href="/" className="text-slate-400 hover:text-white transition-colors">
          &larr; Kembali ke Website Publik
        </Link>
      </p>
    </div>
  );
}
