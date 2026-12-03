"use client";

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";

export function useSectionSelection(entries: readonly { id: string }[], prefix: string) {
  const first = entries[0]?.id;
  const [selection, setSelection] = useState<{ id: string; animate: boolean } | null>(null);
  const requested = useRef(first);
  const anchor = useRef<{ element: HTMLAnchorElement; top: number } | null>(null);
  const active = entries.some(entry => entry.id === selection?.id) ? selection?.id : first;

  useEffect(() => {
    function syncHash() {
      const entry = entries.find(({ id }) => location.hash === `#${encodeURIComponent(`${prefix}-${id}`)}`);
      const id = entry?.id ?? first;
      requested.current = id;
      anchor.current = null;
      setSelection(id ? { id, animate: false } : null);
    }

    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, [entries, first, prefix]);

  useLayoutEffect(() => {
    const previous = anchor.current;
    anchor.current = null;
    if (previous?.element.isConnected) {
      window.scrollBy({ top: previous.element.getBoundingClientRect().top - previous.top, behavior: "instant" });
    }
  }, [active]);

  function choose(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = event.currentTarget.hash;
    if (location.hash !== url) history.pushState(null, "", url);
    if (id === requested.current) return;
    requested.current = id;
    if (matchMedia("(max-width: 700px)").matches) {
      anchor.current = { element: event.currentTarget, top: event.currentTarget.getBoundingClientRect().top };
    }
    setSelection({ id, animate: true });
  }

  return { active, choose, enhanced: selection !== null, animate: selection?.animate === true };
}
