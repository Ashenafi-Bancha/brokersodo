"use client";
import type { UseFormRegisterReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Field, Input } from "@/components/ui/form-controls";
import { useFormError } from "./use-form-error";

/** Optional email for confirmation emails. Same label, hint and error text on every form. */
export function EmailField({
  id,
  registration,
  error,
  hint,
  className,
}: {
  id: string;
  registration: UseFormRegisterReturn;
  error?: string;
  hint?: string;
  className?: string;
}) {
  const t = useTranslations("form");
  const err = useFormError();
  return (
    <Field id={id} label={t("email")} optionalLabel={t("optional")} hint={hint ?? t("emailHint")} error={err(error)} className={className}>
      <Input
        id={id}
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="name@gmail.com"
        aria-invalid={!!error}
        {...registration}
      />
    </Field>
  );
}
