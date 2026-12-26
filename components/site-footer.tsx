import Link from "next/link";
import { RESUME_PATH, profile } from "@/lib/content";
import { SoundToggle } from "./sound-toggle";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-rule" data-calm="0.9">
      <div className="wrap t-mono flex flex-col gap-5 py-10 text-graphite sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="text-ink-2">
            © {year} {profile.name}
          </span>
          <span className="px-2" aria-hidden="true">
            ·
          </span>
          Built with Next.js, hosted on Vercel
        </p>
        <ul className="flex flex-wrap items-center gap-x-5 sm:gap-y-2">
          <li>
            <a href={profile.github} target="_blank" rel="noreferrer" className="inline-block py-2.5 transition-colors hover:text-ink sm:py-0">
              GitHub ↗<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={profile.linkedin} target="_blank" rel="noreferrer" className="inline-block py-2.5 transition-colors hover:text-ink sm:py-0">
              LinkedIn ↗<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={RESUME_PATH} className="inline-block py-2.5 transition-colors hover:text-ink sm:py-0">
              Résumé PDF
            </a>
          </li>
          <li>
            <Link href="/stats" className="inline-block py-2.5 transition-colors hover:text-ink sm:py-0">
              Site stats →
            </Link>
          </li>
          <li>
            <SoundToggle />
          </li>
        </ul>
      </div>
    </footer>
  );
}
