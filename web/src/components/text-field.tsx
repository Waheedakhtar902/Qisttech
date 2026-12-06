"use client";

import type { ComponentProps } from "react";
import type { FieldError as RhfFieldError } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface TextFieldProps extends ComponentProps<typeof Input> {
  id: string;
  label: string;
  description?: string;
  error?: RhfFieldError;
}

/** Label + input + description + error, wired for accessibility. Spread `register("name")` into it. */
export function TextField({ id, label, description, error, ...input }: TextFieldProps) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={!!error}
        aria-describedby={description ? `${id}-description` : undefined}
        {...input}
      />
      {description && <FieldDescription id={`${id}-description`}>{description}</FieldDescription>}
      <FieldError errors={[error]} />
    </Field>
  );
}
