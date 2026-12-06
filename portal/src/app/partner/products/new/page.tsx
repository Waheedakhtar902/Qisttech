"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ManagedProduct } from "@qisttech/shared";
import { ProductForm } from "@/components/products/product-form";
import { Button } from "@/components/ui/button";
import { api, unwrap } from "@/lib/api";

export default function NewProductPage() {
  const router = useRouter();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href="/partner/products">
          <ArrowLeft /> Products
        </Link>
      </Button>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Add a product</h1>
        <p className="text-sm text-muted-foreground">QistTech reviews it before it appears in the catalog, usually within a day.</p>
      </div>
      <ProductForm
        submitLabel="Submit for review"
        onSubmit={async (body) => {
          await unwrap<ManagedProduct>(api.post("/partner/products", body));
          toast.success("Submitted for review");
          router.push("/partner/products");
        }}
      />
    </div>
  );
}
