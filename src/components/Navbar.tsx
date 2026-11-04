"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import Image from "next/image";
import { User } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { CyclingFlag } from "./CyclingFlag";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { JoinModal } from "./member/JoinModal";

const links = [
  { href: "/", key: "home" },
  { href: "/about", key: "about" },
  { href: "/membership", key: "membership" },
  { href: "/services", key: "services" },
  { href: "/news", key: "news" },
  { href: "/events", key: "events" },
  { href: "/contact", key: "contact" },
] as const;

export function Navbar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <BrandLogo size={46} priority />
          <span className="leading-tight">
            <span className="flex items-center gap-2 font-serif text-xl font-semibold tracking-wide text-brand-700">
              {t("brandName")}
              <span className="flex items-center gap-1">
                <Image
                  src="/dalbaa.png"
                  alt="Mongolia"
                  width={24}
                  height={16}
                  className="h-4 w-auto rounded-[2px]"
                />
                <CyclingFlag />
              </span>
            </span>
            <span className="block text-[11px] text-neutral-500">
              {t("tagline")}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center xl:flex">
          {links.map((l) => {
            const active = isActive(l.href);
            return (
              <Link
                key={l.key}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`group relative whitespace-nowrap px-2 py-2 text-[13px] font-medium uppercase transition-colors ${
                  active ? "text-brand-700" : "text-neutral-600 hover:text-brand-700"
                }`}
              >
                {t(l.key)}
                <span
                  className={`pointer-events-none absolute inset-x-2 bottom-1 h-0.5 origin-left rounded-full bg-brand-600 transition-transform duration-300 ease-out ${
                    active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          <Link
            href="/login"
            aria-label={t("login")}
            title={t("login")}
            className="rounded-full p-1.5 text-brand-700 transition hover:bg-brand-50"
          >
            <User className="h-5 w-5" strokeWidth={1.75} />
          </Link>
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => setJoinOpen(true)}
            className="hidden rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 sm:inline-block"
          >
            {t("join")}
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-md p-2 text-brand-700 xl:hidden"
            aria-label="Toggle menu"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-neutral-100 bg-white xl:hidden">
          <div className="mx-auto max-w-7xl space-y-1 px-4 py-3">
            {links.map((l) => (
              <Link
                key={l.key}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`block rounded-md px-3 py-2 text-sm font-medium uppercase ${
                  isActive(l.href)
                    ? "bg-brand-50 text-brand-700"
                    : "text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                {t(l.key)}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm font-medium uppercase text-neutral-700 hover:bg-neutral-50"
            >
              {t("login")}
            </Link>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setJoinOpen(true);
              }}
              className="mt-2 block w-full rounded-full bg-brand-600 px-4 py-2 text-center text-sm font-semibold text-white"
            >
              {t("join")}
            </button>
          </div>
        </nav>
      )}
      <JoinModal open={joinOpen} onClose={() => setJoinOpen(false)} />
    </header>
  );
}
