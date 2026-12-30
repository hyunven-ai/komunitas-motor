"use client";

import * as React from "react";
import { downloadCsv } from "@/lib/download-csv";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Search,
  Filter,
  Download,
  ArrowLeft,
  CheckCircle2,
  QrCode,
} from "lucide-react";
import { Badge, Button, Card, PageTitle } from "@/components/admin/ui";
import { NotConnectedNotice } from "@/components/ui/notice";
import { IS_MOCK_MODE } from "@/lib/mock-mode";
import { Input } from "@/components/ui/input";

interface RegItem {
  id: string;
  memberNumber: string;
  fullName: string;
  motorcycle: string;
  plate: string;
  status: "confirmed" | "registered" | "attended" | "cancelled";
  paymentStatus: "paid" | "unpaid";
  registeredAt: string;
}

const SAMPLE_REGS: RegItem[] = [
  {
    id: "reg-01",
    memberNumber: "BMC-2026-0012",
    fullName: "Bambang Wijaya",
    motorcycle: "Kawasaki Versys 650",
    plate: "B 4421 KBR",
    status: "confirmed",
    paymentStatus: "paid",
    registeredAt: "2026-10-14 11:20 WIB",
  },
  {
    id: "reg-02",
    memberNumber: "BMC-2018-0001",
    fullName: "Aryo Perkasa",
    motorcycle: "BMW R1250GS Adv",
    plate: "B 1001 ARY",
    status: "attended",
    paymentStatus: "paid",
    registeredAt: "2026-10-12 09:15 WIB",
  },
  {
    id: "reg-03",
    memberNumber: "BMC-2018-0004",
    fullName: "Hendrik 'Bison'",
    motorcycle: "Honda Africa Twin",
    plate: "B 4400 BSN",
    status: "attended",
    paymentStatus: "paid",
    registeredAt: "2026-10-12 14:30 WIB",
  },
  {
    id: "reg-04",
    memberNumber: "BMC-2020-0033",
    fullName: "Teguh Supriyadi",
    motorcycle: "Honda CB500X",
    plate: "F 3321 SO",
    status: "confirmed",
    paymentStatus: "paid",
    registeredAt: "2026-10-13 16:45 WIB",
  },
];

export default function EventRegistrationsPage() {
  const params = useParams();
  const eventId = (params?.id as string) || "evt-south-2026";
  const [registrations] = React.useState<RegItem[]>(IS_MOCK_MODE ? SAMPLE_REGS : []);
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState("all");

  const filtered = registrations.filter((r) => {
    const matchesFilter = filter === "all" || r.status === filter;
    const matchesSearch =
      r.fullName.toLowerCase().includes(search.toLowerCase()) ||
      r.memberNumber.toLowerCase().includes(search.toLowerCase()) ||
      r.plate.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const exportCSV = () => {
    const headers = ["Member Number,Full Name,Motorcycle,Plate,Status,Payment,Registered At"];
    const rows = filtered.map((r) =>
      [
        r.memberNumber,
        `"${r.fullName}"`,
        `"${r.motorcycle}"`,
        `"${r.plate}"`,
        r.status,
        r.paymentStatus,
        `"${r.registeredAt}"`,
      ].join(",")
    );

    downloadCsv(`participants_${eventId}.csv`, [headers, ...rows].join("\n"));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-white mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Daftar Event</span>
          </Link>
          <PageTitle title="Daftar peserta">Status pembayaran dan kehadiran setiap peserta.</PageTitle>
        </div>

        <div className="flex items-center gap-2">
          <Link href={`/admin/events/${eventId}/attendance`}>
            <Button size="sm" variant="default">
              <QrCode className="h-3.5 w-3.5" />
              <span>Buka Scanner Presensi</span>
            </Button>
          </Link>
          <Button
            size="sm"
            variant="outline"
            onClick={exportCSV}
          >
            <Download className="h-3.5 w-3.5 text-neutral-500" />
            <span>Ekspor CSV</span>
          </Button>
        </div>
      </div>

      <NotConnectedNotice>
        Daftar peserta di halaman ini belum terhubung ke data pendaftaran yang sebenarnya. Jumlah pendaftar tetap bisa
        dilihat di menu Manajemen Event.
      </NotConnectedNotice>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            placeholder="Cari nama peserta, nomor KTA, atau plat nomor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-sm"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="h-4 w-4 text-neutral-500 shrink-0" />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-10 rounded-md border border-white/10 px-3 py-2 text-sm text-white focus:outline-none w-full sm:w-auto"
          >
            <option value="all">Semua Status</option>
            <option value="confirmed">Terkonfirmasi (Lunas)</option>
            <option value="attended">Hadir di Lokasi</option>
            <option value="registered">Belum Bayar</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <Card className="border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-white tabular-nums">
              <tr>
                <th className="py-3 px-4">No. KTA</th>
                <th className="py-3 px-4">Nama Rider</th>
                <th className="py-3 px-4">Motor & Plat</th>
                <th className="py-3 px-4">Waktu Daftar</th>
                <th className="py-3 px-4">Pembayaran</th>
                <th className="py-3 px-4">Status Kehadiran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-white">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-neutral-400">Tidak ada peserta untuk ditampilkan.</td>
                </tr>
              )}
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-3 px-4 tabular-nums font-bold text-white">
                    {item.memberNumber}
                  </td>
                  <td className="py-3 px-4 font-bold text-white">
                    {item.fullName}
                  </td>
                  <td className="py-3 px-4">
                    <span>{item.motorcycle}</span>
                    <span className="block text-xs text-white tabular-nums">{item.plate}</span>
                  </td>
                  <td className="py-3 px-4 text-neutral-400 tabular-nums">
                    {item.registeredAt}
                  </td>
                  <td className="py-3 px-4">
                    {item.paymentStatus === "paid" ? (
                      <Badge variant="success">Lunas</Badge>
                    ) : (
                      <Badge variant="destructive">Belum bayar</Badge>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {item.status === "attended" ? (
                      <Badge variant="default">
                        <CheckCircle2 className="h-3 w-3" /> HADIR
                      </Badge>
                    ) : (
                      <Badge variant="secondary">
                        Terkonfirmasi
                      </Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
