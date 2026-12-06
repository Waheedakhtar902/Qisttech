"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  GUARANTOR_RELATIONSHIPS,
  guarantorSchema,
  identitySchema,
  type AccountMe,
  type GuarantorInput,
  type IdentityInput,
} from "@qisttech/shared";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { api, errorField, errorMessage, unwrap } from "@/lib/api";

interface FormProps {
  me: AccountMe;
  disabled: boolean;
  onSaved: (me: AccountMe) => void;
}

export function CnicForm({ me, disabled, onSaved }: FormProps) {
  const form = useForm<IdentityInput>({
    resolver: zodResolver(identitySchema),
    defaultValues: { cnicNumber: me.cnicNumber ?? "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const updated = await unwrap<AccountMe>(api.put("/account/identity", values));
      form.reset({ cnicNumber: updated.cnicNumber ?? "" });
      toast.success("CNIC number saved");
      onSaved(updated);
    } catch (err) {
      form.setError("cnicNumber", { message: errorMessage(err) });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex items-start gap-2">
      <div className="flex-1">
        <TextField
          id="cnicNumber"
          label="CNIC number"
          placeholder="35202-1234567-1"
          inputMode="numeric"
          disabled={disabled}
          error={errors.cnicNumber}
          {...form.register("cnicNumber")}
        />
      </div>
      <Button type="submit" className="mt-6" disabled={disabled || isSubmitting}>
        {isSubmitting && <Spinner />}
        Save
      </Button>
    </form>
  );
}

const relationshipLabels: Record<(typeof GUARANTOR_RELATIONSHIPS)[number], string> = {
  parent: "Parent",
  guardian: "Guardian",
  sibling: "Brother / sister",
  spouse: "Spouse",
  other: "Other",
};

export function GuarantorForm({ me, disabled, onSaved }: FormProps) {
  const form = useForm<GuarantorInput>({
    resolver: zodResolver(guarantorSchema),
    defaultValues: {
      fullName: me.guarantor?.fullName ?? "",
      cnicNumber: me.guarantor?.cnicNumber ?? "",
      phone: me.guarantor?.phone ?? "",
      relationship: (me.guarantor?.relationship as GuarantorInput["relationship"]) ?? "parent",
    },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const updated = await unwrap<AccountMe>(api.put("/account/guarantor", values));
      toast.success("Guarantor saved");
      onSaved(updated);
    } catch (err) {
      const field = errorField(err);
      if (field === "cnicNumber" || field === "phone") form.setError(field, { message: errorMessage(err) });
      else toast.error(errorMessage(err));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        <TextField id="g-fullName" label="Full name" disabled={disabled} error={errors.fullName} {...form.register("fullName")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="g-cnic" label="CNIC number" placeholder="35202-1234567-1" disabled={disabled} error={errors.cnicNumber} {...form.register("cnicNumber")} />
          <TextField id="g-phone" label="Mobile number" type="tel" placeholder="0300 1234567" disabled={disabled} error={errors.phone} {...form.register("phone")} />
        </div>
        <Controller
          control={form.control}
          name="relationship"
          render={({ field, fieldState }) => (
            <Field data-invalid={!!fieldState.error}>
              <FieldLabel htmlFor="g-relationship">Relationship to you</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
                <SelectTrigger id="g-relationship" aria-invalid={!!fieldState.error} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GUARANTOR_RELATIONSHIPS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {relationshipLabels[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Button type="submit" className="self-start" disabled={disabled || isSubmitting}>
          {isSubmitting && <Spinner />}
          Save guarantor
        </Button>
      </FieldGroup>
    </form>
  );
}
