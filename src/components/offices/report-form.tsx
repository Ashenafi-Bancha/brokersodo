"use client";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Flag, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Honeypot, Input, Textarea } from "@/components/ui/form-controls";
import { EmailField } from "@/components/forms/email-field";
import { ServerError, Success } from "@/components/forms/simple-forms";
import { useFormError } from "@/components/forms/use-form-error";
import { officeReportSchema, type OfficeReportInput } from "@/lib/validators/offices";
import { reportOfficeAction } from "@/server/actions/offices";

export function OfficeReportForm({ officeId }: { officeId: string }) {
  const t = useTranslations("offices.report");
  const tf = useTranslations("form");
  const err = useFormError();
  const [open, setOpen] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const { register, handleSubmit, formState, setError } = useForm<OfficeReportInput>({
    resolver: zodResolver(officeReportSchema),
    defaultValues: { officeId, message: "", name: "", phone: "", email: "", website: "" },
  });
  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const res = await reportOfficeAction(values);
    if (res.ok) return setDone(true);
    if (res.fieldErrors) for (const [k, v] of Object.entries(res.fieldErrors)) if (v?.[0]) setError(k as keyof OfficeReportInput, { message: v[0] });
    setServerError(err(res.error) ?? tf("errors.generic"));
  });

  return (
    <section aria-labelledby="report-title" className="rounded-card border-2 border-dashed border-line-strong p-5">
      <h2 id="report-title" className="flex items-center gap-2 font-bold text-fg">
        <Flag className="size-5 text-primary" aria-hidden /> {t("title")}
      </h2>
      <p className="mt-1 text-sm text-fg-2">{t("body")}</p>
      {done ? (
        <div className="mt-4">
          <Success title={t("thanksTitle")} body={t("thanksBody")} />
        </div>
      ) : !open ? (
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => setOpen(true)} aria-expanded={false}>
          {t("open")}
        </Button>
      ) : (
        <form onSubmit={onSubmit} noValidate className="relative mt-4 flex flex-col gap-4">
          <Honeypot {...register("website")} />
          <Field id="r-msg" label={t("message")} required error={err(formState.errors.message?.message)}>
            <Textarea id="r-msg" rows={4} placeholder={t("placeholder")} aria-invalid={!!formState.errors.message} {...register("message")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="r-name" label={t("name")} optionalLabel={tf("optional")}>
              <Input id="r-name" autoComplete="name" {...register("name")} />
            </Field>
            <Field id="r-phone" label={t("phone")} optionalLabel={tf("optional")}>
              <Input id="r-phone" type="tel" inputMode="tel" autoComplete="tel" {...register("phone")} />
            </Field>
          </div>
          <EmailField id="r-email" registration={register("email")} error={formState.errors.email?.message} />
          <ServerError msg={serverError} />
          <Button type="submit" disabled={formState.isSubmitting} className="self-start">
            {formState.isSubmitting ? <Loader2 className="animate-spin" /> : <Send />} {t("send")}
          </Button>
        </form>
      )}
    </section>
  );
}
