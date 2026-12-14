import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Stack,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { Check, FileDownloadOutlined } from "@mui/icons-material";
import { enqueueSnackbar } from "notistack";
import { getJson, postEmpty } from "pankosmia-lib/http";
import { doI18n } from "pankosmia-lib/i18n";
import {
  debugContext,
  i18nContext,
  PanAdvancedDialog,
  PanDialogActionsArray,
  PanListTable,
  SelectRessourcesHeader,
} from "pankosmia-rcl";
import {
  createDoor43List,
  DOOR43_HOST,
  downloadBurrito as performDownload,
} from "./door43.mjs";

const SOURCE_NAME = "BurritoTruck";
const SOURCE_PATH = `${DOOR43_HOST}/${SOURCE_NAME}`;

function errorDetails(response) {
  const reason =
    typeof response.error === "string"
      ? response.error
      : response.error?.reason || response.error?.message;
  return [reason, response.status ? `(${response.status})` : ""]
    .filter(Boolean)
    .join(" ");
}

function Door43ResourceList({
  list,
  onItemClick,
  renderStartIcon,
  updateFunction,
  onUpdated,
}) {
  const [filtered, setFiltered] = useState(null);
  const visibleList = useMemo(() => {
    if (!filtered) return null;
    const paths = new Set(filtered.map((entry) => entry.local_path));
    return list.filter((entry) => paths.has(entry.local_path));
  }, [filtered, list]);

  return (
    <Stack spacing={2} sx={{ mt: 2 }}>
      <SelectRessourcesHeader list={list} onFilter={setFiltered} />
      <PanListTable
        list={visibleList}
        onItemClick={onItemClick}
        renderStartIcon={renderStartIcon}
        updateFunction={updateFunction}
        onUpdated={onUpdated}
      />
    </Stack>
  );
}

export default function DownloadRepos() {
  const { debugRef } = useContext(debugContext);
  const { i18nRef } = useContext(i18nContext);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [remoteRepos, setRemoteRepos] = useState(null);
  const [localSummaries, setLocalSummaries] = useState(null);
  const [error, setError] = useState("");
  const [downloadStatus, setDownloadStatus] = useState({});
  const downloadingRef = useRef(new Set());
  const requestIdRef = useRef(0);
  const t = (key) =>
    doI18n(`pages:core-remote-resources:${key}`, i18nRef.current);
  const loadLocalSummaries = useCallback(async () => {
    const response = await getJson(
      "/api/burrito/metadata/summaries",
      debugRef.current,
    );
    if (!response.ok) throw new Error(errorDetails(response));
    if (
      !response.json ||
      Array.isArray(response.json) ||
      typeof response.json !== "object"
    ) {
      throw new Error("Invalid local metadata response");
    }
    setLocalSummaries(response.json);
    return response.json;
  }, [debugRef]);

  const loadCatalog = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setRemoteRepos(null);
    setError("");
    const [remoteResponse, localResponse] = await Promise.all([
      getJson(`/api/gitea/remote-repos/${SOURCE_PATH}`, debugRef.current),
      getJson("/api/burrito/metadata/summaries", debugRef.current),
    ]);
    if (requestId !== requestIdRef.current) return;
    if (!remoteResponse.ok || !localResponse.ok) {
      const failed = !remoteResponse.ok ? remoteResponse : localResponse;
      setError(`${t("catalog_error")} ${errorDetails(failed)}`);
      return;
    }
    if (
      !Array.isArray(remoteResponse.json) ||
      !localResponse.json ||
      Array.isArray(localResponse.json) ||
      typeof localResponse.json !== "object"
    ) {
      setError(t("catalog_error"));
      return;
    }
    setLocalSummaries(localResponse.json);
    setRemoteRepos(remoteResponse.json);
  }, [debugRef, i18nRef]);

  useEffect(() => {
    loadCatalog();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadCatalog]);

  const list = useMemo(() => {
    if (!remoteRepos || !localSummaries) return null;
    return createDoor43List(remoteRepos, localSummaries, SOURCE_PATH);
  }, [remoteRepos, localSummaries]);

  const downloadBurrito = (_params, remoteRepoPath, postType) =>
    performDownload({
      remoteRepoPath,
      postType,
      debug: debugRef.current,
      getJson,
      postEmpty,
      noMainMessage: t("error_no_mains"),
    });

  const getStatus = (entry) =>
    downloadStatus[entry.local_path] ??
    (localSummaries?.[entry.local_path] ? "downloaded" : "notDownloaded");

  const refreshLocalSummaries = async () => {
    try {
      await loadLocalSummaries();
    } catch (err) {
      enqueueSnackbar(`${t("local_metadata_error")} ${err.message}`, {
        variant: "error",
      });
    }
  };

  const handleDownload = async (entry) => {
    const path = entry.local_path;
    if (
      getStatus(entry) !== "notDownloaded" ||
      downloadingRef.current.has(path)
    )
      return;
    downloadingRef.current.add(path);
    setDownloadStatus((current) => ({ ...current, [path]: "downloading" }));
    try {
      const response = await downloadBurrito({ row: entry }, path, "clone");
      if (!response.ok) {
        setDownloadStatus((current) => ({
          ...current,
          [path]: "notDownloaded",
        }));
        enqueueSnackbar(
          `${entry.abbreviation || entry.name} ${t("failed")}: ${errorDetails(response)}`,
          {
            variant: "error",
          },
        );
        return;
      }
      setDownloadStatus((current) => ({ ...current, [path]: "downloaded" }));
      enqueueSnackbar(
        `${entry.abbreviation || entry.name} ${t("downloaded")}`,
        { variant: "success" },
      );
      await refreshLocalSummaries();
    } catch (err) {
      setDownloadStatus((current) => ({ ...current, [path]: "notDownloaded" }));
      enqueueSnackbar(
        `${entry.abbreviation || entry.name} ${t("failed")}: ${err.message}`,
        { variant: "error" },
      );
    } finally {
      downloadingRef.current.delete(path);
    }
  };

  const closeDialog = () => {
    const returnType = new URLSearchParams(window.location.search).get(
      "returnTypePage",
    );
    window.location.href =
      returnType === "dashboard" ? "/clients/main" : "/clients/content";
  };

  return (
    <PanAdvancedDialog
      titleLabel={t("title_search_door43")}
      isOpen
      closeFn={closeDialog}
      fullHeight
      header={
        isMobile ? (
          <Button onClick={closeDialog} sx={{ alignSelf: "end" }}>
            {t("cancel")}
          </Button>
        ) : null
      }
      actionsButtonArray={PanDialogActionsArray({
        onlyCloseButton: true,
        closeLabel: t("cancel"),
        closeFn: closeDialog,
      })}
    >
      {error ? (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      ) : !list ? (
        <CircularProgress sx={{ mt: 2 }} />
      ) : (
        <Door43ResourceList
          list={list}
          onItemClick={handleDownload}
          renderStartIcon={(entry) => {
            const status = getStatus(entry);
            if (status === "downloading") return <CircularProgress size={20} />;
            if (status === "downloaded") return <Check color="disabled" />;
            return <FileDownloadOutlined />;
          }}
          updateFunction={downloadBurrito}
          onUpdated={refreshLocalSummaries}
        />
      )}
    </PanAdvancedDialog>
  );
}
