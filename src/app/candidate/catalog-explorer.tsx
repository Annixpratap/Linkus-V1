"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import QuizReview from "./quiz-review";
import { TrackMark } from "@/app/marks";

type DomainItem = {
  id: string;
  name: string;
  description: string;
  topics: { id: string; title: string; description: string }[];
  assessments: {
    id: string;
    title: string;
    level: string;
    versions: {
      id: string;
      number: number;
      timeLimitMinutes: number;
      _count: { questions: number };
    }[];
  }[];
};

type AttemptStatus = {
  versionId: string;
  attemptId: string;
  resultId: string | null;
  percentage: number | null;
};

export default function CatalogExplorer({
  domains,
  attemptStatuses,
  totalTracks,
}: {
  domains: DomainItem[];
  attemptStatuses: AttemptStatus[];
  totalTracks: number;
}) {
  const search = useSearchParams();
  const searchInput = useRef<HTMLInputElement>(null);
  const initialDomain = search.get("domain");
  const validInitial =
    initialDomain && domains.some((d) => d.id === initialDomain)
      ? initialDomain
      : "all";
  const selectedDomain = validInitial;
  const query = search.get("q") ?? "";

  // Let the browser keep keystrokes while the router catches up. Only sync
  // resets and navigation if this render still represents the latest URL.
  useEffect(() => {
    const input = searchInput.current;
    if (input && input.value !== query &&
        (new URLSearchParams(window.location.search).get("q") ?? "") === query) {
      input.value = query;
    }
  }, [query]);

  const changeFilter = (changes: { domain?: string; q?: string }) => {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(changes)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    window.history.replaceState(null, "", url);
  };

  const statusByVersion = new Map(
    attemptStatuses.map((s) => [s.versionId, s]),
  );

  const normalizedQuery = query.trim().toLowerCase();
  const visibleDomains = domains.filter((d) => {
    if (selectedDomain !== "all" && d.id !== selectedDomain) return false;
    if (!normalizedQuery) return true;
    const inDomain =
      d.name.toLowerCase().includes(normalizedQuery) ||
      d.description.toLowerCase().includes(normalizedQuery);
    const inTopics = d.topics.some(
      (t) =>
        t.title.toLowerCase().includes(normalizedQuery) ||
        t.description.toLowerCase().includes(normalizedQuery),
    );
    const inAssessments = d.assessments.some((a) =>
      a.title.toLowerCase().includes(normalizedQuery),
    );
    return inDomain || inTopics || inAssessments;
  });

  return (
    <div>
      <div className="card" style={{ padding: 18, marginBottom: 20 }}>
        <div className="row" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>
            Explore engineering tracks
          </h2>
          <span className="small muted tabular" aria-live="polite" aria-atomic="true">
            Showing {visibleDomains.length} of {domains.length} tracks on this page ({totalTracks} total)
          </span>
        </div>
        <label htmlFor="catalog-search" className="small" style={{ marginTop: 0 }}>
          Filter this page by track, topic, or assessment
        </label>
        <input
          id="catalog-search"
          ref={searchInput}
          type="search"
          placeholder="Try React, Java or trees"
          defaultValue={query}
          onChange={(e) => changeFilter({ q: e.target.value })}
          style={{ marginBottom: 12 }}
        />
        <div className="pill-bar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`filter-pill ${selectedDomain === "all" ? "filter-pill-active" : ""}`}
            aria-pressed={selectedDomain === "all"}
            onClick={() => changeFilter({ domain: "" })}
          >
            All tracks on this page ({domains.length})
          </button>
          {domains.map((d) => (
            <button
              type="button"
              key={d.id}
              className={`filter-pill ${selectedDomain === d.id ? "filter-pill-active" : ""}`}
              aria-pressed={selectedDomain === d.id}
              onClick={() => changeFilter({ domain: d.id })}
            >
              {d.name}
            </button>
          ))}
        </div>
      </div>

      {!visibleDomains.length && (
        <section className="card">
          <h3>No matching tracks found</h3>
          <p className="muted small" style={{ marginBottom: 12 }}>
            Try clearing your search filter, selecting all tracks on this page, or moving to another page of tracks.
          </p>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              changeFilter({ domain: "", q: "" });
              searchInput.current?.focus();
            }}
          >
            Reset filters
          </button>
        </section>
      )}

      <div className="track-grid">
      {visibleDomains.map((d) => {
        const versions = d.assessments.flatMap((a) => a.versions);
        const completed = versions.filter((v) => statusByVersion.get(v.id)?.resultId).length;
        const inProgress = versions.some((v) => { const s = statusByVersion.get(v.id); return s && !s.resultId; });
        // In the all-tracks overview each track folds to one line; choosing a
        // track, searching or an unfinished quiz opens it.
        const expanded = selectedDomain !== "all" || normalizedQuery !== "" || inProgress;
        return (
        <section className="card" key={d.id}>
          <div className="row" style={{ marginBottom: 14 }}>
            <TrackMark id={d.id} />
              <span className="badge" style={{ margin: 0 }}>
                {d.topics.length} syllabus{" "}
                {d.topics.length === 1 ? "topic" : "topics"}
              </span>
          </div>
          <h2 style={{ fontSize: "1.35rem", marginBottom: 6 }}>{d.name}</h2>
          <p className="muted">{d.description}</p>
          <details className="track-detail" key={expanded ? "open" : "closed"} open={expanded}>
          <summary>
            Topics and quizzes · {versions.length} {versions.length === 1 ? "quiz" : "quizzes"}
            {completed > 0 ? ` · ${completed} completed` : ""}
            {inProgress ? " · one in progress" : ""}
          </summary>

          <h3 style={{ marginTop: 18, marginBottom: 10 }}>What to study</h3>
          {d.topics.map((t) => (
            <details key={t.id}>
              <summary>{t.title}</summary>
              <p className="muted small" style={{ marginBottom: 0 }}>
                {t.description}
              </p>
            </details>
          ))}

          <div className="divider">
            {d.assessments.map((a) =>
              a.versions.map((v) => {
                const status = statusByVersion.get(v.id);
                const label = `${a.title} · version ${v.number}`;
                return (
                  <article key={v.id} className="assessment-entry">
                    <div className="row" style={{ marginBottom: 6 }}>
                      <h3 style={{ margin: 0, fontSize: "1.1rem" }}>
                        {a.title}
                      </h3>
                      <div className="row-start">
                        <span className="badge">{a.level}</span>
                        <span className="badge mono">v{v.number}</span>
                        {status?.resultId && status.percentage !== null && (
                          <span className="badge badge-success tabular">
                            Completed · {status.percentage.toFixed(0)}%
                          </span>
                        )}
                        {status && !status.resultId && (
                          <span className="badge badge-warning">
                            In progress
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="small muted tabular" style={{ marginBottom: 10 }}>
                      {v._count.questions}{" "}
                      questions · {v.timeLimitMinutes} minutes
                    </p>
                    {status?.resultId ? (
                      <Link className="button secondary" href={`/results/${status.resultId}`}
                        aria-label={`View result · ${label}`}>
                        View result
                      </Link>
                    ) : status ? (
                      <Link className="button" href={`/candidate/attempts/${status.attemptId}`}
                        aria-label={`Resume quiz · ${label}`}>
                        Resume quiz
                      </Link>
                    ) : (
                      <QuizReview title={a.title} version={v.number} versionId={v.id}
                        questions={v._count.questions} minutes={v.timeLimitMinutes} />
                    )}
                  </article>
                );
              }),
            )}
            {!d.assessments.length && (
              <p className="muted small" style={{ marginBottom: 0 }}>
                Study material is available. Assessments for this domain are
                coming later.
              </p>
            )}
          </div>
          </details>
        </section>
        );
      })}
      </div>
    </div>
  );
}
