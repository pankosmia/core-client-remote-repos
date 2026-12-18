import { useEffect, useMemo, useState } from "react";
import { DOOR43_HOST } from "../door43/http.js";
import { searchDoor43Owners } from "../door43/owners.js";

export default function useOwnerOptions(
  options,
  query,
  remoteOwners,
  anchorEl,
) {
  const [remoteOptions, setRemoteOptions] = useState([]);
  const [ownerMatches, setOwnerMatches] = useState(null);
  const [ownerError, setOwnerError] = useState("");
  const [ownersLoading, setOwnersLoading] = useState(false);
  const [usersTruncated, setUsersTruncated] = useState(false);

  const allOptions = useMemo(() => {
    const byValue = new Map(options.map((option) => [option.value, option]));
    remoteOptions.forEach((option) => {
      if (!byValue.has(option.value)) byValue.set(option.value, option);
    });
    return [...byValue.values()];
  }, [options, remoteOptions]);

  useEffect(() => {
    const value = query.trim();
    if (!remoteOwners || !anchorEl || value.length < 2) {
      setOwnerError("");
      setOwnersLoading(false);
      setUsersTruncated(false);
      return;
    }
    let cancelled = false;
    setOwnerError("");
    setUsersTruncated(false);
    setOwnersLoading(true);
    const timeout = window.setTimeout(async () => {
      try {
        const result = await searchDoor43Owners(value, () => cancelled);
        if (cancelled) return;
        if (!result.ok) {
          setOwnerError(result.error);
          return;
        }
        setRemoteOptions((previous) => {
          const byValue = new Map(
            previous.map((option) => [option.value, option]),
          );
          result.owners.forEach((owner) => {
            const value = `${DOOR43_HOST}/${owner.username}`.toLowerCase();
            byValue.set(value, {
              value,
              label: owner.username,
              owner: owner.username,
              type: owner.type,
            });
          });
          setOwnerMatches({
            query: value,
            values: result.owners.map((owner) =>
              `${DOOR43_HOST}/${owner.username}`.toLowerCase(),
            ),
          });
          return [...byValue.values()];
        });
        setUsersTruncated(result.usersTruncated);
      } catch (err) {
        if (!cancelled) setOwnerError(err.message);
      } finally {
        if (!cancelled) setOwnersLoading(false);
      }
    }, 500);
    return () => {
      window.clearTimeout(timeout);
      cancelled = true;
    };
  }, [query, remoteOwners, anchorEl]);

  return {
    allOptions,
    ownerMatches,
    ownerError,
    ownersLoading,
    usersTruncated,
  };
}
