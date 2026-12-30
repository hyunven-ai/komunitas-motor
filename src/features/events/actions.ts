"use server";

import { checkAccess, currentStaffId, STAFF_ONLY } from "@/lib/permissions/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { auditStaff } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { eventFormSchema, type EventFormInput, checkinTokenSchema, type CheckinTokenInput } from "./schemas";

export interface ActionResult<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: Record<string, string[]>;
}

export interface CheckinResultData {
  memberName: string;
  memberNumber: string;
  checkedInAt: string;
  method: "qr_scan" | "manual";
}

const EVENT_MISSING = "Event tidak ditemukan. Muat ulang halaman.";

/** Times typed in a form carry no zone and mean WIB; the database stores an absolute time */
function toInstant(value: string): string {
  const zoned = /(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}+07:00`;
  return new Date(zoned).toISOString();
}

/** Message for an impossible schedule, or null when it is fine */
function checkSchedule(data: Partial<EventFormInput>): string | null {
  const times = [data.startTime, data.endTime, data.registrationDeadline].filter((t) => !!t) as string[];
  if (times.some((t) => Number.isNaN(Date.parse(t)))) return "Format tanggal event tidak dikenali.";
  if (data.startTime && data.endTime && toInstant(data.startTime) >= toInstant(data.endTime)) {
    return "Waktu selesai event harus setelah waktu mulai.";
  }
  if (
    data.hasRegistrationDeadline !== false &&
    data.registrationDeadline &&
    data.endTime &&
    toInstant(data.registrationDeadline) > toInstant(data.endTime)
  ) {
    return "Batas pendaftaran tidak boleh melewati waktu selesai event.";
  }
  return null;
}

/** Readable message for a failed save */
function saveError(error: { code?: string; message: string }): string {
  return error.code === "23505" ? "Slug URL ini sudah dipakai event lain. Ganti slug lalu simpan lagi." : error.message;
}

/**
 * Concurrency-safe event registration Server Action
 */
export async function registerForEventAction(
  eventId: string,
  memberId: string,
  notes?: string
): Promise<ActionResult<{ registrationId: string; invoiceNumber?: string }>> {
  const isMock =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

  if (isMock) {
    const mockRegId = `reg_${Date.now().toString().slice(-6)}`;
    const mockInvNum = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${mockRegId.slice(-4)}`;
    return {
      success: true,
      message: "Pendaftaran event berhasil! (Mode Pengujian Lokal)",
      data: {
        registrationId: mockRegId,
        invoiceNumber: mockInvNum,
      },
    };
  }

  try {
    const supabase = await createClient();

    // Invoke PostgreSQL atomic registration function defined in migration
    const { data: regId, error } = await supabase.rpc("register_for_event_atomic", {
      p_event_id: eventId,
      p_member_id: memberId,
      p_notes: notes || null,
    });

    if (error) {
      return {
        success: false,
        message: error.message || "Gagal mendaftar event.",
      };
    }

    return {
      success: true,
      message: "Pendaftaran event berhasil dikonfirmasi.",
      data: {
        registrationId: regId,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return { success: false, message: msg };
  }
}

/**
 * Server-side QR Token verification and atomic check-in
 */
export async function verifyAndCheckinAction(
  input: CheckinTokenInput
): Promise<ActionResult<CheckinResultData>> {
  const access = await checkAccess("checkin_attendance");
  if ("refusal" in access) return access.refusal;

  const validation = checkinTokenSchema.safeParse(input);
  if (!validation.success) {
    return {
      success: false,
      message: "Token QR tidak valid.",
      errors: validation.error.flatten().fieldErrors,
    };
  }

  const { eventId, tokenHash } = validation.data;
  const isMock =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

  if (isMock) {
    // Development mock responses based on token contents
    if (tokenHash.includes("revoked") || tokenHash.includes("invalid")) {
      return {
        success: false,
        message: "Peringatan: Token QR tidak terdaftar atau telah dicabut!",
      };
    }

    if (tokenHash.includes("expired")) {
      return {
        success: false,
        message: "Peringatan: Masa berlaku tiket QR telah kedaluwarsa.",
      };
    }

    return {
      success: true,
      message: "Check-in berhasil diverifikasi!",
      data: {
        memberName: "Bambang Wijaya",
        memberNumber: "BMC-2026-0012",
        checkedInAt: new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }),
        method: "qr_scan",
      },
    };
  }

  try {
    const supabase = createAdminClient();
    const staffId = await currentStaffId();

    if (!staffId) {
      return {
        success: false,
        message: "Sesi panitia tidak valid. Silakan login kembali.",
      };
    }

    // Call atomic PostgreSQL function from migration
    const { data, error } = await supabase.rpc("verify_and_checkin_atomic", {
      p_event_id: eventId,
      p_token_hash: tokenHash,
      p_scanned_by: staffId,
    });

    if (error) {
      return { success: false, message: error.message };
    }

    if (!data.success) {
      return { success: false, message: data.message };
    }

    return {
      success: true,
      message: data.message,
      data: {
        memberName: data.member_name,
        memberNumber: data.member_number,
        checkedInAt: new Date(data.checked_in_at).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }),
        method: "qr_scan",
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return { success: false, message: msg };
  }
}

/**
 * Manual Check-In fallback for authorized staff
 */
export async function manualCheckinAction(
  eventId: string,
  memberId: string,
  notes?: string
): Promise<ActionResult<CheckinResultData>> {
  const access = await checkAccess("checkin_attendance");
  if ("refusal" in access) return access.refusal;

  const isMock =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

  if (isMock) {
    return {
      success: true,
      message: "Check-in manual berhasil dicatat oleh panitia.",
      data: {
        memberName: "Peserta Terdaftar",
        memberNumber: "BMC-2026-MANUAL",
        checkedInAt: new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }),
        method: "manual",
      },
    };
  }

  try {
    const supabase = createAdminClient();
    const staffId = await currentStaffId();

    if (!staffId) {
      return { success: false, message: "Akses ditolak: Panitia belum login." };
    }

    // Check if already checked in
    const { data: existing } = await supabase
      .from("attendance_records")
      .select("id")
      .eq("event_id", eventId)
      .eq("member_id", memberId)
      .maybeSingle();

    if (existing) {
      return { success: false, message: "Peserta ini sudah tercatat hadir sebelumnya." };
    }

    // Record attendance
    const { error: insertErr } = await supabase.from("attendance_records").insert({
      event_id: eventId,
      member_id: memberId,
      scanned_by: staffId,
      method: "manual",
      notes: notes || "Manual check-in oleh Road Captain",
    });

    if (insertErr) {
      return { success: false, message: insertErr.message };
    }

    // Update registration status
    await supabase
      .from("event_registrations")
      .update({ status: "attended" })
      .eq("event_id", eventId)
      .eq("member_id", memberId);

    return {
      success: true,
      message: "Check-in manual berhasil disimpan.",
      data: {
        memberName: "Anggota Terverifikasi",
        memberNumber: "BMC-CONFIRMED",
        checkedInAt: new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }),
        method: "manual",
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
    return { success: false, message: msg };
  }
}

/**
 * Create new event (Admin / Event Officer)
 */
export async function createEventAction(
  data: EventFormInput
): Promise<ActionResult<{ eventId: string; slug: string }>> {
  const access = await checkAccess("manage_events");
  if ("refusal" in access) return access.refusal;

  const validation = eventFormSchema.safeParse(data);
  if (!validation.success) {
    return {
      success: false,
      message: `Data event belum benar: ${validation.error.issues[0].message}`,
      errors: validation.error.flatten().fieldErrors,
    };
  }

  const isMock =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock-project");

  if (isMock) {
    return {
      success: true,
      message: "Event touring baru berhasil diterbitkan! (Mode Pengujian Lokal)",
      data: {
        eventId: `evt_${Date.now()}`,
        slug: validation.data.slug,
      },
    };
  }

  try {
    const supabase = createAdminClient();
    const userId = await currentStaffId();
    if (!userId) return STAFF_ONLY;

    const scheduleError = checkSchedule(validation.data);
    if (scheduleError) return { success: false, message: scheduleError };

    const category = validation.data.category || "Touring Akbar";
    const hasDeadline = validation.data.hasRegistrationDeadline !== false;
    const finalDeadline = (hasDeadline && validation.data.registrationDeadline)
      ? validation.data.registrationDeadline
      : validation.data.endTime;

    let descWithMetadata = validation.data.description
      .replace(/<!--CATEGORY:[\s\S]*?-->/, "")
      .replace(/<!--NO_REGISTRATION_DEADLINE:[\s\S]*?-->/, "")
      .replace(/<!--ITINERARY:[\s\S]*?-->/, "")
      .replace(/<!--INCLUDES:[\s\S]*?-->/, "")
      .replace(/<!--MANDATORY_GEARS:[\s\S]*?-->/, "")
      .trim();

    descWithMetadata += `\n<!--CATEGORY:${category}-->`;
    if (!hasDeadline) {
      descWithMetadata += `\n<!--NO_REGISTRATION_DEADLINE:true-->`;
    }
    if (validation.data.itinerary && validation.data.itinerary.length > 0) {
      descWithMetadata += `\n<!--ITINERARY:${JSON.stringify(validation.data.itinerary)}-->`;
    }
    if (validation.data.includes && validation.data.includes.length > 0) {
      descWithMetadata += `\n<!--INCLUDES:${JSON.stringify(validation.data.includes)}-->`;
    }
    if (validation.data.mandatoryGears && validation.data.mandatoryGears.length > 0) {
      descWithMetadata += `\n<!--MANDATORY_GEARS:${JSON.stringify(validation.data.mandatoryGears)}-->`;
    }

    const payload = {
      title: validation.data.title,
      slug: validation.data.slug,
      description: descWithMetadata,
      cover_image_url: validation.data.coverImageUrl || null,
      location_name: validation.data.locationName,
      location_address: validation.data.locationAddress || null,
      map_link: validation.data.mapLink || null,
      start_time: toInstant(validation.data.startTime),
      end_time: toInstant(validation.data.endTime),
      registration_deadline: toInstant(finalDeadline),
      capacity: validation.data.capacity,
      fee: validation.data.fee,
      status: validation.data.status,
      created_by: userId,
    };

    const { data: inserted, error } = await supabase
      .from("events")
      .insert(payload)
      .select("id, slug")
      .single();

    if (error) {
      return { success: false, message: saveError(error) };
    }

    await auditStaff("CREATE_EVENT", "events", inserted.id, validation.data.title);

    return {
      success: true,
      message: "Event berhasil dipublikasikan.",
      data: {
        eventId: inserted.id,
        slug: inserted.slug,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return { success: false, message: msg };
  }
}

/**
 * Update existing event
 */
export async function updateEventAction(
  eventId: string,
  input: Partial<EventFormInput>
): Promise<ActionResult<{ eventId: string }>> {
  const access = await checkAccess("manage_events");
  if ("refusal" in access) return access.refusal;

  const validation = eventFormSchema.partial().safeParse(input);
  if (!validation.success) {
    return {
      success: false,
      message: `Data event belum benar: ${validation.error.issues[0].message}`,
      errors: validation.error.flatten().fieldErrors,
    };
  }
  const data = validation.data;
  const scheduleError = checkSchedule(data);
  if (scheduleError) return { success: false, message: scheduleError };

  try {
    const supabase = createAdminClient();

    const updatePayload: Record<string, unknown> = {};

    if (data.title !== undefined) updatePayload.title = data.title;
    if (data.slug !== undefined) updatePayload.slug = data.slug;
    if (data.coverImageUrl !== undefined) updatePayload.cover_image_url = data.coverImageUrl || null;
    if (data.locationName !== undefined) updatePayload.location_name = data.locationName;
    if (data.locationAddress !== undefined) updatePayload.location_address = data.locationAddress || null;
    if (data.mapLink !== undefined) updatePayload.map_link = data.mapLink || null;
    if (data.startTime !== undefined) updatePayload.start_time = toInstant(data.startTime);
    if (data.endTime !== undefined) updatePayload.end_time = toInstant(data.endTime);
    if (data.hasRegistrationDeadline === false) {
      if (data.endTime) updatePayload.registration_deadline = toInstant(data.endTime);
    } else if (data.registrationDeadline) {
      updatePayload.registration_deadline = toInstant(data.registrationDeadline);
    }
    if (data.capacity !== undefined) updatePayload.capacity = data.capacity;
    if (data.fee !== undefined) updatePayload.fee = data.fee;
    if (data.status !== undefined) updatePayload.status = data.status;

    if (
      data.description !== undefined ||
      data.category !== undefined ||
      data.itinerary !== undefined ||
      data.includes !== undefined ||
      data.mandatoryGears !== undefined ||
      data.hasRegistrationDeadline !== undefined
    ) {
      // Fetch existing row to preserve other metadata if partially updated
      const { data: existingRow, error: readError } = await supabase
        .from("events")
        .select("description, end_time")
        .eq("id", eventId)
        .maybeSingle();
      if (readError) return { success: false, message: readError.message };
      if (!existingRow) return { success: false, message: EVENT_MISSING };

      const existingDesc = existingRow.description || "";
      if (data.hasRegistrationDeadline === false && !updatePayload.registration_deadline) {
        updatePayload.registration_deadline = existingRow.end_time || new Date().toISOString();
      }

      let cat = data.category;
      if (!cat) {
        const catMatch = existingDesc.match(/<!--CATEGORY:([\s\S]*?)-->/);
        cat = catMatch ? catMatch[1].trim() : "Touring Akbar";
      }

      let itin = data.itinerary;
      if (!itin && itin !== null) {
        const itinMatch = existingDesc.match(/<!--ITINERARY:([\s\S]*?)-->/);
        if (itinMatch) {
          try { itin = JSON.parse(itinMatch[1]); } catch {}
        }
      }

      let inc = data.includes;
      if (!inc && inc !== null) {
        const incMatch = existingDesc.match(/<!--INCLUDES:([\s\S]*?)-->/);
        if (incMatch) {
          try { inc = JSON.parse(incMatch[1]); } catch {}
        }
      }

      let gears = data.mandatoryGears;
      if (!gears && gears !== null) {
        const gearMatch = existingDesc.match(/<!--MANDATORY_GEARS:([\s\S]*?)-->/);
        if (gearMatch) {
          try { gears = JSON.parse(gearMatch[1]); } catch {}
        }
      }

      const rawBase = data.description !== undefined ? data.description : existingDesc;
      let cleanDesc = rawBase
        .replace(/<!--CATEGORY:[\s\S]*?-->/, "")
        .replace(/<!--NO_REGISTRATION_DEADLINE:[\s\S]*?-->/, "")
        .replace(/<!--ITINERARY:[\s\S]*?-->/, "")
        .replace(/<!--INCLUDES:[\s\S]*?-->/, "")
        .replace(/<!--MANDATORY_GEARS:[\s\S]*?-->/, "")
        .trim();

      cleanDesc += `\n<!--CATEGORY:${cat}-->`;
      const isNoDeadline =
        data.hasRegistrationDeadline === false ||
        (data.hasRegistrationDeadline === undefined && /<!--NO_REGISTRATION_DEADLINE:true-->/.test(existingDesc));

      if (isNoDeadline) {
        cleanDesc += `\n<!--NO_REGISTRATION_DEADLINE:true-->`;
      }
      if (itin && itin.length > 0) {
        cleanDesc += `\n<!--ITINERARY:${JSON.stringify(itin)}-->`;
      }
      if (inc && inc.length > 0) {
        cleanDesc += `\n<!--INCLUDES:${JSON.stringify(inc)}-->`;
      }
      if (gears && gears.length > 0) {
        cleanDesc += `\n<!--MANDATORY_GEARS:${JSON.stringify(gears)}-->`;
      }

      updatePayload.description = cleanDesc;
    }


    updatePayload.updated_at = new Date().toISOString();

    const { data: updated, error } = await supabase
      .from("events")
      .update(updatePayload)
      .eq("id", eventId)
      .select("title");

    if (error) return { success: false, message: saveError(error) };
    if (!updated.length) return { success: false, message: EVENT_MISSING };

    await auditStaff("UPDATE_EVENT", "events", eventId, updated[0].title);

    return {
      success: true,
      message: "Event berhasil diperbarui.",
      data: { eventId },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
    return { success: false, message: msg };
  }
}

/**
 * Delete event
 */
export async function deleteEventAction(eventId: string): Promise<ActionResult> {
  const access = await checkAccess("manage_events");
  if ("refusal" in access) return access.refusal;

  try {
    const supabase = createAdminClient();

    const { data: invoices, error: invoiceError } = await supabase
      .from("event_invoices")
      .select("id, payments(status)")
      .eq("event_id", eventId);
    const { data: ledger, error: ledgerError } = await supabase
      .from("finance_transactions")
      .select("id")
      .eq("event_id", eventId)
      .limit(1);
    const readError = invoiceError || ledgerError;
    if (readError) return { success: false, message: readError.message };

    // Money that was received or booked must stay traceable
    const hasPayment = invoices.some((invoice) =>
      invoice.payments.some((payment) => payment.status !== "rejected")
    );
    if (hasPayment || ledger.length) {
      return {
        success: false,
        message:
          "Event ini sudah punya pembayaran atau catatan kas, jadi tidak bisa dihapus. Ubah statusnya menjadi Dibatalkan.",
      };
    }

    // Children first, since the database refuses to remove an event that still has them
    const invoiceIds = invoices.map((invoice) => invoice.id);
    const steps = [
      () => supabase.from("payments").delete().in("invoice_id", invoiceIds),
      () => supabase.from("event_invoices").delete().eq("event_id", eventId),
      () => supabase.from("attendance_records").delete().eq("event_id", eventId),
      () => supabase.from("event_registrations").delete().eq("event_id", eventId),
    ];
    for (const step of invoiceIds.length ? steps : steps.slice(1)) {
      const { error } = await step();
      if (error) return { success: false, message: "Event belum terhapus: " + error.message };
    }

    const { data: deleted, error } = await supabase.from("events").delete().eq("id", eventId).select("title");
    if (error) return { success: false, message: "Event belum terhapus: " + error.message };
    if (!deleted.length) return { success: false, message: EVENT_MISSING };

    await auditStaff("DELETE_EVENT", "events", eventId, deleted[0].title);

    return {
      success: true,
      message: "Event berhasil dihapus.",
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat menghapus event";
    return { success: false, message: msg };
  }
}

