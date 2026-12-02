"use client";

import { ChangeEvent, ReactNode, useRef, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api";
import type { User } from "@/types";
import { useConfirm, useToast } from "@/components/providers/feedback-provider";
import { Icon } from "@/components/ui/icons";
import { Avatar, Button } from "@/components/ui";

const MAX_INPUT_MB = 10;
const OUTPUT_SIZE = 400;

/** Centre-crops an image to a square and resizes it, so uploads are small and consistent. */
async function toSquareJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("That file isn't an image we can read."));
      img.src = url;
    });
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const size = Math.min(OUTPUT_SIZE, side);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't process the image."))), "image/jpeg", 0.9),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Photo with upload / change / remove controls. */
export function AvatarUpload({ user, onChange, size = "xl", children }: { user: User; onChange: (user: User) => void; size?: "lg" | "xl"; children?: ReactNode }) {
  const toast = useToast();
  const confirm = useConfirm();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return toast("Choose a JPG, PNG, WebP or GIF image", "error");
    if (file.size > MAX_INPUT_MB * 1024 * 1024) return toast(`Images must be under ${MAX_INPUT_MB} MB`, "error");
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", await toSquareJpeg(file), "avatar.jpg");
      onChange(await apiFetch<User>(`/api/users/${user._id}/avatar`, { method: "PUT", body: form }));
      toast("Profile photo updated");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!(await confirm({ title: "Remove profile photo?", confirmLabel: "Remove", danger: true }))) return;
    setBusy(true);
    try {
      onChange(await apiFetch<User>(`/api/users/${user._id}/avatar`, { method: "DELETE" }));
      toast("Profile photo removed");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-5">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="group relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500"
        aria-label={user.avatarUrl ? "Change profile photo" : "Upload profile photo"}
      >
        <Avatar name={user.name} src={user.avatarUrl} size={size} />
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-zinc-950/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
          {busy ? <span className="size-5 animate-spin rounded-full border-2 border-white border-r-transparent" /> : <Icon name="camera" className="size-6" />}
        </span>
        <span className="absolute -bottom-0.5 -right-0.5 flex size-7 items-center justify-center rounded-full bg-linear-to-br from-indigo-500 to-violet-600 text-white shadow-md ring-2 ring-white">
          <Icon name="camera" className="size-3.5" strokeWidth={2} />
        </span>
      </button>
      <div className="min-w-0 space-y-2.5">
        {children}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" icon="camera" loading={busy} onClick={() => input.current?.click()}>
            {user.avatarUrl ? "Change photo" : "Upload photo"}
          </Button>
          {user.avatarUrl && (
            <Button size="sm" variant="ghost" icon="trash" disabled={busy} onClick={() => void remove()} className="text-rose-600 hover:text-rose-700">
              Remove
            </Button>
          )}
        </div>
        {!children && <p className="text-xs text-zinc-500">JPG, PNG, WebP or GIF. It&apos;s cropped to a square automatically.</p>}
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => void upload(e)} />
    </div>
  );
}
