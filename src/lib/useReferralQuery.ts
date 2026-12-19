import { useEffect, useState } from "react";

/** "?ref=<code>" when the visitor followed an ambassador's link, so moving between the ticket pages keeps it. */
export function useReferralQuery(): string {
  const [query, setQuery] = useState("");
  useEffect(() => {
    const ref = new URLSearchParams(location.search).get("ref")?.trim();
    setQuery(ref ? `?ref=${encodeURIComponent(ref.slice(0, 40))}` : "");
  }, []);
  return query;
}
