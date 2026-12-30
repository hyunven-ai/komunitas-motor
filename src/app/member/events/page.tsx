"use client";

import * as React from "react";
import Link from "next/link";
import { LoadError } from "@/components/ui/notice";
import { Modal } from "@/components/member/modal";
import {
  DateBlock,
  Feedback,
  ListPlaceholder,
  PageHeader,
  Section,
  StatusText,
  primaryButton,
  secondaryButton,
  type Tone,
} from "@/components/member/page-parts";
import { isEventPast } from "@/lib/event-schedule";
import { formatRupiah } from "@/lib/utils";
import { clearMemberData, lastMemberData, loadMemberData } from "@/lib/member-data";

interface MemberEventItem {
  id: string;
  title: string;
  status?: string;
  description: string;
  locationName: string;
  startTime: string;
  endTime: string;
  capacity: number;
  fee: number;
  registeredCount: number;
  isRegistered: boolean;
  invoiceId?: string;
  invoiceNumber?: string;
  invoiceStatus?: "unpaid" | "submitted" | "paid" | "rejected";
  invoiceAmount?: number;
  isPastDeadline: boolean;
  isFull: boolean;
}

function cleanDescription(desc?: string): string {
  return (desc || "").replace(/<!--[\s\S]*?-->/g, "").trim();
}

function formatSchedule(start: string): string {
  const date = new Date(start);
  const day = date.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time} WIB`;
}

const feeText = (event: MemberEventItem) => (event.fee === 0 ? "Gratis untuk anggota" : formatRupiah(event.fee));

function eventStatus(event: MemberEventItem): { tone: Tone; text: string } {
  if (event.status === "cancelled") return { tone: "bad", text: "Dibatalkan" };
  if (event.isRegistered) {
    if (event.fee === 0) return { tone: "good", text: "Anda terdaftar" };
    if (event.invoiceStatus === "paid") return { tone: "good", text: "Anda terdaftar, iuran lunas" };
    if (event.invoiceStatus === "submitted") return { tone: "attention", text: "Bukti bayar sedang diperiksa" };
    if (event.invoiceStatus === "rejected") return { tone: "bad", text: "Bukti bayar ditolak, kirim ulang" };
    return { tone: "attention", text: "Anda terdaftar, iuran belum dibayar" };
  }
  if (event.isPastDeadline) return { tone: "neutral", text: "Pendaftaran ditutup" };
  if (event.isFull) return { tone: "neutral", text: "Kuota penuh" };
  return { tone: "good", text: "Pendaftaran dibuka" };
}

function EventAction({ event, onRegister }: { event: MemberEventItem; onRegister: () => void }) {
  if (event.status === "cancelled") return null;

  if (event.isRegistered) {
    if (event.fee === 0 || event.invoiceStatus === "paid") {
      return (
        <Link href={`/member/attendance?eventId=${event.id}`} className={secondaryButton}>
          Tiket dan QR
        </Link>
      );
    }
    if (event.invoiceStatus === "submitted") {
      return (
        <Link href="/member/payments" className={secondaryButton}>
          Cek tagihan
        </Link>
      );
    }
    return (
      <Link
        href={event.invoiceId ? `/member/payments/${event.invoiceId}` : "/member/payments"}
        className={primaryButton}
      >
        Bayar {formatRupiah(event.invoiceAmount ?? event.fee)}
      </Link>
    );
  }

  if (event.isPastDeadline || event.isFull) return null;
  return (
    <button type="button" onClick={onRegister} className={primaryButton}>
      Daftar
    </button>
  );
}

function EventRow({
  event,
  past = false,
  onRegister,
}: {
  event: MemberEventItem;
  past?: boolean;
  onRegister: () => void;
}) {
  const status = eventStatus(event);
  const description = cleanDescription(event.description);

  return (
    <li className="flex gap-5 py-6 sm:gap-8">
      <DateBlock value={event.startTime} muted={past} />
      <div className="flex min-w-0 flex-1 flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-8">
        <div className="min-w-0">
          <h4 className="text-lg font-semibold leading-snug text-white sm:text-xl">
            <Link href={`/member/events/${event.id}`} className="underline-offset-4 hover:underline">
              {event.title}
            </Link>
          </h4>
          <p className="mt-1 text-sm text-neutral-400">
            {[formatSchedule(event.startTime), event.locationName].filter(Boolean).join(", ")}
          </p>
          {!past && description && (
            <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-relaxed text-neutral-300">{description}</p>
          )}
          <p className="mt-2">
            <StatusText tone={status.tone}>{status.text}</StatusText>
          </p>
          {!past && (
            <p className="mt-1 text-sm text-neutral-400">
              {feeText(event)}, {event.registeredCount}
              {event.capacity ? ` dari ${event.capacity}` : ""} rider terdaftar
            </p>
          )}
        </div>
        <div className="shrink-0 empty:hidden">
          <EventAction event={event} onRegister={onRegister} />
        </div>
      </div>
    </li>
  );
}

const EVENTS_URL = "/api/member/events";

export default function MemberEventsPage() {
  const [events, setEvents] = React.useState(() => lastMemberData<MemberEventItem[]>(EVENTS_URL) ?? []);
  const [loading, setLoading] = React.useState(!lastMemberData(EVENTS_URL));
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [registering, setRegistering] = React.useState(false);
  const [confirmEvent, setConfirmEvent] = React.useState<MemberEventItem | null>(null);
  const [registerError, setRegisterError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const fetchEvents = React.useCallback(async () => {
    try {
      setEvents(await loadMemberData<MemberEventItem[]>(EVENTS_URL));
      setLoadFailed(false);
    } catch (err) {
      console.error("Gagal memuat event:", err);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const openConfirmation = (event: MemberEventItem) => {
    setSuccessMessage(null);
    setRegisterError(null);
    setConfirmEvent(event);
  };

  const handleRegister = async () => {
    if (!confirmEvent) return;
    setRegistering(true);
    setRegisterError(null);

    try {
      const res = await fetch("/api/member/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: confirmEvent.id }),
      });

      const json = await res.json();
      if (json.success) {
        setSuccessMessage(json.message);
        setConfirmEvent(null);
        clearMemberData();
        await fetchEvents();
      } else {
        setRegisterError(json.message || "Gagal mendaftar event.");
      }
    } catch (err) {
      console.error("Register event error:", err);
      setRegisterError("Pendaftaran belum terkirim. Periksa koneksi internet Anda.");
    } finally {
      setRegistering(false);
    }
  };

  const isPast = (e: MemberEventItem) =>
    e.status === "completed" || isEventPast({ start_time: e.startTime, end_time: e.endTime });
  const upcoming = events.filter((e) => !isPast(e));
  const past = events.filter(isPast).reverse();

  return (
    <div className="space-y-10 text-neutral-200">
      <PageHeader title="Agenda touring" description="Daftar touring dan kopi darat dari halaman ini." />

      {successMessage && (
        <Feedback type="success" onClose={() => setSuccessMessage(null)}>
          {successMessage}
        </Feedback>
      )}

      {loadFailed && !loading ? (
        <LoadError what="agenda event" onRetry={fetchEvents} />
      ) : (
        <Section title="Akan datang">
          {loading ? (
            <ListPlaceholder label="Memuat agenda" />
          ) : upcoming.length > 0 ? (
            <ul className="divide-y divide-white/10">
              {upcoming.map((event) => (
                <EventRow key={event.id} event={event} onRegister={() => openConfirmation(event)} />
              ))}
            </ul>
          ) : (
            <div className="py-6">
              <p className="text-lg font-semibold text-white">Belum ada touring yang dijadwalkan.</p>
              <p className="mt-1 text-sm text-neutral-400">Jadwal baru dari pengurus akan muncul di sini.</p>
            </div>
          )}
        </Section>
      )}

      {past.length > 0 && !loadFailed && (
        <Section title="Sudah lewat">
          <ul className="divide-y divide-white/10">
            {past.map((event) => (
              <EventRow key={event.id} event={event} past onRegister={() => openConfirmation(event)} />
            ))}
          </ul>
        </Section>
      )}

      {confirmEvent && (
        <Modal title="Daftar touring" busy={registering} onClose={() => setConfirmEvent(null)}>
          <p className="text-lg font-semibold text-white">{confirmEvent.title}</p>
          <dl className="mt-4 divide-y divide-white/10 border-y border-white/10 text-sm">
            {[
              ["Waktu", formatSchedule(confirmEvent.startTime)],
              ["Titik kumpul", confirmEvent.locationName],
              ["Iuran", feeText(confirmEvent)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-3">
                <dt className="shrink-0 text-neutral-400">{label}</dt>
                <dd className="text-right font-medium text-white">{value || "-"}</dd>
              </div>
            ))}
          </dl>
          {confirmEvent.fee > 0 && (
            <p className="mt-4 text-sm leading-relaxed text-neutral-400">
              Tagihan dibuat otomatis setelah Anda mendaftar. Bayar lewat menu Invoice &amp; Iuran.
            </p>
          )}
          {registerError && (
            <div className="mt-4">
              <Feedback type="error">{registerError}</Feedback>
            </div>
          )}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={registering}
              onClick={() => setConfirmEvent(null)}
              className={secondaryButton}
            >
              Batal
            </button>
            <button type="button" disabled={registering} onClick={handleRegister} className={primaryButton}>
              {registering ? "Mendaftarkan..." : "Ya, daftarkan saya"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
