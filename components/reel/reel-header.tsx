"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import { CommandMenu } from "@/components/command-menu";
import { MusicPlayer } from "@/components/music-player";
import { RESUME_PATH } from "@/lib/content";

const links = [
  { href: "#work", label: "Work" },
  { href: "#ai", label: "AI" },
  { href: "#experience", label: "Experience" },
  { href: "/blogs", label: "Writing" },
  { href: "/gallery", label: "Gallery" },
  { href: "#contact", label: "Contact" },
];

/** The home page's header: no bar, just ink that follows the ground under it (data-on, set by the director). */
export function ReelHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="reel-header" data-reel-header="" data-on="dark" data-open={open ? "" : undefined}>
      <Link href="/" aria-label="Abdelrahman Mohamed, home" className="reel-brand">
        <BrandMark className="h-[21px] w-auto" />
      </Link>
      <nav aria-label="Main" className="reel-nav">
        {links.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
        <CommandMenu />
        <MusicPlayer />
      </nav>
      <button type="button" className="reel-menu" aria-expanded={open} aria-controls="reel-nav" onClick={() => setOpen((value) => !value)}>
        {open ? "Close" : "Menu"}
      </button>
      {open && (
        <nav id="reel-nav" aria-label="Main" className="reel-sheet">
          {links.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
          <a href={RESUME_PATH} data-track="resume-download">
            Résumé
          </a>
        </nav>
      )}
    </header>
  );
}
