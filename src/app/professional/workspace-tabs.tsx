"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./page.module.css";
import sessionStyles from "./sessions.module.css";

const tabs = [
  { href: "/professional", label: "Next up" },
  { href: "/professional/evaluations", label: "Evaluations" },
  { href: "/professional/availability", label: "Availability" },
  { href: "/professional/domains", label: "Domains" },
];

export default function WorkspaceTabs({ evaluations }: { evaluations: number }) {
  const path = usePathname();
  // Session pages such as the candidate profile carry their own heading.
  if (path.startsWith("/professional/interviews")) return null;
  return (
    <header className={styles.header}>
      <p className="eyebrow">Interviewer workspace</p>
      <h1>Your interviews</h1>
      <nav className="tabs" aria-label="Interviewer sections">
        {tabs.map((tab) => {
          const count = tab.href === "/professional/evaluations" && evaluations > 0 ? evaluations : 0;
          return (
            <Link
              aria-current={path === tab.href ? "page" : undefined}
              href={tab.href}
              key={tab.href}
            >
              {tab.label}
              {count > 0 && (
                <span className={styles.badge}>
                  {count}
                  <span className={sessionStyles.srOnly}> waiting</span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
