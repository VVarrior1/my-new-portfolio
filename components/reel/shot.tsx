"use client";

import Image from "next/image";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { FeaturedProject } from "@/lib/content";

/** The real screenshot. Select it to see it full size, with the phone view when there is one. */
export function ReelShot({ project }: { project: FeaturedProject }) {
  const { shot, phone, name, caption } = project;
  return (
    <Dialog>
      <figure className="reel-shot">
        <DialogTrigger asChild>
          <button type="button" aria-label={`Enlarge screenshots of ${name}`}>
            <Image src={shot.src} width={shot.width} height={shot.height} alt={shot.alt} sizes="(min-width: 900px) 46vw, 92vw" />
          </button>
        </DialogTrigger>
        <figcaption>{caption}</figcaption>
      </figure>
      <DialogContent className="max-h-[92vh] w-[min(96vw,1280px)] max-w-none overflow-y-auto rounded-[1.5rem] bg-paper p-4 sm:max-w-none sm:p-6">
        <DialogTitle className="pr-10 text-[1.25rem] font-semibold">{name}</DialogTitle>
        <DialogDescription className="text-[0.9375rem] text-ink-2">{shot.alt}</DialogDescription>
        <div className={phone ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]" : ""}>
          <Image src={shot.src} width={shot.width} height={shot.height} alt={shot.alt} sizes="96vw" className="h-auto w-full rounded-[0.875rem]" />
          {phone && <Image src={phone.src} width={phone.width} height={phone.height} alt={phone.alt} sizes="260px" className="mx-auto h-auto w-full max-w-[260px] rounded-[1.25rem]" />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
