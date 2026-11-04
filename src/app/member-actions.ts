"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { signIn, signOut } from "@/lib/auth";
import { checkCredentials } from "@/lib/credentials";
import { isStaff, requireMember } from "@/lib/dal";
import {
  STAFF_LABELS,
  formatApplicationNote,
  needTopics,
  supportTopics,
  type JoinAnswers,
} from "@/lib/join-questions";
import { routing, type Locale } from "@/i18n/routing";
import {
  failedFields,
  loginSchema,
  parseTopics,
  profileSchema,
  registerSchema,
  type MemberFormState,
} from "@/lib/member-schema";

function pickLocale(raw: FormDataEntryValue | null): Locale {
  return routing.locales.find((l) => l === raw) ?? routing.defaultLocale;
}

/** Text values from the form (never the password) to refill it after an error. */
function textValues(formData: FormData, keys: string[]) {
  const values: Record<string, string> = {};
  for (const key of keys) values[key] = String(formData.get(key) ?? "");
  return values;
}

const REGISTER_KEYS = [
  "name",
  "email",
  "memberKind",
  "organization",
  "position",
  "country",
  "city",
  "membershipType",
  "industry",
  "industryOther",
  "experience",
  "needsOther",
  "supportOther",
  "goal",
];

// ---------------- Registration ----------------
export async function registerMember(
  _prev: MemberFormState,
  formData: FormData,
): Promise<MemberFormState> {
  // Honeypot: real people never fill this hidden field. Pretend it worked so
  // bots get no signal.
  if (String(formData.get("website") ?? "") !== "") return { ok: true };

  const values = textValues(formData, REGISTER_KEYS);
  // Checkboxes post several values under one name.
  const needs = formData.getAll("needs").map(String);
  const support = formData.getAll("support").map(String);
  values.needs = needs.join(",");
  values.support = support.join(",");
  values.newsletter = formData.get("newsletter") === "on" ? "on" : "";

  const parsed = registerSchema.safeParse({
    ...Object.fromEntries(formData),
    needs,
    support,
  });
  if (!parsed.success) {
    return { error: "invalid", fields: failedFields(parsed.error), values };
  }

  const d = parsed.data;
  // Conditional answers are ignored unless their option is selected.
  const answers: JoinAnswers = {
    kind: d.memberKind,
    industry: d.industry,
    industryOther: d.industry === "other" ? d.industryOther : undefined,
    experience: d.experience,
    needs: d.needs,
    needsOther: d.needs.includes("other") ? d.needsOther : undefined,
    support: d.support,
    supportOther: d.support.includes("other") ? d.supportOther : undefined,
    goal: d.goal,
    city: d.city,
    newsletter: d.newsletter,
  };

  try {
    await prisma.user.create({
      data: {
        email: d.email,
        name: d.name,
        password: await bcrypt.hash(d.password, 10),
        // Role and status are fixed server-side; the form can never set them.
        role: "member",
        status: "pending",
        profile: {
          create: {
            // The column is required; individuals have no organization.
            organization:
              d.memberKind === "representative"
                ? (d.organization as string)
                : STAFF_LABELS.kind.individual,
            position: d.position ? STAFF_LABELS.position[d.position] : undefined,
            country: d.country,
            membershipType: d.membershipType,
            applicationNote: formatApplicationNote(answers),
            seeks: needTopics(answers.needs, answers.needsOther),
            offers: supportTopics(answers.support, answers.supportOther),
          },
        },
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "emailTaken", fields: ["email"], values };
    }
    console.error("[register] failed:", (error as Error).message);
    return { error: "server", values };
  }

  // Newsletter opt-in goes through the same inquiry record the footer form
  // uses. Best effort: the membership request has already been saved.
  if (d.newsletter) {
    try {
      await prisma.inquiry.create({
        data: {
          name: d.name,
          email: d.email,
          message: "Newsletter subscription",
          type: "newsletter",
        },
      });
    } catch (error) {
      console.error("[register] newsletter opt-in failed:", (error as Error).message);
    }
  }

  return { ok: true };
}

// ---------------- Login / logout ----------------
export async function loginMember(
  _prev: MemberFormState,
  formData: FormData,
): Promise<MemberFormState> {
  const locale = pickLocale(formData.get("locale"));
  const values = textValues(formData, ["email"]);

  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "credentials", values };

  const { email, password } = parsed.data;
  let check: Awaited<ReturnType<typeof checkCredentials>>;
  try {
    check = await checkCredentials(email, password);
  } catch (error) {
    // e.g. database unreachable: show a message instead of a crash page.
    console.error("[login] failed:", (error as Error).message);
    return { error: "server", values };
  }
  if (!check.ok) return { error: check.reason, values };

  // Staff sign in through /admin/login (it has its own session handling).
  if (isStaff(check.user)) return { error: "staff", values };

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: `/${locale}/account`,
    });
  } catch (error) {
    if (error instanceof AuthError) return { error: "credentials", values };
    throw error; // successful sign-in redirects by throwing
  }
  return {};
}

export async function logoutMember(formData: FormData) {
  const locale = pickLocale(formData.get("locale"));
  await signOut({ redirectTo: `/${locale}` });
}

// ---------------- Profile ----------------
export async function updateProfile(
  _prev: MemberFormState,
  formData: FormData,
): Promise<MemberFormState> {
  const locale = pickLocale(formData.get("locale"));
  const user = await requireMember(locale);

  const values = textValues(formData, [
    "organization",
    "position",
    "country",
    "phone",
    "about",
    "offers",
    "seeks",
  ]);
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "invalid", fields: failedFields(parsed.error), values };
  }

  const data = {
    ...parsed.data,
    offers: parseTopics(formData.get("offers")),
    seeks: parseTopics(formData.get("seeks")),
  };

  try {
    await prisma.memberProfile.upsert({
      where: { userId: user.id },
      update: data,
      create: { userId: user.id, ...data },
    });
  } catch (error) {
    console.error("[profile] failed:", (error as Error).message);
    return { error: "server", values };
  }
  return { ok: true, values };
}
