"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square overflow-hidden rounded-xl border bg-muted">
        <Image src={images[active]!} alt={`${name}, photo ${active + 1} of ${images.length}`} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-contain" />
      </div>
      <div className="grid grid-cols-5 gap-2">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => setActive(i)}
            aria-label={`Show photo ${i + 1}`}
            aria-pressed={i === active}
            className={cn(
              "relative aspect-square overflow-hidden rounded-md border-2 bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              i === active ? "border-primary" : "border-transparent hover:border-border",
            )}
          >
            <Image src={src} alt="" fill sizes="100px" className="object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}
