import type { Metadata } from "next";
import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";
import { GithubMark, LinkedinMark } from "@/components/brand-icons";
import { BrandMark } from "@/components/brand-mark";
import { CopyEmail } from "@/components/copy-email";
import { AiWork } from "@/components/reel/ai-work";
import { Director } from "@/components/reel/director";
import { Gradient } from "@/components/reel/gradient";
import { ReelHeader } from "@/components/reel/reel-header";
import { ReelShot } from "@/components/reel/shot";
import { SoundToggle } from "@/components/sound-toggle";
import { getAllBlogs } from "@/lib/blogs";
import { RESUME_PATH, education, experience, featured, otherProjects, pinnedPosts, profile, skills } from "@/lib/content";
import { formatDate } from "@/lib/date-utils";
import { pickHomePosts } from "@/lib/posts";
import { years } from "@/lib/reel-math";
import "../reel.css";

export const metadata: Metadata = { title: "The scroll version", robots: { index: false } };

export const revalidate = 300;

const NewTab = () => <span className="sr-only"> (opens in a new tab)</span>;

/** Projects whose picture and panel are dark, and names too long for a column. */
const DARK = new Set(["dawnrank", "eightfold"]);
const SHORT: Partial<Record<string, string>> = { cyd: "CYD Soccer" };

/** The wall's tiles: [ground class, picture or word]. Decoration only; everything on it is elsewhere on the page. */
const TILES: Array<[string, string]> = [
  ["", "/reel/cyd-wide.jpg"],
  ["is-cobalt", "~300 families"],
  ["", "/reel/eightfold-wide.jpg"],
  ["is-ice", "Calgary"],
  ["", "/work/dawnrank-screens.jpg"],
  ["is-black", "54 rules"],
  ["", "/work/groovi-home.jpg"],
  ["", "/reel/dawnrank-wide.jpg"],
  ["is-white", "17 drinks"],
  ["", "/work/linchpin.jpg"],
  ["is-cobalt", "2027"],
  ["", "/reel/groovi-wide.jpg"],
  ["is-black", "6 ranks"],
  ["", "/work/cyd-venue-picker.jpg"],
  ["is-ice", "One cat"],
];

export default async function Home() {
  const posts = await getAllBlogs();
  const shown = pickHomePosts(posts, pinnedPosts, 3);
  const spans = experience.map((job) => [job.start, job.end] as [string, string]);
  const mail = `mailto:${profile.email}`;

  return (
    <div id="reel">
      <ReelHeader />
      <main id="main">
        <section id="top" data-scene="open" style={{ ["--len" as string]: 2.4 }} aria-label="Introduction">
          <div className="reel-stage reel-field" data-ink="split">
            <Gradient />
            <div className="reel-hero">
              <h1>
                <span>{profile.firstName}</span> <span className="second">{profile.lastName}</span>
              </h1>
              <p className="lead">{profile.intro}</p>
              <ul className="facts">
                <li>{profile.availability}</li>
                {profile.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
              <div className="keys">
                <a href={mail} className="rkey is-solid" data-track="email">
                  Email me
                </a>
                <a href={RESUME_PATH} className="rkey" data-track="resume-download">
                  Résumé
                </a>
                <a href={profile.github} className="rkey is-round" target="_blank" rel="noreferrer" data-track="github" aria-label="GitHub (opens in a new tab)">
                  <GithubMark />
                </a>
                <a href={profile.linkedin} className="rkey is-round" target="_blank" rel="noreferrer" data-track="linkedin" aria-label="LinkedIn (opens in a new tab)">
                  <LinkedinMark />
                </a>
              </div>
              <Image
                src="/portrait-snow.jpg"
                width={1200}
                height={1500}
                priority
                alt="Abdelrahman Mohamed, smiling outside in the snow"
                sizes="(min-width: 900px) 30vw, 40vw"
                className="portrait"
              />
            </div>
            <ul className="reel-cols" aria-label="Featured projects">
              {featured.map((project) => (
                <li key={project.slug} className={`reel-col is-${project.slug}`} data-ink="solid">
                  <a href={`#${project.slug}`}>
                    <Image src={`/reel/${project.slug}-tall.jpg`} fill alt="" sizes="(min-width: 900px) 26vw, 51vw" />
                    <span>{SHORT[project.slug] ?? project.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div id="work">
          <h2 className="sr-only">Work</h2>
          {featured.map((project, index) => (
            <Fragment key={project.slug}>
              <article
                id={project.slug}
                className={`reel-project is-${project.slug} ${index % 2 ? "" : "is-flipped"}`}
                aria-labelledby={`${project.slug}-title`}
              >
                <div className="picture" data-ink={DARK.has(project.slug) ? "light" : "dark"}>
                  <Image src={`/reel/${project.slug}-wide.jpg`} fill alt={project.pictureAlt} sizes="100vw" className="pic-wide" />
                  <Image src={`/reel/${project.slug}-tall.jpg`} fill alt={project.pictureAlt} sizes="100vw" className="pic-tall" />
                  <div className="title">
                    <h3 id={`${project.slug}-title`}>{project.name}</h3>
                    <p>{project.line}</p>
                  </div>
                </div>
                <div className="body" data-ink={DARK.has(project.slug) ? "light" : "dark"}>
                  <p className="role">{project.role}</p>
                  <p className="summary">{project.summary}</p>
                  <ul className="links">
                    {project.links.map((link, i) => (
                      <li key={link.href}>
                        <a href={link.href} target="_blank" rel="noreferrer" data-track={link.track} className={`rkey ${i === 0 ? "is-solid" : ""}`}>
                          {link.label}
                          <span className="sr-only"> {project.name}</span>
                          <NewTab />
                        </a>
                      </li>
                    ))}
                  </ul>
                  <dl>
                    {project.facts.map((fact) => (
                      <div key={fact.label}>
                        <dt>{fact.label}</dt>
                        <dd>{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <ReelShot project={project} />
                  <h4>{project.hardPart.title}</h4>
                  <p>{project.hardPart.body}</p>
                  <p className="stack">{project.stack.join(", ")}</p>
                  {project.also && (
                    <div className="also">
                      <h4>{project.also.title}</h4>
                      <ul>
                        {project.also.items.map((item) => (
                          <li key={item.name}>
                            <p>
                              <strong>{item.name}.</strong> {item.summary}
                            </p>
                            <a href={item.link.href} target="_blank" rel="noreferrer" data-track={item.link.track} className="rkey">
                              {item.link.label}
                              <NewTab />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </article>
              {index === 0 && <AiWork />}
            </Fragment>
          ))}
        </div>

        <section className="reel-more" data-ink="dark" aria-labelledby="more-title">
          <h2 id="more-title">Smaller things</h2>
          <ul>
            {otherProjects.map((project) => (
              <li key={project.name}>
                <h3>
                  {project.href ? (
                    <a href={project.href} target="_blank" rel="noreferrer">
                      {project.name}
                      <NewTab />
                    </a>
                  ) : (
                    project.name
                  )}
                </h3>
                <p>{project.summary}</p>
                <p className="stack">
                  {project.stack}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <div id="experience" data-ink="light" className="reel-experience">
          <section data-scene="time" style={{ ["--len" as string]: 2.1 }} aria-labelledby="experience-title">
            <div className="reel-stage">
              <h2 id="experience-title">Experience</h2>
              <div className="track" aria-hidden="true">
                <div className="reel-years">
                  {years(spans, profile.availableFrom).map((tick) => (
                    <span key={tick.year} className={tick.at > 0.95 ? "is-last" : undefined} style={{ left: `${tick.at * 100}%` }}>
                      {tick.year}
                    </span>
                  ))}
                </div>
                <svg data-until={profile.availableFrom} />
                {experience.map((job) => (
                  <span key={job.company} data-lane="" data-start={job.start} data-end={job.end}>
                    {job.company}
                  </span>
                ))}
              </div>
            </div>
          </section>
          <ol>
            {experience.map((job) => (
              <li key={`${job.company}-${job.start}`}>
                <div>
                  <h3>
                    {job.link ? (
                      <a href={job.link} target="_blank" rel="noreferrer">
                        {job.company}
                        <NewTab />
                      </a>
                    ) : (
                      job.company
                    )}
                  </h3>
                  <p className="when">
                    {job.start} to {job.end === "Now" ? "now" : job.end}, {job.place}
                  </p>
                </div>
                <div>
                  <p className="job">{job.role}</p>
                  <p>{job.summary}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <section className="reel-about" data-ink="dark" aria-labelledby="about-title">
          <div>
            <h2 id="about-title">Background</h2>
            <p className="big">
              {education.degree}, {education.school}, {education.graduation}.
            </p>
            <p>{education.honours}. Courses I&apos;d point to: {education.coursework.join(", ").toLowerCase()}.</p>
            <p>{profile.personal}</p>
          </div>
          <dl>
            {skills.map((skill) => (
              <div key={skill.group}>
                <dt>{skill.group}</dt>
                <dd>{skill.items}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="writing" className="reel-writing" data-ink="light" aria-labelledby="writing-title">
          <h2 id="writing-title">Writing</h2>
          <ul>
            {shown.map((post) => (
              <li key={post.slug}>
                <Link href={`/blogs/${post.slug}`}>
                  <h3>{post.title.trim()}</h3>
                  <span>{formatDate(post.date)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/blogs" className="rkey">
            All {posts.length} posts
          </Link>
        </section>

        <section data-scene="wall" style={{ ["--len" as string]: 2.7 }} aria-labelledby="contact-title">
          {/* The link lands on the last screen, past the wall. */}
          <span id="contact" className="reel-landing" />
          <div className="reel-stage" data-ink="solid">
            <div className="reel-tiles" aria-hidden="true">
              {Array.from({ length: 7 }, (_, r) => (
                <div key={r} className="reel-row">
                  {Array.from({ length: 7 }, (_, c) => {
                    if (r === 3 && c === 3)
                      return (
                        <div key={c} className="reel-tile reel-field">
                          <BrandMark className="h-auto w-[46%]" />
                        </div>
                      );
                    const [ground, content] = TILES[(r * 4 + c) % TILES.length];
                    return (
                      <div key={c} className={`reel-tile ${ground}`}>
                        {ground ? content : <Image src={content} fill alt="" sizes="(min-width: 800px) 40vw, 60vw" />}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="reel-end reel-field" data-ink="split">
              <Gradient low />
              <div className="card">
                <h2 id="contact-title">
                  Hiring for <span className="second">2027?</span>
                </h2>
                <p>
                  I&apos;m looking for a full-time software engineering role starting January 2027, in Calgary, remote, or somewhere I can move to.{" "}
                  {profile.workAuth}
                </p>
                <a href={mail} data-track="email" className="address">
                  {profile.email.split("@")[0]}
                  <wbr />@{profile.email.split("@")[1]}
                </a>
                <div className="keys">
                  <a href={mail} className="rkey is-solid" data-track="email">
                    Email me
                  </a>
                  <CopyEmail email={profile.email} className="rkey" />
                  <a href={RESUME_PATH} className="rkey" data-track="resume-download">
                    Résumé
                  </a>
                  <a href={profile.linkedin} className="rkey" target="_blank" rel="noreferrer" data-track="linkedin">
                    LinkedIn
                    <NewTab />
                  </a>
                </div>
              </div>
              <footer>
                <span>© {new Date().getFullYear()} {profile.name}</span>
                <a href={profile.github} target="_blank" rel="noreferrer">
                  GitHub
                  <NewTab />
                </a>
                <Link href="/stats">Site stats</Link>
                <SoundToggle />
              </footer>
            </div>
          </div>
        </section>
      </main>
      <Director />
    </div>
  );
}
