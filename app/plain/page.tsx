import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { RESUME_PATH, experience, profile } from "@/lib/content";
import "./plain.css";

// A second take on the home page: written like a letter, set like a web page. No motion, no
// renders, no cards. The facts come from lib/content.ts and from the owner's own published posts
// (/blogs/the-webhook-that-never-fired, /blogs/one-curly-apostrophe-sms-segments).

export const metadata: Metadata = {
  title: "Abdelrahman Mohamed",
  robots: { index: false, follow: false },
};

const Out = ({ href, track, children }: { href: string; track?: string; children: React.ReactNode }) => (
  <a href={href} data-track={track}>
    {children}
  </a>
);

const lower = (text: string) => (text.startsWith("AI") ? text : text.charAt(0).toLowerCase() + text.slice(1));

const BROKE: Array<[string, string, string]> = [
  [
    "Aug 2025",
    "A double-click on Submit registered a child twice.",
    "Blocked the extra clicks. More duplicate bugs followed.",
  ],
  [
    "Sep 2025",
    "The form's autosave wrote a new spreadsheet row at every step. One export had more than 160 rows and only 24 real entries.",
    "Stopped the autosave flood and cleaned up the sheet.",
  ],
  [
    "Jul 2026",
    "Five families were charged after their payment plans had ended. The webhook that stops a plan was written correctly, but I had never registered it with Stripe, so it never ran.",
    "A job now asks Stripe every night which plans are paid off and stops them. The academy's owner settled those five with the families.",
  ],
  [
    "Jul 2026",
    "Two families were billed twice for a trip. I relied on Stripe's idempotency keys, which expire after 24 hours, and they reopened the page days later.",
    "The code checks for an existing subscription on that deposit before it makes one.",
  ],
  [
    "Aug 2026",
    "Parents' text replies weren't reaching anyone. The alert was sent last, after up to 50 API calls, and the request timed out first.",
    "The alert goes out first now. Filing the message can fail without losing it.",
  ],
  [
    "Oct 2026",
    "My first fix for duplicate payments let all ten of ten parallel saves through.",
    "Made the write itself the lock. That took 32 minutes.",
  ],
];

export default function Plain() {
  return (
    <div className="plain">
      <main id="main">
        <figure className="top">
          <Image
            src="/plain/nose-hill.jpg"
            width={2000}
            height={1851}
            priority
            sizes="100vw"
            alt="Abdelrahman in a black hoodie on a grassy hill at sunset, with downtown Calgary small on the horizon."
          />
          <figcaption>Me at Nose Hill Park. That&apos;s downtown Calgary behind me.</figcaption>
        </figure>

        <div className="page">
        <h1>Hi, I&apos;m Abdelrahman.</h1>
        <p className="hello">
          I finish my computer science degree at the University of Calgary in December 2026, and I&apos;m looking for a
          full-time software job starting January 2027. I&apos;d take one in Calgary, remote, or somewhere I can move to.
          I&apos;m Canadian, so a US job works on a TN visa.
        </p>
        <p className="hello">
          My email is <Out href={`mailto:${profile.email}`} track="email">{profile.email}</Out>. Here&apos;s my{" "}
          <Out href={RESUME_PATH} track="resume-download">résumé</Out>, my <Out href={profile.github} track="github">GitHub</Out>{" "}
          and my <Out href={profile.linkedin} track="linkedin">LinkedIn</Out>.
        </p>

        <h2>The soccer academy</h2>
        <div className="with-photo">
          <div>
            <p>
              Since May 2025 I&apos;ve been the only engineer at <Out href="https://cydsoccer.com" track="project:cyd-live">CYD Soccer Academy</Out>.
              About 300 families sign up, pay and get their texts and emails through code I wrote. When it breaks, a
              parent notices, and there&apos;s nobody else to fix it.
            </p>
            <p>
              My favourite bug: a training cancellation went out to 221 families and cost far more than it should have. The
              message had one curly apostrophe in it. That one character switches a text to a different encoding that fits 70
              characters in a message instead of 160. I wrote up{" "}
              <Link href="/blogs/one-curly-apostrophe-sms-segments">how it works and how I stopped it</Link>.
            </p>
            <p>
              The code is private, but there&apos;s a{" "}
              <Out href="https://github.com/VVarrior1/cyd-platform-case-study" track="project:cyd-case-study">case study</Out>. It runs on
              Next.js, TypeScript, Stripe and Twilio, with Google Sheets as the database, because that&apos;s where the staff
              already worked. I&apos;d use a real database next time.
            </p>
          </div>
          <figure>
            <Image src="/work/cyd-register-phone.jpg" width={1170} height={2532} sizes="260px" alt="The first step of the CYD sign-up form on a phone." />
            <figcaption>Step one of sign-up.</figcaption>
          </figure>
        </div>

        <h3>Things I broke there, and what I did about it</h3>
        <div className="scroll" tabIndex={0} role="region" aria-label="Things I broke, table">
          <table>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">What went wrong</th>
                <th scope="col">What I changed</th>
              </tr>
            </thead>
            <tbody>
              {BROKE.map(([when, what, fix]) => (
                <tr key={what}>
                  <th scope="row">{when}</th>
                  <td>{what}</td>
                  <td>{fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          The long version is in <Link href="/blogs/the-webhook-that-never-fired">The webhook that never fired</Link>.
        </p>

        <h2>Did AI write this?</h2>
        <p>
          A lot of it, yes. About 937 of my 1,156 commits on the academy&apos;s site were co-written with an AI coding assistant.
          It&apos;s how one person ships that much. It also means a lot of code went in with no second person reading it. In October 2026 I sat down and read every path that money takes through the app. I
          found that the checkout trusted a price sent by the browser, and fixed that and a few other things the same day.
        </p>

        <h2>Dawnrank, an iPhone app</h2>
        <p>
          A habit tracker inspired by Solo Leveling. You start at E rank, your habits are quests, there&apos;s a boss every week, and
          you try to reach S. It&apos;s written in Swift with no outside libraries, and it&apos;s on TestFlight.{" "}
          <Out href="https://dawnrank.vercel.app" track="project:dawnrank-site">See it</Out> or{" "}
          <Out href="https://github.com/VVarrior1/dawnrank" track="project:dawnrank-code">read the code</Out>.
        </p>
        <figure className="wide">
          <Image src="/work/dawnrank-screens.jpg" width={1440} height={1000} sizes="(min-width: 800px) 760px, 100vw" alt="Three Dawnrank screens: quests, status and vitals." />
          <figcaption>
            It once crashed at launch on a tester&apos;s phone and never on my computer. A real iPhone gives the main thread 1 MB of
            stack and the simulator gives it 8.
          </figcaption>
        </figure>

        <h2>Machine learning</h2>
        <div className="with-photo is-landscape">
          <div>
            <p>
              <strong><Out href="https://motionlab-app.vercel.app" track="project:motionlab-live">Motionlab</Out></strong> watches a
              video of a golf swing and finds its eight key moments. I trained the model, and it runs in your browser, so the
              video stays on your device. On the GolfDB benchmark it finds 81.0% of them. SwingNet, the published model, gets
              76.1%, and the rules I wrote by hand first got 53.6%.
            </p>
            <p>
              That isn&apos;t a fair fight, though. Mine starts from body positions that another network already worked out, and
              SwingNet starts from raw video. Mine is also still bad at the first and last moments.{" "}
              <Out href="https://github.com/VVarrior1/motionlab" track="project:motionlab-code">The code is here</Out>.
            </p>
          </div>
          <figure>
            <Image src="/work/motionlab-swing.jpg" width={1440} height={1110} sizes="(min-width: 800px) 420px, 100vw" alt="Motionlab showing a golfer with a skeleton drawn over them." />
            <figcaption>Not me golfing. Clip by TheHolstenthor, CC BY.</figcaption>
          </figure>
        </div>
        <p>
          <strong>Road object detection.</strong> Two classmates and I fine-tuned YOLO on traffic in Egypt, which has things
          the usual datasets leave out, like tuk-tuks and banners hung across the street. I trained the YOLOv11 half.
        </p>
        <p>
          <strong><Out href="https://genlabs.ca" track="project:genlabs-live">Gen Labs</Out>.</strong> Four of us started a company in June
          2025 that made AI agents for online stores. You could talk to one about a car, and it would look through the listings,
          the brochures or the web for an answer. I worked on it until January 2026, and the demos are still up.
        </p>
        <p>I also run open chat, image and video models at home on an RTX 5080.</p>

        <h2>Games</h2>
        <p>
          In <Out href="/play/eightfold/index.html" track="project:eightfold-play">Eightfold</Out> you fight the same 45 seconds up to
          eight times, and everyone you were in the earlier rounds fights next to you. It needs a computer with a mouse. I made two more:{" "}
          <Out href="/play/linchpin.html" track="project:linchpin-play">Linchpin</Out>, where you cut the link that holds the other
          machine together, and <Out href="/play/ergo.html" track="project:ergo-play">Ergo</Out>, a tower defence where you write the
          towers&apos; rules.
        </p>
        <figure className="wide">
          <Image src="/work/eightfold.jpg" width={1600} height={900} sizes="(min-width: 800px) 760px, 100vw" alt="Eightfold: coloured fighters against grey knights in a stone fort." />
          <figcaption>Everyone in colour is you.</figcaption>
        </figure>

        <h2>Other things</h2>
        <ul>
          <li>
            <Out href="https://groovicafe.ca" track="project:groovi-live">Groovi Café</Out>, a website for a matcha counter in northeast
            Calgary. You can pet the cat.
          </li>
          <li>
            <Out href="https://system-design-playground-pi.vercel.app">Systemlab</Out>, where you draw a system, send it traffic and see
            what falls over. I wrote the simulator.
          </li>
          <li>
            <Out href="https://github.com/VVarrior1/Vectorized-fashion-ai">Vectorized Fashion AI</Out>, clothing search by picture.
          </li>
          <li>
            A hackathon app that my friend and I built in 24 hours on 4 hours of sleep.{" "}
            <Link href="/blogs/going-for-glory-a-hackathon-story">We didn&apos;t win</Link>.
          </li>
        </ul>

        <h2>Jobs</h2>
        <ul className="jobs">
          {experience.map((job) => (
            <li key={job.company}>
              <strong>{job.company}</strong>, {lower(job.role)}.{" "}
              <span>
                {job.start} to {job.end === "Now" ? "now" : job.end}
              </span>
            </li>
          ))}
        </ul>
        <p>
          The <Out href={RESUME_PATH} track="resume-download">résumé</Out> says what I did at each one.
        </p>

        <h2>Not work</h2>
        <div className="snaps">
          <figure>
            <Image src="/plain/chess-2006.jpg" width={700} height={1123} sizes="(min-width: 800px) 240px, 45vw" alt="A chess app's stats page: bullet rating 2006, 1,338 games, 99.4th percentile." />
            <figcaption>I got to 2006 in bullet chess on August 29, 2025.</figcaption>
          </figure>
          <figure>
            <Image src="/plain/cat-white.jpg" width={900} height={1204} sizes="(min-width: 800px) 240px, 45vw" alt="A white cat with a dark patch on its head, licking its nose while someone scratches its chin." />
            <figcaption>My cat.</figcaption>
          </figure>
          <figure>
            <Image src="/plain/cat-tuxedo.jpg" width={900} height={1200} sizes="(min-width: 800px) 240px, 45vw" alt="A black and white cat looking straight at the camera." />
            <figcaption>Another cat.</figcaption>
          </figure>
        </div>
        <p>I also lift, collect fragrances and drink too much Red Bull.</p>

        <p className="last">
          If you&apos;re hiring, <Out href={`mailto:${profile.email}`} track="email">email me</Out>. I also{" "}
          <Link href="/blogs">write sometimes</Link>. If this page was too quiet, there&apos;s{" "}
          <Link href="/drive">one you can drive through</Link>.
        </p>
        </div>
      </main>
    </div>
  );
}
