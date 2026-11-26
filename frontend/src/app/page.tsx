import { ServiceStatus } from "@/components/service-status";
import Link from "next/link";

const pillars = [
  [
    "Understand the market",
    "Connect career decisions to the skills employers actually need.",
  ],
  [
    "Build with intention",
    "Turn demonstrated skills and gaps into a focused learning direction.",
  ],
  [
    "Learn from outcomes",
    "Connect applications and progress to your next career decision.",
  ],
];

export default function Home() {
  return (
    <main>
      <header>
        <Link className="brand" href="/">
          SkillTrajectory<span> / </span>
        </Link>
        <span className="badge">Foundation · Phase 1</span>
      </header>
      <section className="hero">
        <p className="eyebrow">AI career intelligence</p>
        <h1>
          Your next move.
          <br />
          <span>Grounded in evidence.</span>
        </h1>
        <p className="intro">
          A clearer path from software engineering to AI engineering. Connect
          market requirements, demonstrated skills, and career outcomes.
        </p>
        <a className="text-link" href="#direction">
          Explore the direction
        </a>
      </section>
      <section
        id="direction"
        className="pillars"
        aria-label="Product direction"
      >
        {pillars.map(([title, description]) => (
          <article key={title}>
            <h2>{title}</h2>
            <p>{description}</p>
          </article>
        ))}
      </section>
      <ServiceStatus />
      <footer>
        <span>SkillTrajectory</span>
        <p>
          Foundation in place. Career intelligence modules are planned for
          future phases.
        </p>
      </footer>
    </main>
  );
}
