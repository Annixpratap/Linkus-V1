"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Item = { href: string; label: string; also?: string[] };

export default function WorkspaceLinks({
  items,
  name,
}: {
  items: Item[];
  name: string;
}) {
  const path = usePathname();
  const [expanded, setExpanded] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const active = items
    .filter((item) =>
      [item.href, ...(item.also ?? [])].some(
        (href) => path === href || path.startsWith(href + "/"),
      ),
    )
    .sort((a, b) => b.href.length - a.href.length)[0];
  useEffect(() => {
    if (!expanded) return;
    function dismiss(event: Event) {
      const target = event.target;
      if (
        target instanceof Node &&
        !trigger.current?.contains(target) &&
        !list.current?.contains(target)
      )
        setExpanded(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setExpanded(false);
        trigger.current?.focus();
      }
    }
    const wide = window.matchMedia("(min-width: 1101px)");
    function reset() {
      setExpanded(false);
    }
    wide.addEventListener("change", reset);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      wide.removeEventListener("change", reset);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);
  return (
    <>
      <button
        ref={trigger}
        className="nav-button workspace-toggle"
        type="button"
        aria-expanded={expanded}
        aria-controls="workspace-links"
        onClick={() => setExpanded(!expanded)}
      >
        <svg
          viewBox="0 0 20 20"
          width="16"
          height="16"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            d={expanded ? "M4 4L16 16M4 16L16 4" : "M2 4H18M2 10H18M2 16H18"}
          />
        </svg>
        {expanded ? "Close" : "Menu"}
      </button>
      <div
        ref={list}
        id="workspace-links"
        className="nav-links"
        data-expanded={expanded}
      >
        <span className="workspace-name small muted">{name}</span>
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="nav-item"
            aria-current={
              active === item
                ? item.href === path
                  ? "page"
                  : "location"
                : undefined
            }
            onClick={() => setExpanded(false)}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </>
  );
}
