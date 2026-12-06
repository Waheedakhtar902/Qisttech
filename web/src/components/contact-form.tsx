"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Send } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { CONTACT_TOPICS, CONTACT_TOPIC_LABELS, contactSchema, type ContactInput } from "@qisttech/shared";
import { TextField } from "@/components/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api";

export function ContactForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", phone: "", topic: "general", message: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await api.post("/contact", values);
      setSent(true);
      form.reset();
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  if (sent) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border bg-card p-6 sm:p-8">
        <CheckCircle2 className="size-8 text-success" aria-hidden />
        <h2 className="text-xl font-semibold">Message sent</h2>
        <p className="text-muted-foreground">Thanks for reaching out. We usually reply within one working day.</p>
        <Button variant="outline" onClick={() => setSent(false)}>
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-2xl border bg-card p-6 sm:p-8">
      <h2 className="mb-6 text-xl font-semibold">Send us a message</h2>
      <FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="c-name" label="Your name" autoComplete="name" className="h-11" error={errors.name} {...form.register("name")} />
          <TextField id="c-email" label="Email" type="email" autoComplete="email" className="h-11" error={errors.email} {...form.register("email")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="c-phone"
            label="Mobile (optional)"
            type="tel"
            autoComplete="tel"
            placeholder="0300 1234567"
            className="h-11"
            error={errors.phone}
            {...form.register("phone")}
          />
          <Controller
            control={form.control}
            name="topic"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="c-topic">Topic</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="c-topic" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONTACT_TOPICS.map((t) => (
                      <SelectItem key={t} value={t}>
                        {CONTACT_TOPIC_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
        </div>
        <Field data-invalid={!!errors.message}>
          <FieldLabel htmlFor="c-message">Message</FieldLabel>
          <Textarea id="c-message" rows={5} aria-invalid={!!errors.message} placeholder="How can we help?" {...form.register("message")} />
          <FieldError errors={[errors.message]} />
        </Field>
        <p className="text-xs text-muted-foreground">Please don&apos;t send CNIC numbers, passwords or bank details here.</p>
        <Button type="submit" size="lg" className="h-11 self-start text-base" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : <Send aria-hidden />}
          Send message
        </Button>
      </FieldGroup>
    </form>
  );
}
