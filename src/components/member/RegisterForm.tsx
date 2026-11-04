"use client";

import { useActionState, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { registerMember } from "@/app/member-actions";
import {
  MEMBERSHIP_TYPES,
  type MemberFormState,
  type MembershipType,
} from "@/lib/member-schema";
import {
  EXPERIENCE,
  INDUSTRIES,
  MAX_NEEDS,
  MEMBER_KINDS,
  NEEDS,
  POSITIONS,
  SUPPORT,
} from "@/lib/join-questions";
import {
  Field,
  FieldError,
  FormAlert,
  SubmitButton,
  inputClass,
} from "./fields";

const initialState: MemberFormState = {};

const STEPS = [
  "industry",
  "experience",
  "needs",
  "support",
  "membership",
  "goal",
  "account",
] as const;
const LAST = STEPS.length - 1;
const GOAL_STEP = 5;

/** Which step each posted field lives on (unknown fields go to the last step). */
const FIELD_STEP: Record<string, number> = {
  industry: 0,
  industryOther: 0,
  experience: 1,
  needs: 2,
  needsOther: 2,
  support: 3,
  supportOther: 3,
  membershipType: 4,
  goal: 5,
};
const stepOfField = (field: string) => FIELD_STEP[field] ?? LAST;

/** Fields that have their own message in `register.fieldErrors`. */
const MESSAGE_KEY: Record<string, string> = {
  industry: "industry",
  industryOther: "industryOther",
  experience: "experience",
  needs: "needs",
  needsOther: "needsOther",
  support: "support",
  supportOther: "supportOther",
  name: "name",
  memberKind: "kind",
  membershipType: "membershipType",
  organization: "organization",
  email: "email",
  password: "password",
};

type Errors = Record<string, string>; // field -> key in register.fieldErrors

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Rules for one step, applied only to fields that are currently shown. */
function validate(index: number, fd: FormData): Errors {
  const str = (name: string) => String(fd.get(name) ?? "").trim();
  const all = (name: string) => fd.getAll(name).map(String);
  const e: Errors = {};

  switch (STEPS[index]) {
    case "industry":
      if (!str("industry")) e.industry = "industry";
      else if (str("industry") === "other" && !str("industryOther"))
        e.industryOther = "industryOther";
      break;
    case "experience":
      if (!str("experience")) e.experience = "experience";
      break;
    case "needs": {
      const needs = all("needs");
      if (needs.length < 1 || needs.length > MAX_NEEDS) e.needs = "needs";
      if (needs.includes("other") && !str("needsOther"))
        e.needsOther = "needsOther";
      break;
    }
    case "support": {
      const support = all("support");
      if (support.length < 1) e.support = "support";
      if (support.includes("other") && !str("supportOther"))
        e.supportOther = "supportOther";
      break;
    }
    case "membership":
      if (!str("membershipType")) e.membershipType = "membershipType";
      break;
    case "account":
      if (str("name").length < 2) e.name = "name";
      if (!str("memberKind")) e.memberKind = "kind";
      else if (str("memberKind") === "representative" && !str("organization"))
        e.organization = "organization";
      if (!EMAIL.test(str("email"))) e.email = "email";
      if (String(fd.get("password") ?? "").length < 8) e.password = "password";
      break;
  }
  return e;
}

export function RegisterForm({
  defaultType,
  onNavigate,
}: {
  defaultType: MembershipType;
  /** Called when the member follows a link out of the form (e.g. closes a modal). */
  onNavigate?: () => void;
}) {
  const t = useTranslations("member");
  const [state, action, pending] = useActionState(registerMember, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});

  // Answers that decide which other fields are shown. Every step stays mounted
  // (just hidden) so a single form posts all answers.
  const [industry, setIndustry] = useState("");
  const [needs, setNeeds] = useState<string[]>([]);
  const [support, setSupport] = useState<string[]>([]);
  const [kind, setKind] = useState("");
  // Preselected from ?type= links (membership page), changeable by the member.
  const [mtype, setMtype] = useState<string>(defaultType);
  const [other, setOther] = useState({ industry: "", needs: "", support: "" });
  const [goal, setGoal] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // When the server rejects the submission, show its errors and jump to the
  // first step that has one (adjusting state during render, not in an effect).
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    const fields = state.fields ?? [];
    const next: Errors = {};
    for (const f of fields) {
      next[f] =
        state.error === "emailTaken" && f === "email"
          ? "emailTaken"
          : (MESSAGE_KEY[f] ?? "invalid");
    }
    setErrors(next);
    if (fields.length) setStep(Math.min(...fields.map(stepOfField)));
    else if (state.error) setStep(LAST);
  }

  if (state.ok) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-8 text-center">
        <h2 className="font-serif text-2xl font-bold text-green-900">
          {t("register.successTitle")}
        </h2>
        <p className="mt-3 text-green-800">{t("register.successText")}</p>
      </div>
    );
  }

  const v = state.values ?? {};
  const msg = (field: string) =>
    errors[field] ? t(`register.fieldErrors.${errors[field]}`) : undefined;
  const bad = (field: string) => Boolean(errors[field]);

  function validateStep(index: number) {
    const form = formRef.current;
    if (!form) return true;
    const found = validate(index, new FormData(form));
    // Keep errors that belong to other steps (e.g. from the server).
    setErrors((prev) => {
      const kept: Errors = {};
      for (const [f, k] of Object.entries(prev)) {
        if (stepOfField(f) !== index) kept[f] = k;
      }
      return { ...kept, ...found };
    });
    const first = Object.keys(found)[0];
    if (first) {
      const el = form.elements.namedItem(first);
      if (el instanceof RadioNodeList) {
        (el[0] as HTMLElement | undefined)?.focus();
      } else if (el instanceof HTMLElement) {
        el.focus();
      }
    }
    return !first;
  }

  function clearError(name: string) {
    setErrors((prev) => {
      if (!(name in prev)) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  function toggleNeed(key: string, on: boolean) {
    clearError("needs");
    setNeeds((prev) =>
      on
        ? prev.length >= MAX_NEEDS || prev.includes(key)
          ? prev
          : [...prev, key]
        : prev.filter((x) => x !== key),
    );
  }

  function toggleSupport(key: string, on: boolean) {
    clearError("support");
    setSupport((prev) => {
      if (!on) return prev.filter((x) => x !== key);
      // "Not decided yet" excludes every concrete option, and vice versa.
      if (key === "undecided") return ["undecided"];
      return [...prev.filter((x) => x !== "undecided"), key];
    });
  }

  const stepClass = (i: number) => (i === step ? "space-y-5" : "hidden");

  return (
    <form
      ref={formRef}
      action={action}
      className="space-y-6"
      noValidate
      onChange={(e) => {
        const name = (e.target as Element).getAttribute("name");
        if (name) clearError(name);
      }}
      onKeyDown={(e) => {
        // Hidden steps make browsers skip implicit submission, so handle Enter
        // ourselves: advance on text-like inputs only.
        if (
          e.key === "Enter" &&
          step < LAST &&
          e.target instanceof HTMLInputElement &&
          ["text", "email", "password"].includes(e.target.type)
        ) {
          e.preventDefault();
          if (validateStep(step)) setStep(step + 1);
        }
      }}
      onSubmit={(e) => {
        if (step < LAST) {
          e.preventDefault();
          if (validateStep(step)) setStep(step + 1);
        } else if (!validateStep(step)) {
          e.preventDefault();
        }
      }}
    >
      {/* Progress */}
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
          {t("register.wizard.stepOf", { current: step + 1, total: STEPS.length })}
        </p>
        <div
          className="mt-2 flex gap-1.5"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
        >
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={`h-1.5 flex-1 rounded-full transition ${
                i <= step ? "bg-brand-600" : "bg-neutral-200"
              }`}
            />
          ))}
        </div>
      </div>

      <div>
        <h2 className="font-serif text-2xl font-bold text-brand-700">
          {t(`register.wizard.${STEPS[step]}.title`)}
        </h2>
        <p className="mt-1 text-sm text-neutral-600">
          {t(`register.wizard.${STEPS[step]}.intro`)}
        </p>
      </div>

      {state.error === "server" && (
        <FormAlert tone="error">{t("errors.server")}</FormAlert>
      )}

      {/* 1 — Industry */}
      <div className={stepClass(0)}>
        <Field
          label={t("register.wizard.industry.label")}
          required
          error={msg("industry")}
        >
          <select
            name="industry"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            aria-invalid={bad("industry")}
            className={inputClass(bad("industry"))}
          >
            <option value="" disabled>
              {t("register.choose")}
            </option>
            {INDUSTRIES.map((k) => (
              <option key={k} value={k}>
                {t(`register.options.industry.${k}`)}
              </option>
            ))}
          </select>
        </Field>
        {industry === "other" && (
          <Field
            label={t("register.wizard.industry.otherLabel")}
            required
            error={msg("industryOther")}
          >
            <input
              name="industryOther"
              maxLength={100}
              value={other.industry}
              onChange={(e) => setOther({ ...other, industry: e.target.value })}
              aria-invalid={bad("industryOther")}
              className={inputClass(bad("industryOther"))}
            />
          </Field>
        )}
      </div>

      {/* 2 — Experience */}
      <div className={stepClass(1)}>
        <fieldset aria-invalid={bad("experience")}>
          <legend className="sr-only">{t("register.wizard.experience.title")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {EXPERIENCE.map((k) => (
              <OptionCard
                key={k}
                type="radio"
                name="experience"
                value={k}
                label={t(`register.options.experience.${k}`)}
                defaultChecked={v.experience === k}
                invalid={bad("experience")}
              />
            ))}
          </div>
          <FieldError message={msg("experience")} />
        </fieldset>
      </div>

      {/* 3 — Needs (1–3) */}
      <div className={stepClass(2)}>
        <fieldset aria-invalid={bad("needs")}>
          <legend className="sr-only">{t("register.wizard.needs.title")}</legend>
          <p className="mb-3 text-sm font-medium text-brand-700" aria-live="polite">
            {t("register.wizard.selected", { count: needs.length, max: MAX_NEEDS })}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {NEEDS.map((k) => (
              <OptionCard
                key={k}
                type="checkbox"
                name="needs"
                value={k}
                label={t(`register.options.needs.${k}`)}
                checked={needs.includes(k)}
                onChange={(on) => toggleNeed(k, on)}
                disabled={!needs.includes(k) && needs.length >= MAX_NEEDS}
                invalid={bad("needs")}
              />
            ))}
          </div>
          <FieldError message={msg("needs")} />
        </fieldset>
        {needs.includes("other") && (
          <Field
            label={t("register.wizard.needs.otherLabel")}
            required
            error={msg("needsOther")}
          >
            <input
              name="needsOther"
              maxLength={150}
              value={other.needs}
              onChange={(e) => setOther({ ...other, needs: e.target.value })}
              aria-invalid={bad("needsOther")}
              className={inputClass(bad("needsOther"))}
            />
          </Field>
        )}
      </div>

      {/* 4 — Support offered */}
      <div className={stepClass(3)}>
        <fieldset aria-invalid={bad("support")}>
          <legend className="sr-only">{t("register.wizard.support.title")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {SUPPORT.map((k) => (
              <OptionCard
                key={k}
                type="checkbox"
                name="support"
                value={k}
                label={t(`register.options.support.${k}`)}
                checked={support.includes(k)}
                onChange={(on) => toggleSupport(k, on)}
                invalid={bad("support")}
              />
            ))}
          </div>
          <FieldError message={msg("support")} />
        </fieldset>
        {support.includes("other") && (
          <Field
            label={t("register.wizard.support.otherLabel")}
            required
            error={msg("supportOther")}
          >
            <input
              name="supportOther"
              maxLength={150}
              value={other.support}
              onChange={(e) => setOther({ ...other, support: e.target.value })}
              aria-invalid={bad("supportOther")}
              className={inputClass(bad("supportOther"))}
            />
          </Field>
        )}
      </div>

      {/* 5 — Membership type */}
      <div className={stepClass(4)}>
        <fieldset aria-invalid={bad("membershipType")}>
          <legend className="sr-only">
            {t("register.wizard.membership.title")}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {MEMBERSHIP_TYPES.map((k) => (
              <OptionCard
                key={k}
                type="radio"
                name="membershipType"
                value={k}
                label={t(`types.${k}`)}
                checked={mtype === k}
                onChange={() => setMtype(k)}
                invalid={bad("membershipType")}
              />
            ))}
          </div>
          <FieldError message={msg("membershipType")} />
        </fieldset>
      </div>

      {/* 6 — Goal (optional) */}
      <div className={stepClass(5)}>
        <Field label={t("register.wizard.goal.label")}>
          <textarea
            name="goal"
            rows={5}
            maxLength={500}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder={t("register.wizard.goal.placeholder")}
            className={inputClass(bad("goal"))}
          />
        </Field>
      </div>

      {/* 7 — Account */}
      <div className={stepClass(6)}>
        <Field label={t("register.name")} required error={msg("name")}>
          <input
            name="name"
            autoComplete="name"
            maxLength={100}
            defaultValue={v.name}
            aria-invalid={bad("name")}
            className={inputClass(bad("name"))}
          />
        </Field>

        <fieldset aria-invalid={bad("memberKind")}>
          <legend className="mb-1 block text-sm font-medium text-neutral-700">
            {t("register.account.kind")} <span className="text-red-500">*</span>
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {MEMBER_KINDS.map((k) => (
              <OptionCard
                key={k}
                type="radio"
                name="memberKind"
                value={k}
                label={t(
                  k === "individual"
                    ? "register.account.kindIndividual"
                    : "register.account.kindRepresentative",
                )}
                checked={kind === k}
                onChange={() => setKind(k)}
                invalid={bad("memberKind")}
              />
            ))}
          </div>
          <FieldError message={msg("memberKind")} />
        </fieldset>

        {kind === "representative" && (
          <Field
            label={t("register.account.organization")}
            required
            error={msg("organization")}
          >
            <input
              name="organization"
              autoComplete="organization"
              maxLength={200}
              defaultValue={v.organization}
              aria-invalid={bad("organization")}
              className={inputClass(bad("organization"))}
            />
          </Field>
        )}

        <Field
          label={t("register.account.position")}
          hint={t("register.account.optional")}
        >
          <select
            name="position"
            defaultValue={v.position ?? ""}
            className={inputClass()}
          >
            <option value="">{t("register.account.positionNone")}</option>
            {POSITIONS.map((k) => (
              <option key={k} value={k}>
                {t(`register.options.position.${k}`)}
              </option>
            ))}
          </select>
        </Field>

        <fieldset>
          <legend className="mb-1 block text-sm font-medium text-neutral-700">
            {t("register.account.locationTitle")}{" "}
            <span className="font-normal text-neutral-500">
              ({t("register.account.optional")})
            </span>
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="sr-only">{t("register.account.country")}</span>
              <input
                name="country"
                autoComplete="country-name"
                maxLength={100}
                placeholder={t("register.account.country")}
                defaultValue={v.country}
                className={inputClass()}
              />
            </label>
            <label className="block">
              <span className="sr-only">{t("register.account.city")}</span>
              <input
                name="city"
                autoComplete="address-level1"
                maxLength={100}
                placeholder={t("register.account.city")}
                defaultValue={v.city}
                className={inputClass()}
              />
            </label>
          </div>
        </fieldset>

        <Field label={t("register.email")} required error={msg("email")}>
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={200}
            defaultValue={v.email}
            aria-invalid={bad("email")}
            className={inputClass(bad("email"))}
          />
        </Field>

        <Field
          label={t("register.password")}
          hint={t("register.passwordHint")}
          required
          error={msg("password")}
        >
          <span className="relative block">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              maxLength={72}
              aria-invalid={bad("password")}
              className={`${inputClass(bad("password"))} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={t(
                showPassword
                  ? "register.account.hidePassword"
                  : "register.account.showPassword",
              )}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-neutral-500 transition hover:bg-neutral-100"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </span>
        </Field>

        <label className="flex cursor-pointer items-start gap-3 text-sm text-neutral-700">
          <input
            type="checkbox"
            name="newsletter"
            defaultChecked={v.newsletter === "on"}
            className="mt-0.5 h-4 w-4 accent-brand-600"
          />
          {t("register.account.newsletter")}
        </label>

        <FormAlert tone="info">{t("register.process")}</FormAlert>
      </div>

      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="rounded-md border border-neutral-300 px-5 py-3 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
            >
              {t("register.wizard.back")}
            </button>
          )}
          {step < LAST ? (
            <button
              type="button"
              onClick={() => validateStep(step) && setStep(step + 1)}
              className="rounded-md bg-brand-600 px-7 py-3 text-sm font-semibold uppercase tracking-wider text-white transition hover:bg-brand-700"
            >
              {t("register.wizard.next")}
            </button>
          ) : (
            <SubmitButton
              pending={pending}
              label={t("register.submit")}
              pendingLabel={t("register.submitting")}
            />
          )}
          {step === GOAL_STEP && (
            <button
              type="button"
              onClick={() => {
                // Skipping means no answer, so drop anything typed.
                setGoal("");
                setStep(step + 1);
              }}
              className="px-2 py-3 text-sm font-medium text-neutral-500 underline transition hover:text-brand-700"
            >
              {t("register.wizard.skip")}
            </button>
          )}
        </div>
        <Link
          href="/login"
          onClick={onNavigate}
          className="text-sm font-medium text-brand-600 hover:underline"
        >
          {t("register.haveAccount")}
        </Link>
      </div>
    </form>
  );
}

/**
 * A radio/checkbox drawn as a card. Pass `checked` + `onChange` for a
 * controlled input, or `defaultChecked` to leave it to the form.
 */
function OptionCard({
  type,
  name,
  value,
  label,
  checked,
  defaultChecked,
  onChange,
  disabled,
  invalid,
}: {
  type: "radio" | "checkbox";
  name: string;
  value: string;
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-4 text-sm font-medium text-neutral-800 transition hover:border-brand-400 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-800 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:disabled]:hover:border-neutral-300 ${
        invalid ? "border-red-400" : "border-neutral-300"
      }`}
    >
      <input
        type={type}
        name={name}
        value={value}
        disabled={disabled}
        {...(checked === undefined
          ? { defaultChecked }
          : { checked, onChange: (e) => onChange?.(e.target.checked) })}
        className="h-4 w-4 shrink-0 accent-brand-600"
      />
      {label}
    </label>
  );
}
