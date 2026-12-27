import { Overpass } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { preload } from "react-dom";
import { CopyEmail } from "@/components/copy-email";
import { Drive } from "@/components/drive/drive";
import { RESUME_PATH, aiSmall, aiWork, education, experience, featured, otherProjects, profile, type Link as Go } from "@/lib/content";
import "./drive.css";

// The home page: a night drive west out of Calgary, one project per stop. The
// page is ordinary sections with ordinary text; components/drive draws the road behind them.

// Overpass is an open redrawing of Highway Gothic, the lettering on North American road signs.
const overpass = Overpass({ subsets: ["latin"], variable: "--font-overpass", display: "swap" });

type Panel = {
  slug: string;
  name: string;
  role?: string;
  body: string;
  more?: { title: string; body: string };
  links: Go[];
  still?: { src: string; width: number; height: number; alt: string };
  kind: "guide" | "service" | "attraction";
};

const own = (slug: string) => featured.find((p) => p.slug === slug)!;
const ai = (slug: string) => aiWork.find((p) => p.slug === slug)!;
const fromFeatured = (slug: string, kind: Panel["kind"]): Panel => {
  const p = own(slug);
  return { slug, name: p.name, role: p.role, body: p.summary, more: p.hardPart, links: p.links, still: p.shot, kind };
};
const fromAi = (slug: string): Panel => {
  const p = ai(slug);
  return { slug, name: p.name, role: p.role, body: p.summary, more: p.hardPart, links: p.links, still: p.shot, kind: "guide" };
};
const roads = aiSmall.find((p) => p.name === "Road object detection")!;

const golf = fromAi("motionlab");
const [mine, published] = ai("motionlab").scores!.rows;

// Alberta's sign colours: green for places, blue for food and services, brown for attractions.
const PANELS: Panel[] = [
  fromFeatured("cyd", "guide"),
  fromAi("genlabs"),
  {
    slug: "detection",
    name: roads.name,
    role: "Course project, team of three",
    body: roads.summary,
    more: { title: "What you're looking at", body: "The boxes on this road are worked out from the 3D scene, not by the trained model." },
    links: [],
    kind: "guide",
  },
  { ...golf, body: `${golf.body} It finds ${mine.value.toFixed(1)}% of them on the GolfDB benchmark, against ${published.value}% for SwingNet, the published model.` },
  fromFeatured("dawnrank", "attraction"),
  fromFeatured("groovi", "service"),
  { ...fromFeatured("eightfold", "attraction"), links: [...own("eightfold").links, ...own("eightfold").also!.items.map((i) => i.link)] },
];

const NewTab = () => <span className="sr-only"> (opens in a new tab)</span>;

export default function DrivePage() {
  // The biggest files start with the page instead of waiting for the scripts to ask.
  for (const f of ["hero.glb", "city.json"]) preload(`/drive/${f}`, { as: "fetch", crossOrigin: "anonymous" });
  preload("/drive/sky.webp", { as: "image", crossOrigin: "anonymous" });
  const mail = `mailto:${profile.email}`;
  return (
    <div className={`drive ${overpass.variable}`}>
      <Drive jobs={experience.map(({ company, start, end }) => ({ company, start, end }))} />
      <main id="main">
        <section id="top" data-stop="top">
          <div className="hero">
            <h1>{profile.name}</h1>
            <p>{profile.intro}</p>
            <div className="keys">
              <a href={mail} className="btn is-solid" data-track="email">
                Email me
              </a>
              <a href={RESUME_PATH} className="btn" data-track="resume-download">
                Résumé
              </a>
              <Link href="/simple" className="btn">
                No 3D
              </Link>
            </div>
          </div>
        </section>

        {PANELS.map((p, i) => (
          <section key={p.slug} id={p.slug} data-stop={p.slug} data-side={i % 2 ? "right" : "left"} aria-labelledby={`${p.slug}-name`}>
            <article className={`panel is-${p.kind}`}>
              <h2 id={`${p.slug}-name`}>{p.name}</h2>
              {p.role && <p className="role">{p.role}</p>}
              <p>{p.body}</p>
              {p.still && <Image className="still" src={p.still.src} width={p.still.width} height={p.still.height} alt={p.still.alt} sizes="(min-width: 900px) 460px, 90vw" />}
              {p.links.length > 0 && (
                <div className="keys">
                  {p.links.map((link, k) => (
                    <a key={link.href} href={link.href} className={`btn ${k === 0 ? "is-solid" : ""}`} target="_blank" rel="noreferrer" data-track={link.track}>
                      {link.label}
                      <NewTab />
                    </a>
                  ))}
                </div>
              )}
              {p.more && (
                <details>
                  <summary>{p.more.title}</summary>
                  <p>{p.more.body}</p>
                </details>
              )}
            </article>
          </section>
        ))}

        <section id="experience" data-stop="experience" data-side="left" aria-labelledby="experience-name">
          <article className="panel is-guide">
            <h2 id="experience-name">Experience</h2>
            <ul className="jobs">
              {experience.map((job) => (
                <li key={job.company}>
                  <strong>{job.company}</strong>
                  <span>
                    {job.start} to {job.end === "Now" ? "now" : job.end}
                  </span>
                  <em>{job.role}</em>
                </li>
              ))}
            </ul>
            <details>
              <summary>School and smaller projects</summary>
              <p>
                {education.degree}, {education.school}, {education.graduation}. {education.honours}.
              </p>
              <ul>
                {[...otherProjects, ...aiSmall.filter((p) => p !== roads)].map((p) => (
                  <li key={p.name}>
                    {p.href ? (
                      <a href={p.href} target="_blank" rel="noreferrer">
                        {p.name}
                        <NewTab />
                      </a>
                    ) : (
                      <strong>{p.name}</strong>
                    )}
                    . {p.summary}
                  </li>
                ))}
              </ul>
            </details>
          </article>
        </section>

        <section id="contact" data-stop="contact" aria-labelledby="contact-name">
          <div className="end">
            <h2 id="contact-name">Hiring for 2027?</h2>
            <p>
              I&apos;m looking for a full-time software engineering role starting January 2027, in Calgary, remote, or somewhere I can move to.{" "}
              {profile.workAuth.replace("H-1B", "H\u20111B")}
            </p>
            <div className="keys">
              <a href={mail} className="btn is-solid" data-track="email">
                Email me
              </a>
              <CopyEmail email={profile.email} className="btn" />
              <a href={RESUME_PATH} className="btn" data-track="resume-download">
                Résumé
              </a>
              <a href={profile.linkedin} className="btn" target="_blank" rel="noreferrer" data-track="linkedin">
                LinkedIn
                <NewTab />
              </a>
              <a href={profile.github} className="btn" target="_blank" rel="noreferrer" data-track="github">
                GitHub
                <NewTab />
              </a>
              <Link href="/blogs" className="btn">
                Writing
              </Link>
            </div>
            <p className="made">
              Built with real Calgary buildings, © OpenStreetMap contributors. <a href="/drive/CREDITS.txt">Model and photo credits</a>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
