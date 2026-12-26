import Image from "next/image";
import { aiSmall, aiWork } from "@/lib/content";

const NewTab = () => <span className="sr-only"> (opens in a new tab)</span>;

/** AI and machine learning, right after the first featured project. */
export function AiWork() {
  return (
    <section id="ai" className="reel-ai" data-ink="light" aria-labelledby="ai-title">
      <h2 id="ai-title">AI and machine learning</h2>
      {aiWork.map((project) => (
        <article key={project.slug} className={`ai-row is-${project.slug}`} aria-labelledby={`${project.slug}-title`}>
          <div>
            <h3 id={`${project.slug}-title`}>{project.name}</h3>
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
            <h4>{project.hardPart.title}</h4>
            <p>{project.hardPart.body}</p>
            <p className="stack">{project.stack}</p>
          </div>
          <div>
            <figure className="ai-shot">
              <Image src={project.shot.src} width={project.shot.width} height={project.shot.height} alt={project.shot.alt} sizes="(min-width: 900px) 46vw, 92vw" />
              <figcaption>{project.shot.caption}</figcaption>
            </figure>
            {project.scores && (
              <figure className="ai-scores">
                <h4>{project.scores.title}</h4>
                <ul>
                  {project.scores.rows.map((row) => (
                    <li key={row.label} className={row.own ? "is-own" : undefined}>
                      <p>
                        <span>{row.label}</span> <span>{row.value.toFixed(1)}%</span>
                      </p>
                      <i aria-hidden="true" style={{ ["--v" as string]: `${row.value}%` }} />
                    </li>
                  ))}
                </ul>
                <figcaption>{project.scores.note}</figcaption>
              </figure>
            )}
          </div>
        </article>
      ))}
      <ul className="ai-small">
        {aiSmall.map((project) => (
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
            {project.stack && <p className="stack">{project.stack}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
