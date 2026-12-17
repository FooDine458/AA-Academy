"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Scroll reveal for every page, after the motion on the firm's live site: blocks below the fold
// fade in and slide (up, or from the side in two-column rows), staggered 90 ms across a row.
// Only this script hides anything, so pages read fine without JavaScript.
const STAGGER_MS = 90;
const MIN_BLOCK = 80; // px; skips buttons, chips and breadcrumbs

type Dir = "up" | "left" | "right";

/** Blocks to reveal: items of card grids and wrapping rows, else whole sections. */
function findTargets(main: HTMLElement) {
  const targets = new Map<HTMLElement, { dir: Dir; delay: number }>();
  for (const row of main.querySelectorAll<HTMLElement>(".grid, .flex-wrap")) {
    const items = [...row.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el.offsetHeight >= MIN_BLOCK,
    );
    if (items.length < 2) continue;
    const columns = [
      ...new Set(items.map((el) => Math.round(el.getBoundingClientRect().left))),
    ].sort((a, b) => a - b);
    for (const el of items) {
      const col = columns.indexOf(Math.round(el.getBoundingClientRect().left));
      const dir: Dir = columns.length === 2 ? (col === 0 ? "left" : "right") : "up";
      targets.set(el, { dir, delay: columns.length > 2 ? Math.min(col, 3) * STAGGER_MS : 0 });
    }
  }
  for (const section of main.querySelectorAll<HTMLElement>("section")) {
    if (![...targets.keys()].some((el) => section.contains(el)))
      targets.set(section, { dir: "up", delay: 0 });
  }
  // Document order: an outer block comes first, so scan() can skip blocks inside a hidden one.
  return [...targets];
}

function reveal(el: HTMLElement) {
  el.classList.remove("reveal-pending");
  // Hand the element its own transitions back once the reveal is over.
  const delay = parseFloat(el.style.getPropertyValue("--reveal-delay")) || 0;
  setTimeout(() => {
    el.removeAttribute("data-reveal");
    el.style.removeProperty("--reveal-delay");
  }, 750 + delay);
}

export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    const main = document.getElementById("main-content");
    if (!main || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // In view, or already scrolled past (scroll restored on back): show it.
          if (e.isIntersecting || e.boundingClientRect.bottom < 0) {
            reveal(e.target as HTMLElement);
            observer.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );

    // Each block is decided once: hidden until scrolled to, or left alone if already on screen.
    const handled = new WeakSet<HTMLElement>();
    const scan = () => {
      for (const [el, { dir, delay }] of findTargets(main)) {
        // Inside a block that is still hidden: that block brings it in.
        if (handled.has(el) || el.parentElement?.closest(".reveal-pending")) continue;
        handled.add(el);
        if (el.getBoundingClientRect().top < innerHeight) continue; // already on screen
        el.dataset.reveal = dir;
        el.style.setProperty("--reveal-delay", `${delay}ms`);
        el.classList.add("reveal-pending");
        observer.observe(el);
      }
    };
    // After web fonts load, so "already on screen" is judged on the final layout.
    let frame = 0;
    void document.fonts.ready.then(() => (frame = requestAnimationFrame(scan)));
    // Content that streams in later (Suspense, catalog filters) gets the same treatment.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const mutations = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(scan, 150);
    });
    mutations.observe(main, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      mutations.disconnect();
      observer.disconnect();
      // Never leave content hidden when the page changes.
      main.querySelectorAll<HTMLElement>(".reveal-pending").forEach(reveal);
    };
  }, [pathname]);

  return null;
}
