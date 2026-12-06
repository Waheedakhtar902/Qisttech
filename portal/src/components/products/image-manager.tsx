"use client";

import { ArrowLeft, ArrowRight, ImagePlus, Star, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import {
  DOCUMENT_MIME_TYPES,
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_IMAGE_BYTES,
  MIN_PRODUCT_IMAGES,
  type ProductImage,
} from "@qisttech/shared";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, unwrap } from "@/lib/api";

interface ImageManagerProps {
  images: ProductImage[];
  onChange: (images: ProductImage[]) => void;
  error?: string;
}

/** Upload, reorder and remove product photos. The first photo is the cover shown in the catalog. */
export function ImageManager({ images, onChange, error }: ImageManagerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const room = MAX_PRODUCT_IMAGES - images.length;

  async function addFiles(files: File[]) {
    setUploadError(null);
    const accepted = files.slice(0, room);
    if (files.length > room) setUploadError(`You can add ${room} more photo${room === 1 ? "" : "s"}.`);
    let current = images;
    for (const file of accepted) {
      if (!(DOCUMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
        setUploadError(`${file.name}: use JPG, PNG or WebP.`);
        continue;
      }
      if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
        setUploadError(`${file.name}: photos must be ${MAX_PRODUCT_IMAGE_BYTES / 1024 / 1024} MB or smaller.`);
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const data = new FormData();
        data.append("file", file);
        const uploaded = await unwrap<ProductImage>(api.post("/partner/uploads/product-image", data));
        current = [...current, uploaded];
        onChange(current);
      } catch (err) {
        setUploadError(`${file.name}: ${errorMessage(err)}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  function move(index: number, by: -1 | 1) {
    const next = [...images];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    onChange(next);
  }

  const remaining = Math.max(0, MIN_PRODUCT_IMAGES - images.length);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {images.map((img, i) => (
          <figure key={img.key} className="group relative aspect-square overflow-hidden rounded-lg border bg-muted">
            <Image src={img.url} alt={`Photo ${i + 1}`} fill sizes="200px" className="object-cover" />
            {i === 0 && (
              <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-highlight px-2 py-0.5 text-xs font-semibold text-highlight-foreground">
                <Star className="size-3" aria-hidden /> Cover
              </span>
            )}
            <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1">
              <div className="flex gap-1">
                <Button type="button" size="icon-sm" variant="secondary" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move photo ${i + 1} earlier`}>
                  <ArrowLeft />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="secondary"
                  disabled={i === images.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label={`Move photo ${i + 1} later`}
                >
                  <ArrowRight />
                </Button>
              </div>
              <Button type="button" size="icon-sm" variant="destructive" onClick={() => onChange(images.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`}>
                <X />
              </Button>
            </div>
          </figure>
        ))}
        {room > 0 && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading > 0}
            className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed text-sm text-muted-foreground hover:border-primary hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60"
          >
            {uploading > 0 ? <Spinner className="size-6" /> : <ImagePlus className="size-6" aria-hidden />}
            {uploading > 0 ? `Uploading ${uploading}…` : "Add photos"}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept={DOCUMENT_MIME_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-label="Add product photos"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void addFiles(files);
        }}
      />
      <p className="text-sm text-muted-foreground">
        {remaining > 0
          ? `Add ${remaining} more photo${remaining === 1 ? "" : "s"} (at least ${MIN_PRODUCT_IMAGES}). Show the exact item: front, back, screen on, ports, any marks.`
          : `${images.length} of ${MAX_PRODUCT_IMAGES} photos. The first one is the cover in the catalog.`}
      </p>
      {(uploadError || error) && (
        <p role="alert" className="text-sm text-destructive">
          {uploadError ?? error}
        </p>
      )}
    </div>
  );
}
