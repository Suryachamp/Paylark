import { useEffect, useState } from "react";

/**
 * Local input state that commits to an external store (the URL) after a pause
 * in typing, and picks up changes made elsewhere (e.g. "Clear filters").
 *
 * The tricky bit: when our own debounced commit comes back round as a new
 * external value, we must not overwrite what the user has typed since. We only
 * adopt an external value if it isn't the one we last committed ourselves.
 */
export function useSyncedInput(external: string, onCommit: (value: string) => void, delayMs = 250) {
  const [value, setValue] = useState(external);
  const [lastCommitted, setLastCommitted] = useState<string | null>(null);
  const [prevExternal, setPrevExternal] = useState(external);

  if (external !== prevExternal) {
    setPrevExternal(external);
    if (external !== lastCommitted) setValue(external);
  }

  useEffect(() => {
    if (value === external) return;
    const id = setTimeout(() => {
      setLastCommitted(value);
      onCommit(value);
    }, delayMs);
    return () => clearTimeout(id);
  }, [value, external, onCommit, delayMs]);

  return [value, setValue] as const;
}
