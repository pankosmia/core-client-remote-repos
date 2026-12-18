import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Alert, CircularProgress } from "@mui/material";
import { Check, FileDownloadOutlined } from "@mui/icons-material";
import { enqueueSnackbar } from "notistack";
import { getJson, postEmpty } from "pankosmia-lib/http";
import { doI18n } from "pankosmia-lib/i18n";
import {
  debugContext,
  i18nContext,
  PanAdvancedDialog,
  PanDialogActionsArray,
} from "pankosmia-rcl";
import { downloadBurrito as performDownload } from "./door43/download.js";
import useDoor43ResourceList from "./resources/useDoor43ResourceList.jsx";

function errorDetails(response) {
  const reason =
    typeof response.error === "string"
      ? response.error
      : response.error?.reason || response.error?.message;
  return [reason, response.status ? `(${response.status})` : ""]
    .filter(Boolean)
    .join(" ");
}

export default function DownloadRepos() {
  const { debugRef } = useContext(debugContext);
  const { i18nRef } = useContext(i18nContext);
  const [localSummaries, setLocalSummaries] = useState(null);
  const [error, setError] = useState("");
  const [downloadStatus, setDownloadStatus] = useState({});
  const [activeDownloads, setActiveDownloads] = useState(0);
  const downloadingRef = useRef(new Set());
  const requestIdRef = useRef(0);
  const t = (key) =>
    doI18n(`pages:core-remote-resources:${key}`, i18nRef.current);
  const loadLocalSummaries = useCallback(async () => {
    const response = await getJson(
      "/api/burrito/metadata/summaries",
      debugRef.current,
    );
    if (!response.ok) return response;
    if (
      !response.json ||
      Array.isArray(response.json) ||
      typeof response.json !== "object"
    ) {
      return {
        ok: false,
        status: 0,
        error: "Invalid local metadata response",
      };
    }
    setLocalSummaries(response.json);
    return response;
  }, [debugRef]);

  const loadCatalog = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setError("");
    const localResponse = await getJson(
      "/api/burrito/metadata/summaries",
      debugRef.current,
    );
    if (requestId !== requestIdRef.current) return;
    if (!localResponse.ok) {
      setError(`${t("catalog_error")} ${errorDetails(localResponse)}`);
      return;
    }
    if (
      !localResponse.json ||
      Array.isArray(localResponse.json) ||
      typeof localResponse.json !== "object"
    ) {
      setError(t("catalog_error"));
      return;
    }
    setLocalSummaries(localResponse.json);
  }, [debugRef, i18nRef]);

  useEffect(() => {
    loadCatalog();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadCatalog]);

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
      const response = await loadLocalSummaries();
      if (!response.ok) {
        enqueueSnackbar(
          `${t("local_metadata_error")} ${errorDetails(response)}`,
          {
            variant: "error",
          },
        );
      }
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
    setActiveDownloads(downloadingRef.current.size);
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
      setActiveDownloads(downloadingRef.current.size);
    }
  };

  const closeDialog = () => {
    if (downloadingRef.current.size > 0) return;
    setTimeout(() => {
      window.location = document.referrer || "/";
    }, 300);
  };

  const { header, content } = useDoor43ResourceList({
    enabled: !error && Boolean(localSummaries),
    localSummaries,
    onItemClick: handleDownload,
    renderStartIcon: (entry) => {
      const status = getStatus(entry);
      if (status === "downloading") return <CircularProgress size={20} />;
      if (status === "downloaded") return <Check color="disabled" />;
      return <FileDownloadOutlined />;
    },
    updateFunction: downloadBurrito,
    onUpdated: refreshLocalSummaries,
  });

  return (
    <PanAdvancedDialog
      titleLabel={t("row_download")}
      isOpen
      closeFn={closeDialog}
      fullHeight
      header={!error && localSummaries ? header : null}
      actionsButtonArray={PanDialogActionsArray({
        onlyCloseButton: true,
        closeLabel: t("close"),
        closeFn: closeDialog,
        isCloseDisabled: activeDownloads > 0,
      })}
    >
      {error ? (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      ) : !localSummaries ? (
        <CircularProgress sx={{ mt: 2 }} />
      ) : (
        content
      )}
    </PanAdvancedDialog>
  );
}
