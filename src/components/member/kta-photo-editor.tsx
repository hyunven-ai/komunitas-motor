"use client";

import * as React from "react";
import { Camera } from "lucide-react";
import { Feedback, primaryButton, secondaryButton, textLink } from "@/components/member/page-parts";
import { useMember } from "@/context/member-context";
import { clearMemberData } from "@/lib/member-data";
import { PHOTO_HEIGHT, PHOTO_WIDTH, cropArea, moveCrop, type CropPosition } from "@/lib/member-photo";

// Faces are usually in the upper half of a portrait
const START: CropPosition = { zoom: 1, x: 0.5, y: 0.35 };
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [0.05, 0],
  ArrowRight: [-0.05, 0],
  ArrowUp: [0, 0.05],
  ArrowDown: [0, -0.05],
};

/**
 * Choose, frame and save the photo on the KTA. The browser crops and shrinks the picture, so a
 * large phone photo stays under the upload limit and its location data never leaves the device.
 */
export function KtaPhotoEditor() {
  const { member, updateMemberLocal } = useMember();
  const [picture, setPicture] = React.useState<ImageBitmap | null>(null);
  const [position, setPosition] = React.useState<CropPosition>(START);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const dialog = React.useRef<HTMLDialogElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const drag = React.useRef<{ x: number; y: number } | null>(null);

  React.useEffect(() => {
    if (picture) dialog.current?.showModal();
    return () => picture?.close();
  }, [picture]);

  React.useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!picture || !context) return;
    const { left, top, width, height } = cropArea(picture.width, picture.height, position);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT);
    context.imageSmoothingQuality = "high";
    context.drawImage(picture, left, top, width, height, 0, 0, PHOTO_WIDTH, PHOTO_HEIGHT);
  }, [picture, position]);

  const choose = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    setDone(null);
    try {
      const next = await createImageBitmap(file);
      setPosition(START);
      setPicture(next);
    } catch {
      setError("Foto ini tidak bisa dibuka. Pilih foto berformat JPG, PNG, atau WEBP.");
    }
  };

  const send = async (init: RequestInit, message: string) => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await fetch("/api/member/photo", init);
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      updateMemberLocal({ avatarUrl: json.data.avatarUrl });
      clearMemberData();
      setDone(message);
      dialog.current?.close();
    } catch (err) {
      console.error("Member photo:", err);
      const known = err instanceof Error && !(err instanceof TypeError) && !(err instanceof SyntaxError);
      setError(known && err.message ? err.message : "Foto belum tersimpan. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.current ? canvas.current.toBlob(resolve, "image/jpeg", 0.88) : resolve(null)
    );
    if (!blob) return setError("Foto ini tidak bisa diproses. Coba foto lain.");
    const body = new FormData();
    body.append("file", blob, "foto.jpg");
    await send({ method: "POST", body }, "Foto KTA tersimpan.");
  };

  const move = (dragX: number, dragY: number) => {
    if (picture) setPosition((now) => moveCrop(picture.width, picture.height, now, dragX, dragY));
  };

  const hasPhoto = Boolean(member?.avatarUrl);

  return (
    <div className="flex flex-col items-center gap-2 text-center print:hidden">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={choose}
        className="hidden"
        aria-label="Pilih foto anggota"
      />
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className={secondaryButton}>
          <Camera aria-hidden="true" className="h-4 w-4" />
          {hasPhoto ? "Ganti foto" : "Unggah foto anggota"}
        </button>
        {hasPhoto && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Hapus foto dari KTA Anda?")) void send({ method: "DELETE" }, "Foto KTA terhapus.");
            }}
            className={textLink}
          >
            Hapus foto
          </button>
        )}
      </div>
      <p className="max-w-sm text-xs leading-relaxed text-neutral-400">
        Pakai foto wajah yang jelas. Foto terlihat oleh pengurus, anggota lain di chat, dan siapa pun yang memindai
        QR atau membuka tautan verifikasi KTA Anda.
      </p>
      {done && <Feedback type="success">{done}</Feedback>}
      {error && !picture && <Feedback type="error">{error}</Feedback>}

      {picture && (
        <dialog
          ref={dialog}
          aria-labelledby="photo-title"
          onCancel={(e) => busy && e.preventDefault()}
          onClose={() => {
            setPicture(null);
            setError(null);
          }}
          className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-lg border border-white/15! bg-[#131724] p-5 text-left text-white backdrop:bg-black/80"
        >
          <h2 id="photo-title" className="font-display text-xl font-bold uppercase">
            Atur posisi foto
          </h2>
          <p className="mt-1 text-sm text-neutral-400">Geser foto sampai wajah berada di tengah bingkai.</p>
          <canvas
            ref={canvas}
            width={PHOTO_WIDTH}
            height={PHOTO_HEIGHT}
            tabIndex={0}
            role="img"
            aria-label="Pratinjau foto. Gunakan tombol panah untuk menggeser."
            className="mx-auto mt-4 block w-52 cursor-grab touch-none rounded-md border border-white/20! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const { width, height } = e.currentTarget.getBoundingClientRect();
              move((e.clientX - drag.current.x) / width, (e.clientY - drag.current.y) / height);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const arrow = ARROWS[e.key];
              if (!arrow) return;
              e.preventDefault();
              move(...arrow);
            }}
          />
          <label className="mt-4 flex items-center gap-3 text-sm text-neutral-300">
            Perbesar
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={position.zoom}
              onChange={(e) => {
                const zoom = Number(e.target.value);
                setPosition((now) => ({ ...now, zoom }));
              }}
              className="h-11 flex-1 accent-red-600"
            />
          </label>
          {error && <Feedback type="error">{error}</Feedback>}
          <div className="mt-4 flex justify-end gap-3">
            <button type="button" disabled={busy} onClick={() => dialog.current?.close()} className={secondaryButton}>
              Batal
            </button>
            <button type="button" disabled={busy} onClick={save} className={primaryButton}>
              {busy ? "Menyimpan..." : "Simpan foto"}
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
