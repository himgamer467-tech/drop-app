"use client";

import { useCallback, useEffect, useState } from "react";

/** Loads chain data for an address and ignores results from a previous account. */
export function useSui<T>(address: string | undefined, load: (address: string) => Promise<T>) {
  const [state, setState] = useState<{ owner?: string; data?: T; error?: string }>({});
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!address) return;
    let stale = false;
    load(address).then(
      (data) => { if (!stale) setState({ owner: address, data }); },
      (e) => { if (!stale) setState({ owner: address, error: String(e?.message ?? e) }); },
    );
    return () => { stale = true; };
    // `load` is recreated each render; address and version decide when to refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, version]);
  const current = state.owner === address ? state : {};
  return { data: current.data, error: current.error, reload: useCallback(() => setVersion((v) => v + 1), []) };
}
