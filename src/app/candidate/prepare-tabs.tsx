"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/candidate/practice", label: "Mock interview" },
  { href: "/candidate/quizzes", label: "Quizzes" },
];

// Practice and quizzes are two ways to prepare; one switch keeps them together.
export default function PrepareTabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Ways to prepare">
      {TABS.map((tab) => (
        <Link key={tab.href} href={tab.href} aria-current={path === tab.href ? "page" : undefined}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
