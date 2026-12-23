import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, CircularProgress, Stack } from "@mui/material";
import { doI18n } from "pankosmia-lib/i18n";
import { i18nContext, PanListTable } from "pankosmia-rcl";
import { createDoor43SearchList } from "../door43/mapping.js";
import { searchDoor43Collections } from "../door43/repositories.js";
import { findDoor43Updates } from "../door43/updates.js";
import SelectResourcesHeader from "../SelectResourcesHeader.jsx";

export default function useDoor43ResourceList({
  enabled,
  localSummaries,
  onItemClick,
  renderStartIcon,
  updateFunction,
  onUpdated,
}) {
  const { i18nRef } = useContext(i18nContext);
  const [filtered, setFiltered] = useState(null);
  const [search, setSearch] = useState("");
  const [collections, setCollections] = useState([]);
  const [tcReady, setTcReady] = useState(false);
  const [myUpdatesOnly, setMyUpdatesOnly] = useState(false);
  const [updateResults, setUpdateResults] = useState(null);
  const [updateError, setUpdateError] = useState("");
  const [updatesLoading, setUpdatesLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [results, setResults] = useState(null);
  const [searchError, setSearchError] = useState("");
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const loadMoreRef = useRef(null);
  const selectedCollections = useMemo(
    () => collections.map((collection) => collection.value),
    [collections],
  );
  const query = search.trim();
  const effectiveQuery = query.length >= 2 ? query : "";
  const searchKey = JSON.stringify([effectiveQuery, collections, tcReady]);
  const t = (key) =>
    doI18n(`pages:core-remote-resources:${key}`, i18nRef.current);

  useEffect(() => {
    if (myUpdatesOnly) return;
    if (!enabled) {
      setResults(null);
      setSearchError("");
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setSearchError("");
    const timeout = window.setTimeout(
      async () => {
        try {
          const result = await searchDoor43Collections(
            effectiveQuery,
            page,
            () => cancelled,
            collections,
            tcReady,
          );
          if (cancelled) return;
          if (!result.ok) {
            setSearchError(result.error);
            return;
          }
          setResults((previous) => ({
            key: searchKey,
            page,
            repos:
              page > 1 && previous?.key === searchKey
                ? [...previous.repos, ...result.repos]
                : result.repos,
            hasMore: result.hasMore,
          }));
        } catch (err) {
          if (!cancelled) setSearchError(err.message);
        } finally {
          if (!cancelled) setLoading(false);
        }
      },
      page === 1 && effectiveQuery ? 500 : 0,
    );

    return () => {
      window.clearTimeout(timeout);
      cancelled = true;
    };
  }, [
    enabled,
    effectiveQuery,
    collections,
    tcReady,
    searchKey,
    page,
    retry,
    myUpdatesOnly,
  ]);

  useEffect(() => {
    if (!enabled || !myUpdatesOnly) return;
    let cancelled = false;
    setUpdateResults(null);
    setUpdateError("");
    setUpdatesLoading(true);
    const checkUpdates = async () => {
      try {
        const result = await findDoor43Updates(localSummaries, () => cancelled);
        if (cancelled) return;
        if (!result.ok) {
          setUpdateError(result.error);
          return;
        }
        setUpdateResults(result.repos);
      } catch (err) {
        if (!cancelled) setUpdateError(err.message);
      } finally {
        if (!cancelled) setUpdatesLoading(false);
      }
    };
    checkUpdates();
    return () => {
      cancelled = true;
    };
  }, [enabled, myUpdatesOnly, localSummaries, retry]);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (
      !enabled ||
      myUpdatesOnly ||
      !target ||
      loading ||
      searchError ||
      results?.key !== searchKey ||
      results.page !== page ||
      !results.hasMore
    ) {
      return;
    }

    let requested = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!requested && entries.some((entry) => entry.isIntersecting)) {
          requested = true;
          setPage((value) => value + 1);
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [enabled, loading, page, results, searchError, searchKey, myUpdatesOnly]);

  const searchList = useMemo(() => {
    if (myUpdatesOnly) {
      const repos = (updateResults ?? []).filter((repo) => {
        const matchesQuery =
          !effectiveQuery ||
          [repo.name, repo.abbreviation, repo.description].some(
            (value) =>
              typeof value === "string" &&
              value.toLowerCase().includes(effectiveQuery.toLowerCase()),
          );
        return matchesQuery && (!tcReady || repo.topics?.includes("tc-ready"));
      });
      return createDoor43SearchList(repos, localSummaries, []);
    }
    if (!enabled || results?.key !== searchKey) return [];
    return createDoor43SearchList(results.repos, localSummaries, []);
  }, [
    enabled,
    searchKey,
    results,
    localSummaries,
    myUpdatesOnly,
    updateResults,
    effectiveQuery,
    tcReady,
  ]);
  const visibleList = useMemo(() => {
    if (!filtered) return null;
    const paths = new Set(filtered.map((entry) => entry.local_path));
    return searchList.filter((entry) => paths.has(entry.local_path));
  }, [filtered, searchList]);

  return {
    header: (
      <SelectResourcesHeader
        list={searchList}
        onFilter={setFiltered}
        search={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        collections={selectedCollections}
        tcReady={tcReady}
        myUpdatesOnly={myUpdatesOnly}
        onMyUpdatesChange={(value) => {
          setMyUpdatesOnly(value);
          setPage(1);
        }}
        onTcReadyChange={(value) => {
          setTcReady(value);
          setPage(1);
        }}
        onCollectionsChange={(value) => {
          setCollections(value);
          setPage(1);
        }}
      />
    ),
    content: (
      <Stack
        spacing={2}
        sx={{
          "& > .MuiButton-root": {
            alignSelf: "flex-start",
            fontSize: "0.8125rem",
            padding: "4px 10px",
          },
        }}
      >
        {(myUpdatesOnly ? updateError : searchError) && (
          <Alert severity="error">
            {t(myUpdatesOnly ? "updates_check_error" : "door43_search_error")}{" "}
            {myUpdatesOnly ? updateError : searchError}{" "}
            <Button onClick={() => setRetry((value) => value + 1)}>
              {t("retry_search")}
            </Button>
          </Alert>
        )}
        {(myUpdatesOnly ? updatesLoading : loading) && (
          <CircularProgress size={24} />
        )}
        {(!myUpdatesOnly ||
          (!updatesLoading && !updateError && updateResults)) && (
          <PanListTable
            list={visibleList}
            onItemClick={onItemClick}
            renderStartIcon={renderStartIcon}
            updateFunction={updateFunction}
            onUpdated={onUpdated}
            showCopyright={false}
          />
        )}
        {!myUpdatesOnly && results?.key === searchKey && results.hasMore && (
          <div ref={loadMoreRef} aria-hidden="true" />
        )}
      </Stack>
    ),
  };
}
