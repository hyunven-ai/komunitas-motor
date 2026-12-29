import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Card, CardHeader, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const metadata = {
  title: "Verifikasi KTA",
  description: "Periksa keaslian Kartu Tanda Anggota Borneo Brotherhood dengan nomor anggota.",
};

async function openCard(formData: FormData) {
  "use server";
  const number = String(formData.get("nomor") ?? "").trim();
  redirect(number ? `/verify/card/${encodeURIComponent(number)}` : "/verify");
}

export default function VerifyPage() {
  return (
    <div className="min-h-screen bg-charcoal text-bone flex flex-col items-center justify-center p-4">
      <Image
        src="/logo.png"
        alt="Borneo Brotherhood"
        width={260}
        height={58}
        priority
        className="mb-6 h-14 sm:h-16 w-auto object-contain"
      />

      <Card className="w-full max-w-md border-muted-gold/40 bg-asphalt/90 shadow-2xl">
        <CardHeader className="text-center space-y-2">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-gold" />
          <h1 className="text-xl font-display font-black uppercase text-bone">Verifikasi KTA</h1>
          <CardDescription className="text-sm text-bone-muted">
            Masukkan nomor anggota yang tertera di kartu, atau pindai kode QR di kartu dengan kamera HP.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form action={openCard} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nomor">Nomor Anggota</Label>
              <Input
                id="nomor"
                name="nomor"
                placeholder="Contoh: BMC-2026-0001"
                autoComplete="off"
                maxLength={60}
                required
              />
            </div>
            <Button type="submit" className="w-full">
              Periksa Kartu
            </Button>
          </form>
        </CardContent>

        <CardFooter className="border-t border-white/5 pt-4">
          <Link
            href="/"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 text-sm text-bone-muted hover:text-bone"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
