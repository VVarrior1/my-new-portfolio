import type { Metadata } from "next";
import { Radio_Canada_Big } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { RESUME_PATH, experience, profile } from "@/lib/content";
import "./simple.css";
import cydSignup from "./img/cyd-signup.jpg";
import cydVenues from "./img/cyd-venues.jpg";
import dawnrankQuests from "./img/dawnrank-quests.jpg";
import dawnrankS from "./img/dawnrank-s.jpg";
import eightfold from "./img/eightfold.jpg";
import genlabs from "./img/genlabs.jpg";
import groovi from "./img/groovi.jpg";
import me from "./img/me.jpg";
import motionlabEvents from "./img/motionlab-events.jpg";
import motionlabTop from "./img/motionlab-top.jpg";

// The work in pictures. The page is white and black; every colour on it comes from a picture. Each picture is
// cropped until it fills its own frame, so a dark app, a photo and a café menu can sit side by side without mats,
// device frames or shadows. Facts: lib/content.ts and the owner's published posts.

const face = Radio_Canada_Big({ subsets: ["latin"], variable: "--cb-face", display: "swap" });

export const metadata: Metadata = {
  title: "Abdelrahman Mohamed, software engineer",
  alternates: { canonical: "/" },
};

const Out = ({ href, track, children }: { href: string; track: string; children: React.ReactNode }) => (
  <a href={href} data-track={track}>
    {children}
  </a>
);

const Reach = () => (
  <ul className="reach">
    <li>
      <a className="solid" href={`mailto:${profile.email}`} data-track="email">
        Email me
      </a>
    </li>
    <li>
      <Out href={RESUME_PATH} track="resume-download">
        Résumé
      </Out>
    </li>
    <li>
      <Out href={profile.github} track="github">
        GitHub
      </Out>
    </li>
    <li>
      <Out href={profile.linkedin} track="linkedin">
        LinkedIn
      </Out>
    </li>
  </ul>
);

export default function CleanB() {
  return (
    <div className={`simple ${face.variable}`}>
      <main id="main">
        <header className="top">
          <div className="words">
            <h1>Abdelrahman Mohamed</h1>
            <p>
              I&rsquo;m a software engineer in Calgary. I build full-stack and AI products, and I finish my computer science
              degree in December 2026.
            </p>
            <p>
              I&rsquo;m looking for a full-time job from January 2027, here or anywhere I can move to. I&rsquo;m Canadian, so
              a US job works on a TN visa.
            </p>
            <Reach />
          </div>
          <Image
            src={me}
            priority
            sizes="(min-width: 900px) 56vw, 100vw"
            alt="Abdelrahman, smiling in a black hoodie on a grassy hill at sunset, with downtown Calgary on the horizon."
          />
        </header>

        <section aria-labelledby="cb-work" className="work">
          <h2 id="cb-work" className="sr-only">
            Work
          </h2>

          <article className="cyd">
            <div className="pics">
              <Image
                src={cydVenues}
                sizes="(min-width: 900px) 820px, 60vw"
                alt="The sign-up's venue picker: four Calgary schools, two of them greyed out because the group is full or doesn't fit the child's age."
              />
              <Image src={cydSignup} sizes="(min-width: 900px) 300px, 40vw" alt="The first step of the sign-up form on a phone." />
            </div>
            <div className="text">
              <div>
                <h3>CYD Soccer Academy</h3>
                <ul className="links">
                  <li>
                    <Out href="https://cydsoccer.com" track="project:cyd-live">
                      Live site
                    </Out>
                  </li>
                  <li>
                    <Out href="https://github.com/VVarrior1/cyd-platform-case-study" track="project:cyd-case-study">
                      Case study
                    </Out>
                  </li>
                </ul>
              </div>
              <div>
                <p>
                  About 300 families sign up, pay and get their texts through a platform I&rsquo;ve built and run on my own since
                  May 2025. In July 2026 one notice to 221 parents was billed as five texts each instead of two. A single curly
                  apostrophe is enough to do that, so the app now catches it before anyone presses send.
                </p>
                <details>
                  <summary>How one apostrophe does that</summary>
                  <p>
                    A long text is billed in parts of 153 characters. One curly apostrophe or emoji switches the whole message to
                    an encoding that fits 67, and nothing warns you. The app now swaps those characters out, shows staff the count
                    and the cost while they type, and runs the same check on the server.
                  </p>
                  <p>
                    I wrote up <Link href="/blogs/one-curly-apostrophe-sms-segments">the whole fix</Link>, and a worse one:{" "}
                    <Link href="/blogs/the-webhook-that-never-fired">the payment webhook that never fired</Link>.
                  </p>
                </details>
              </div>
            </div>
          </article>

          <div className="pair is-first">
            <article className="dawnrank">
              <div className="pics">
                <Image src={dawnrankQuests} sizes="(min-width: 900px) 290px, 50vw" alt="Dawnrank's main screen: a level 19 hero in armour above the day's quests, Read and Train, both ticked off." />
                <Image src={dawnrankS} sizes="(min-width: 900px) 290px, 50vw" alt="The rank-up screen at S rank: a hero with golden wings." />
              </div>
              <h3>Dawnrank</h3>
              <p>
                An iPhone habit tracker inspired by Solo Leveling. Your habits are quests, and you climb from E rank to S. I wrote
                it in Swift with no outside libraries, and it&rsquo;s on TestFlight.
              </p>
              <details>
                <summary>The crash that only real phones had</summary>
                <p>
                  An iPhone gives an app&rsquo;s main thread 1&nbsp;MB of stack and the simulator gives it 8, so one oversized view
                  crashed at launch on a tester&rsquo;s phone and nowhere else. I built the simulator version with a 1&nbsp;MB stack
                  to see it happen, then split the view up.
                </p>
              </details>
              <ul className="links">
                <li>
                  <Out href="https://dawnrank.vercel.app" track="project:dawnrank-site">
                    Website
                  </Out>
                </li>
                <li>
                  <Out href="https://github.com/VVarrior1/dawnrank" track="project:dawnrank-code">
                    Code
                  </Out>
                </li>
              </ul>
            </article>

            <article className="motionlab">
              <div className="pics">
                <Image src={motionlabTop} sizes="(min-width: 900px) 580px, 100vw" alt="A golfer at the top of his swing with a yellow skeleton drawn over him by Motionlab." />
                <Image src={motionlabEvents} sizes="(min-width: 900px) 580px, 100vw" alt="The eight moments Motionlab found in the same swing, from address to finish." />
              </div>
              <h3>Motionlab</h3>
              <p>
                I trained a small model that finds the eight key moments of a golf swing in a phone video. It runs in your browser,
                so the video is never uploaded.
              </p>
              <details>
                <summary>How good it is</summary>
                <p>
                  On the GolfDB benchmark it finds 81.0% of the moments, and SwingNet, the published model, finds 76.1%. That
                  isn&rsquo;t like for like: mine starts from body positions another network already worked out, and SwingNet starts
                  from raw video. Mine is still weak on the first and last moments.
                </p>
                <p>The golfer isn&rsquo;t me. Clip by TheHolstenthor, CC BY.</p>
              </details>
              <ul className="links">
                <li>
                  <Out href="https://motionlab-app.vercel.app" track="project:motionlab-live">
                    Try it
                  </Out>
                </li>
                <li>
                  <Out href="https://github.com/VVarrior1/motionlab" track="project:motionlab-code">
                    Code
                  </Out>
                </li>
              </ul>
            </article>
          </div>

          <article className="eightfold">
            <Image src={eightfold} sizes="(min-width: 900px) 880px, 100vw" alt="Eightfold: fighters in different colours battle grey knights inside a small stone fort." />
            <div>
              <h3>Eightfold</h3>
              <p>
                A game where you fight the same 45 seconds up to eight times, next to everyone you were before. Everyone in colour
                here is you.
              </p>
              <ul className="links">
                <li>
                  <Out href="/play/eightfold/index.html" track="project:eightfold-play">
                    Play it
                  </Out>{" "}
                  <span>on a computer</span>
                </li>
              </ul>
            </div>
          </article>

          <div className="pair is-second">
            <article className="genlabs">
              <Image src={genlabs} sizes="(min-width: 900px) 640px, 100vw" alt="A Gen Labs demo: a chat panel over a photo of an old BMW, showing two cars the agent found." />
              <h3>Gen Labs</h3>
              <p>
                Four of us started a company that made AI agents for online stores. You ask about a car, and the agent looks
                through the listings, the brochures or the web for the answer.
              </p>
              <ul className="links">
                <li>
                  <Out href="https://genlabs.ca" track="project:genlabs-live">
                    Demos
                  </Out>
                </li>
              </ul>
            </article>

            <article className="groovi">
              <Image src={groovi} sizes="(min-width: 900px) 520px, 100vw" alt="The Groovi Café menu: three hand-drawn cats sitting in a bowl, a mug and a teapot." />
              <h3>Groovi Café</h3>
              <p>
                The website for a matcha counter in northeast Calgary. The logo only existed as a screenshot, so I redrew the cat in
                parts that can move. You can pet it.
              </p>
              <ul className="links">
                <li>
                  <Out href="https://groovicafe.ca" track="project:groovi-live">
                    Visit
                  </Out>
                </li>
              </ul>
            </article>
          </div>
        </section>

        <div className="rest">
          <section aria-labelledby="cb-jobs">
            <h2 id="cb-jobs">Experience</h2>
            <ul className="jobs">
              {experience.map((job) => (
                <li key={job.company}>
                  <strong>{job.company}</strong>
                  <span className="role">{job.role}</span>
                  <span className="when">
                    {job.start} to {job.end === "Now" ? "now" : job.end}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="cb-also">
            <h2 id="cb-also">Smaller things</h2>
            <ul className="also">
              <li>
                <Out href="https://system-design-playground-pi.vercel.app" track="project:systemlab">
                  Systemlab
                </Out>
                , where you draw a system, send it traffic and see what breaks.
              </li>
              <li>A YOLO model that two classmates and I fine-tuned on Egyptian traffic, tuk-tuks included.</li>
              <li>
                Two more games,{" "}
                <Out href="/play/linchpin.html" track="project:linchpin-play">
                  Linchpin
                </Out>{" "}
                and{" "}
                <Out href="/play/ergo.html" track="project:ergo-play">
                  Ergo
                </Out>
                .
              </li>
              <li>Open chat, image and video models that I run at home on an RTX 5080.</li>
            </ul>
          </section>
        </div>
      </main>

      <footer>
        <div>
          <h2>If you&rsquo;re hiring, write to me.</h2>
          <p>
            <a className="address" href={`mailto:${profile.email}`} data-track="email">
              {profile.email}
            </a>
          </p>
        </div>
        <ul>
          <li>
            <Out href={RESUME_PATH} track="resume-download">
              Résumé
            </Out>
          </li>
          <li>
            <Out href={profile.github} track="github">
              GitHub
            </Out>
          </li>
          <li>
            <Out href={profile.linkedin} track="linkedin">
              LinkedIn
            </Out>
          </li>
          <li>
            <Link href="/blogs">Writing</Link>
          </li>
          <li>
            <Link href="/">The 3D version</Link>
          </li>
        </ul>
      </footer>
    </div>
  );
}
