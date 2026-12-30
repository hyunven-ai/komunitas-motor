"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoadError } from "@/components/ui/notice";
import { BankAccounts, type BankAccountInfo } from "@/components/member/bank-accounts";
import {
  BackLink,
  Feedback,
  Field,
  ListPlaceholder,
  PageHeader,
  Section,
  TextInput,
  primaryButton,
  secondaryButton,
} from "@/components/member/page-parts";
import { formatDate, formatRupiah } from "@/lib/utils";
import { paymentSubmissionSchema, type PaymentSubmissionInput } from "@/features/finance/schemas";
import { useMember } from "@/context/member-context";
import { clearMemberData } from "@/lib/member-data";

interface InvoiceData {
  id: string;
  invoiceNumber: string;
  eventId: string;
  eventName: string;
  eventLocation: string;
  eventStartTime: string | null;
  amount: number;
  status: "unpaid" | "submitted" | "paid" | "rejected";
  dueDate: string;
  payments: Array<any>;
  latestPayment?: { status: string; rejection_reason?: string | null } | null;
}

export default function MemberInvoicePaymentPage() {
  const { member } = useMember();
  const params = useParams();
  const invoiceId = (params?.id as string) || "";

  const [loading, setLoading] = React.useState(true);
  const [invoice, setInvoice] = React.useState<InvoiceData | null>(null);
  // Never show an account number that did not come from the server
  const [bankAccounts, setBankAccounts] = React.useState<BankAccountInfo[] | null>(null);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [isUploading, setIsUploading] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitSuccess, setSubmitSuccess] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [uploadedPreview, setUploadedPreview] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PaymentSubmissionInput>({
    resolver: zodResolver(paymentSubmissionSchema),
    defaultValues: {
      invoiceId: invoiceId,
      bankName: "BCA",
      accountName: member?.fullName || "",
      amount: 0,
      proofUrl: "",
      notes: "",
    },
  });

  const currentProofUrl = watch("proofUrl");

  // Fetch invoice details and official bank accounts
  React.useEffect(() => {
    let isMounted = true;

    async function loadData() {
      if (!invoiceId) return;
      try {
        setLoading(true);
        const res = await fetch(`/api/member/invoices?id=${encodeURIComponent(invoiceId)}`);
        const json = await res.json();

        if (isMounted) setLoadFailed(!json.success);
        if (isMounted && json.success) {
          if (json.data?.transferAccounts) {
            setBankAccounts(json.data.transferAccounts);
          }
          const found = (json.data?.invoices || []).find(
            (inv: InvoiceData) => inv.id === invoiceId || inv.invoiceNumber === invoiceId
          );

          if (found) {
            setInvoice(found);
            setValue("invoiceId", found.id);
            setValue("amount", found.amount);
            setSubmitSuccess(found.status === "submitted");
          }
        }
      } catch (err) {
        console.error("Error loading invoice:", err);
        if (isMounted) setLoadFailed(true);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [invoiceId, setValue, reloadKey]);

  React.useEffect(() => {
    if (member?.fullName) {
      setValue("accountName", member.fullName);
    }
  }, [member?.fullName, setValue]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit: 10MB
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage("Ukuran gambar maksimal 10MB");
      return;
    }

    try {
      setIsUploading(true);
      setErrorMessage(null);

      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "proofs");

      const uploadRes = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData.success) {
        throw new Error(uploadData.message || "Gagal mengunggah foto bukti transfer.");
      }

      const fileUrl = uploadData.data?.url || `/uploads/proofs/${file.name}`;
      setValue("proofUrl", fileUrl);
      setUploadedPreview(fileUrl);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal mengunggah file.");
    } finally {
      setIsUploading(false);
    }
  };

  const onSubmit = async (values: PaymentSubmissionInput) => {
    if (!values.proofUrl) {
      setErrorMessage("Harap unggah bukti transfer terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/member/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal mengirim bukti pembayaran.");
      }

      clearMemberData();
      setSubmitSuccess(true);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Terjadi kesalahan sistem.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <ListPlaceholder label="Memuat tagihan" />;

  if (loadFailed) {
    return <LoadError what="tagihan" onRetry={() => setReloadKey((k) => k + 1)} />;
  }

  if (!invoice) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Tagihan tidak ditemukan"
          description="Tautannya mungkin salah, atau Anda belum terdaftar di touring ini."
        />
        <Link href="/member/payments" className={secondaryButton}>
          Lihat semua tagihan
        </Link>
      </div>
    );
  }

  if (invoice.status === "paid" || submitSuccess) {
    const isPaid = invoice.status === "paid";
    return (
      <div className="space-y-8 text-neutral-200">
        <BackLink href="/member/payments">Semua tagihan</BackLink>
        <PageHeader
          title={isPaid ? "Tagihan lunas" : "Bukti terkirim"}
          description={
            isPaid
              ? `Bendahara sudah memeriksa pembayaran ${formatRupiah(invoice.amount)} untuk ${invoice.eventName}.`
              : `Bendahara akan memeriksa pembayaran Anda untuk ${invoice.eventName} dalam 1x24 jam.`
          }
        />
        <Link href="/member/events" className={secondaryButton}>
          Lihat agenda touring
        </Link>
      </div>
    );
  }

  const proof = uploadedPreview || currentProofUrl;

  return (
    <div className="space-y-8 text-neutral-200">
      <BackLink href="/member/payments">Semua tagihan</BackLink>

      <PageHeader
        title="Bayar iuran"
        description={[
          invoice.eventName,
          invoice.dueDate !== "-" && `jatuh tempo ${formatDate(invoice.dueDate)}`,
          invoice.invoiceNumber,
        ]
          .filter(Boolean)
          .join(", ")}
      />

      <div className="border-y border-white/10 py-5">
        <p className="text-sm text-neutral-400">Jumlah tagihan</p>
        <p className="font-display text-4xl font-bold tabular-nums text-white sm:text-5xl">
          {formatRupiah(invoice.amount)}
        </p>
      </div>

      {invoice.status === "rejected" && (
        <Feedback type="error">
          Bukti sebelumnya ditolak
          {invoice.latestPayment?.rejection_reason ? `: ${invoice.latestPayment.rejection_reason}` : ""}. Silakan
          kirim bukti yang baru.
        </Feedback>
      )}

      {/* On a phone the account numbers come first: the transfer happens before the form */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-5 lg:gap-14">
        <div className="lg:order-2 lg:col-span-2">
          <BankAccounts accounts={bankAccounts} />
        </div>

        <div className="lg:order-1 lg:col-span-3">
          <Section title="Kirim bukti transfer">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 pt-5">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <Field id="bankName" label="Bank pengirim" error={errors.bankName?.message}>
                  <TextInput id="bankName" placeholder="Contoh: BCA" {...register("bankName")} />
                </Field>
                <Field id="accountName" label="Nama pemilik rekening" error={errors.accountName?.message}>
                  <TextInput id="accountName" autoComplete="name" {...register("accountName")} />
                </Field>
              </div>

              <Field id="amount" label="Jumlah yang ditransfer (Rp)" error={errors.amount?.message}>
                <TextInput
                  id="amount"
                  type="number"
                  inputMode="numeric"
                  {...register("amount", { valueAsNumber: true })}
                />
              </Field>

              <Field
                id="fileUpload"
                label="Foto atau tangkapan layar bukti transfer"
                hint={isUploading ? "Mengunggah..." : proof ? "Bukti siap dikirim." : "JPG, PNG, atau WEBP, maksimal 10 MB."}
                error={errors.proofUrl?.message}
              >
                {proof && (
                  // eslint-disable-next-line @next/next/no-img-element -- uploaded file on any storage host
                  <img src={proof} alt="Bukti transfer Anda" className="max-h-64 rounded border border-white/10" />
                )}
                <input
                  id="fileUpload"
                  type="file"
                  accept="image/*"
                  disabled={isUploading}
                  onChange={handleFileUpload}
                  className="block w-full rounded-md border border-white/10 p-2 text-sm text-neutral-300 file:mr-3 file:min-h-10 file:rounded file:border-0 file:bg-white/10 file:px-4 file:text-sm file:font-semibold file:text-white"
                />
              </Field>

              <Field id="notes" label="Catatan (opsional)">
                <TextInput id="notes" {...register("notes")} />
              </Field>

              {errorMessage && <Feedback type="error">{errorMessage}</Feedback>}

              <button
                type="submit"
                disabled={isSubmitting || isUploading}
                className={`${primaryButton} min-h-12 w-full sm:w-auto`}
              >
                {isSubmitting ? "Mengirim..." : "Kirim bukti ke bendahara"}
              </button>
            </form>
          </Section>
        </div>
      </div>
    </div>
  );
}
