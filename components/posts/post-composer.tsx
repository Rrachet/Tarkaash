"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronUp, ImagePlus, Loader2, MapPin, Send, X } from "lucide-react";
import { createPost } from "@/lib/actions/posts";
import { uploadVendorImage } from "@/components/vendor-portal/image-upload";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { sizedImage } from "@/lib/format";
import { cn } from "@/lib/cn";

const MAX_PHOTOS = 4;
const SAMPLE = {
  title: "This is your headline",
  body: "This is your caption. Say what's new, who it's for, the price or offer, and until when. For example: \"Fresh plum cakes for Christmas, 500 g and 1 kg, order by 20 December.\"",
};

type Vendor = { id: string; name: string; avatar: string | null; category: string | null; locality: string | null };

/** Write a post with photos, with a live preview of how it will look in the feed. Faded sample text shows what goes where. */
export function PostComposer({ vendor }: { vendor: Vendor }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const router = useRouter();

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_PHOTOS - images.length;
    const picked = Array.from(files).slice(0, room);
    if (files.length > room) toast("error", `You can add up to ${MAX_PHOTOS} photos.`);
    setUploading((n) => n + picked.length);
    for (const f of picked) {
      const r = await uploadVendorImage(vendor.id, f);
      setUploading((n) => n - 1);
      if ("error" in r) { setErrors((e) => ({ ...e, images: r.error })); continue; }
      setErrors((e) => ({ ...e, images: "" }));
      setImages((cur) => (cur.length < MAX_PHOTOS ? [...cur, r.url] : cur));
    }
    if (fileInput.current) fileInput.current.value = "";
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await createPost({ vendorId: vendor.id, title, body, images });
      if (!r.ok) { setErrors(r.fieldErrors ?? {}); toast("error", r.error); return; }
      setTitle(""); setBody(""); setImages([]); setErrors({});
      toast("success", r.data.live ? "Your post is live." : "Sent for approval. The Tarkkash team reviews posts within 30 minutes.");
      router.refresh();
    });
  }

  const cover = images[0];

  return (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
      <form onSubmit={submit} noValidate className="card space-y-5 p-5 sm:p-6">
        <div>
          <p className="text-sm font-semibold text-ink">Photos <span className="font-normal text-slate">(up to {MAX_PHOTOS}, the first one is the cover)</span></p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {images.map((src, i) => (
              <div key={src} className="relative aspect-square overflow-hidden rounded-xl bg-cream-200">
                <Image src={sizedImage(src, 300, 300)!} alt={`Photo ${i + 1}`} fill unoptimized className="object-cover" sizes="150px" />
                {i === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-teal-deep">Cover</span>}
                <button type="button" onClick={() => setImages((cur) => cur.filter((x) => x !== src))} aria-label={`Remove photo ${i + 1}`}
                  className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-black/60 text-white"><X className="size-4" /></button>
              </div>
            ))}
            {Array.from({ length: uploading }).map((_, i) => (
              <div key={`u${i}`} className="flex aspect-square items-center justify-center rounded-xl bg-cream-200"><Loader2 className="size-6 animate-spin text-slate" /></div>
            ))}
            {images.length + uploading < MAX_PHOTOS && (
              <button type="button" onClick={() => fileInput.current?.click()}
                className={cn("relative flex flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border-2 border-dashed border-line bg-cream p-3 text-center transition hover:border-teal/50 hover:bg-white",
                  images.length ? "aspect-square" : "col-span-2 aspect-[2/1] sm:col-span-4 sm:aspect-[3/1]")}>
                {!images.length && (
                  <span aria-hidden className="pointer-events-none absolute inset-x-4 top-3 select-none text-left font-display text-lg font-semibold leading-tight text-ink/15 sm:text-2xl">
                    {SAMPLE.title}
                  </span>
                )}
                <ImagePlus className="size-6 text-slate/70" />
                <span className="text-sm font-semibold text-slate">{images.length ? "Add another" : "Add your photos"}</span>
                {!images.length && <span className="text-xs text-slate/60">A bright, close-up photo of your product or work. JPG, PNG or WebP, up to 5 MB.</span>}
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => addFiles(e.target.files)} />
          {errors.images && <p role="alert" className="mt-1 text-xs font-medium text-danger">{errors.images}</p>}
        </div>

        <Field label="Headline" name="title" required error={errors.title} hint={`${title.length}/120 · short and specific works best`}>
          <Input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} error={errors.title}
            placeholder="e.g. This is your headline: Christmas plum cakes now open" />
        </Field>
        <Field label="Caption" name="body" error={errors.body} hint={`${body.length}/1500`}>
          <Textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1500} rows={5} error={errors.body}
            placeholder="e.g. What's new, who it's for, price or offer, and until when. Customers enquire through Tarkkash." />
        </Field>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={pending} disabled={uploading > 0}><Send className="size-4" />Send for approval</Button>
          <p className="text-xs text-slate">Reviewed by Tarkkash within 30 minutes, then live for everyone on the Posts page.</p>
        </div>
      </form>

      <div className="xl:sticky xl:top-24 xl:self-start">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate">Live preview</p>
        <div className="card overflow-hidden">
          <div className="relative aspect-[4/3] bg-cream-200">
            {cover ? (
              <Image src={sizedImage(cover, 800, 600)!} alt="" fill unoptimized className="object-cover" sizes="480px" />
            ) : (
              <div className="pattern-jaali absolute inset-0 flex flex-col items-center justify-center gap-2 text-center opacity-70">
                <ImagePlus className="size-8 text-ink/20" />
                <span className="font-display text-xl font-semibold text-ink/20">Your photo here</span>
              </div>
            )}
            {images.length > 1 && <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">1 / {images.length}</span>}
          </div>
          <div className="flex items-start gap-3 p-4">
            <div className="min-w-0 flex-1">
              <h3 className={cn("font-sans text-lg font-semibold leading-snug", !title && "text-ink/25")}>{title || SAMPLE.title}</h3>
              <p className={cn("mt-1 line-clamp-3 whitespace-pre-line text-sm", body ? "text-slate" : "text-slate/40")}>{body || SAMPLE.body}</p>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate">
                <Avatar src={vendor.avatar} name={vendor.name} size={20} />
                <span className="font-semibold text-ink">{vendor.name}</span>
                {vendor.category && <span className="rounded-full bg-cream-200 px-2 py-0.5">{vendor.category}</span>}
                {vendor.locality && <span className="inline-flex items-center gap-0.5"><MapPin className="size-3" />{vendor.locality}</span>}
              </p>
            </div>
            <span aria-hidden className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-line text-sm font-semibold">
              <ChevronUp className="size-5" strokeWidth={2.75} />0
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
