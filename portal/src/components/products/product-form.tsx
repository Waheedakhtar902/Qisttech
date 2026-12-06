"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  CATEGORY_LABELS,
  CONDITION_DESCRIPTIONS,
  CONDITION_LABELS,
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  productInputSchema,
  type ManagedProduct,
  type ProductCategory,
  type ProductCondition,
  type ProductImage,
} from "@qisttech/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { errorField, errorMessage } from "@/lib/api";
import { ImageManager } from "./image-manager";

interface SpecRow {
  id: number;
  label: string;
  value: string;
}

interface FormState {
  name: string;
  category: ProductCategory;
  brand: string;
  model: string;
  condition: ProductCondition;
  price: string;
  description: string;
  specs: SpecRow[];
  colorOptions: string;
  storageOptions: string;
  ramOptions: string;
  images: ProductImage[];
}

const SUGGESTED_SPECS = ["Processor", "RAM", "Storage", "Display", "Battery health", "Operating system"];

let rowId = 0;
const row = (label = "", value = ""): SpecRow => ({ id: ++rowId, label, value });

function initialState(product?: ManagedProduct): FormState {
  return {
    name: product?.name ?? "",
    category: product?.category ?? "laptop",
    brand: product?.brand ?? "",
    model: product?.model ?? "",
    condition: product?.condition ?? "grade_a",
    price: product ? String(product.price) : "",
    description: product?.description ?? "",
    specs: product
      ? Object.entries(product.specs).map(([l, v]) => row(l, v))
      : SUGGESTED_SPECS.map((l) => row(l, "")),
    colorOptions: product?.colorOptions.join(", ") ?? "",
    storageOptions: product?.storageOptions.join(", ") ?? "",
    ramOptions: product?.ramOptions.join(", ") ?? "",
    images: product?.images ?? [],
  };
}

const splitList = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

/** Converts the form into the API body (productInputSchema's input). */
function toBody(f: FormState) {
  return {
    name: f.name,
    category: f.category,
    brand: f.brand,
    model: f.model,
    condition: f.condition,
    price: f.price.replace(/[,\s]/g, ""),
    description: f.description,
    specs: Object.fromEntries(f.specs.filter((r) => r.label.trim() && r.value.trim()).map((r) => [r.label.trim(), r.value.trim()])),
    colorOptions: splitList(f.colorOptions),
    storageOptions: splitList(f.storageOptions),
    ramOptions: splitList(f.ramOptions),
    images: f.images.map((i) => i.key),
  };
}

interface ProductFormProps {
  product?: ManagedProduct;
  submitLabel: string;
  /** Receives the validated body; throw to show an error. */
  onSubmit: (body: ReturnType<typeof toBody>) => Promise<void>;
}

export function ProductForm({ product, submitLabel, onSubmit }: ProductFormProps) {
  const [form, setForm] = useState<FormState>(() => initialState(product));
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const body = toBody(form);
    const parsed = productInputSchema.safeParse(body);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        next[key] ??= issue.message;
      }
      setErrors(next);
      setFormError("Fix the highlighted fields.");
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await onSubmit(body);
    } catch (err) {
      const field = errorField(err);
      if (field) setErrors({ [field]: errorMessage(err) });
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const text = (key: "name" | "brand" | "model", label: string, placeholder?: string) => (
    <Field data-invalid={!!errors[key]}>
      <FieldLabel htmlFor={`p-${key}`}>{label}</FieldLabel>
      <Input id={`p-${key}`} value={form[key]} placeholder={placeholder} aria-invalid={!!errors[key]} onChange={(e) => set(key, e.target.value)} />
      <FieldError>{errors[key]}</FieldError>
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      {formError && (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Photos</CardTitle>
          <CardDescription>Customers see exactly these photos. Use the actual item, not stock images.</CardDescription>
        </CardHeader>
        <CardContent>
          <ImageManager images={form.images} onChange={(images) => set("images", images)} error={errors.images} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            {text("name", "Product name", "e.g. Dell Latitude 5420")}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="p-category">Category</FieldLabel>
                <Select value={form.category} onValueChange={(v) => set("category", v as ProductCategory)}>
                  <SelectTrigger id="p-category" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="p-condition">Condition</FieldLabel>
                <Select value={form.condition} onValueChange={(v) => set("condition", v as ProductCondition)}>
                  <SelectTrigger id="p-condition" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_CONDITIONS.map((c) => (
                      <SelectItem key={c} value={c}>
                        {CONDITION_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>{CONDITION_DESCRIPTIONS[form.condition]}</FieldDescription>
              </Field>
              {text("brand", "Brand", "e.g. Dell")}
              {text("model", "Model", "e.g. Latitude 5420")}
            </div>
            <Field data-invalid={!!errors.price} className="sm:max-w-xs">
              <FieldLabel htmlFor="p-price">Price (Rs.)</FieldLabel>
              <Input
                id="p-price"
                inputMode="numeric"
                value={form.price}
                placeholder="80000"
                aria-invalid={!!errors.price}
                onChange={(e) => set("price", e.target.value.replace(/[^\d,]/g, ""))}
              />
              <FieldDescription>Your cash price. Changing it later doesn&apos;t affect orders already placed.</FieldDescription>
              <FieldError>{errors.price}</FieldError>
            </Field>
            <Field data-invalid={!!errors.description}>
              <FieldLabel htmlFor="p-description">Description</FieldLabel>
              <Textarea
                id="p-description"
                rows={4}
                value={form.description}
                placeholder="Condition notes, what's in the box, warranty from your shop…"
                onChange={(e) => set("description", e.target.value)}
              />
              <FieldError>{errors.description}</FieldError>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Specifications</CardTitle>
          <CardDescription>Leave a row empty to skip it.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {form.specs.map((r, i) => (
            <div key={r.id} className="flex gap-2">
              <Input
                aria-label={`Spec ${i + 1} name`}
                value={r.label}
                placeholder="Name, e.g. Processor"
                className="max-w-48"
                onChange={(e) => set("specs", form.specs.map((x) => (x.id === r.id ? { ...x, label: e.target.value } : x)))}
              />
              <Input
                aria-label={`${r.label || `Spec ${i + 1}`} value`}
                value={r.value}
                placeholder="Value, e.g. Intel Core i5 11th Gen"
                onChange={(e) => set("specs", form.specs.map((x) => (x.id === r.id ? { ...x, value: e.target.value } : x)))}
              />
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${r.label || `spec ${i + 1}`}`} onClick={() => set("specs", form.specs.filter((x) => x.id !== r.id))}>
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => set("specs", [...form.specs, row()])}>
            <Plus /> Add spec
          </Button>
          {errors.specs && (
            <p role="alert" className="text-sm text-destructive">
              {errors.specs}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Options customers can choose</CardTitle>
          <CardDescription>Separate with commas, e.g. &quot;Black, Silver&quot;. Leave empty if there&apos;s only one.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ["colorOptions", "Colors", "Black, Silver"],
                ["storageOptions", "Storage", "256GB SSD, 512GB SSD"],
                ["ramOptions", "RAM", "8GB, 16GB"],
              ] as const
            ).map(([key, label, ph]) => (
              <Field key={key} data-invalid={!!errors[key]}>
                <FieldLabel htmlFor={`p-${key}`}>{label}</FieldLabel>
                <Input id={`p-${key}`} value={form[key]} placeholder={ph} onChange={(e) => set(key, e.target.value)} />
                <FieldError>{errors[key]}</FieldError>
              </Field>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={saving}>
          {saving && <Spinner />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export type ProductBody = ReturnType<typeof toBody>;
