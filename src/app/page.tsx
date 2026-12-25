import type { CSSProperties } from "react";
import Link from "next/link";
import { Avatar } from "./marks";
import ProductScene from "./product-scene";
import Walkthrough from "./walkthrough";
import { projectRubric } from "@/features/interviews/project-rubric";
import { quizBands } from "@/features/assessments/feedback";

const sample = [
  ["Maya Chen", "Demand forecasting", "91.25"],
  ["Noah Patel", "Search relevance", "87.50"],
  ["Ari Shah", "Model monitoring", "82.50"],
];
// Bar start and width as CSS values; a background position is relative to the free space.
const bar = (from: number, width: number) =>
  ({ "--from": (width < 100 ? (from / (100 - width)) * 100 : 0) + "%", "--w": width + "%" }) as CSSProperties;

export default function Home() {
  return (
    <div className="home">
      <section className="intro band">
        <div>
          <h1>Let your work speak.</h1>
          <p className="intro-copy">
            Show how you solved a real problem in a technical interview.
            Get rated by a professional and let hiring teams find you by skill.
          </p>
          <Link className="button accent" href="/workspace">
            Build your profile
          </Link>
          <p className="hiring-link"><Link href="#hiring">Hiring? See the leaderboard</Link></p>
        </div>
        <div className="stage">
          <ProductScene />
          <div className="stage-score">
            <strong>87.5</strong>
            <span>
              <b>Project interview</b>
              Sample score out of 100
            </span>
          </div>
        </div>
      </section>
      <section className="walk" id="hiring">
        <div>
          <p className="eyebrow">For hiring teams</p>
          <h2>See the work behind the score.</h2>
          <p>Choose a domain, open a candidate’s profile and see how they explained a project. Compare interviews scored with the same rubric, then shortlist candidates and ask who’s interested.</p>
          <Link className="button" href="/employer">Find candidates</Link>
        </div>
        <div className="example">
          <div className="example-head"><span>Sample leaderboard</span><span>Machine learning</span></div>
          <h3>Project interview · v1</h3>
          <ol className="sample-board">
            {sample.map(([name, project, score]) => (
              <li key={name}>
                <Avatar name={name} />
                <div>{name}<small>{project}</small></div>
                <strong>{score}</strong>
              </li>
            ))}
          </ol>
          <p className="small">Illustrative profiles · Interview score out of 100</p>
        </div>
      </section>
      <Walkthrough />
      <section className="rating-guide" id="evidence">
        <div>
          <p className="eyebrow">How ratings work</p>
          <h2>
            What earns a rank?
          </h2>
          <p>
            Your most recent listed interview sets your rank for each company, domain and rubric version. Ties share a rank. Quizzes show what you know separately. Practice stays private.
          </p>
        </div>
        <div>
          <h3>Quiz performance</h3>
          <p>
            Earn points for correct answers. Unanswered questions earn zero.
            Your band uses the share of available points you earned.
          </p>
          <dl>
            {quizBands.map((b, i) => (
              <div key={b.label} style={bar(b.minimum, (quizBands[i - 1]?.minimum ?? 100) - b.minimum)}>
                <dt>{b.label}</dt>
                <dd>
                  {i === 0
                    ? "90–100%"
                    : b.minimum +
                      "% to under " +
                      quizBands[i - 1].minimum +
                      "%"}
                </dd>
              </div>
            ))}
          </dl>
          <h3>Project interview</h3>
          <p>
            In this sample rubric, your interviewer scores each area from 0 to
            4. Each rating earns that fraction of its weight. An administrator
            reviews the evaluation before publication.
          </p>
          <dl>
            {projectRubric.map((c) => (
              <div key={c.title} style={bar(0, c.weight)}>
                <dt>{c.title}</dt>
                <dd>{c.weight}%</dd>
              </div>
            ))}
          </dl>
          <p className="small">
            Your college, résumé length and number of projects carry no points.
            A private project is fine. Talk through the work without disclosing
            confidential details.
          </p>
        </div>
      </section>
    </div>
  );
}
