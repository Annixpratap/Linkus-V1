"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

export default function CandidatePaginationLink({
  target,
  page,
  children,
}: {
  target: "page" | "tracksPage" | "contactsPage";
  page: number;
  children: ReactNode;
}) {
  const search = useSearchParams();
  const path = usePathname();
  const query = new URLSearchParams(search.toString());
  if (page > 1) query.set(target, String(page));
  else query.delete(target);
  if (target === "tracksPage") query.delete("domain");
  return (
    <Link className="button secondary" href={`${path}${query.size ? `?${query}` : ""}`}>
      {children}
    </Link>
  );
}
