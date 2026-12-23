import { Box, Chip, TextField } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import { getJson } from "pankosmia-lib/http";
import { doI18n } from "pankosmia-lib/i18n";
import { i18nContext } from "pankosmia-rcl";
import { useContext, useEffect, useMemo, useState } from "react";
import FilterChip from "./filters/FilterChip.jsx";

const asArray = (v) => (Array.isArray(v) ? v : v ? [v] : []);

const getLanguages = (r) => asArray(r.language_codes ?? r.language_code);
// value is "flavor_type/flavor", e.g. "scripture/textTranslation",
// which matches the i18n key  flavors:names:<flavor_type>/<flavor>
const getTypes = (r) =>
  r.flavor_type && r.flavor ? [`${r.flavor_type}/${r.flavor}`] : [];
// path looks like "git.door43.org/BurritoTruck/fr_psle" or "_local_/_local_/MyProject"
// returns "git.door43.org/burritotruck", to compare with the organization urls
const getOrganizations = (r) => {
  const parts = r.local_path?.split("/") ?? [];
  return parts.length > 1 ? [`${parts[0]}/${parts[1]}`.toLowerCase()] : [];
};

export default function SelectResourcesHeader({
  list,
  onFilter,
  search,
  onSearch,
  collections,
  onCollectionsChange,
  tcReady,
  onTcReadyChange,
  myUpdatesOnly,
  onMyUpdatesChange,
}) {
  const { i18nRef } = useContext(i18nContext);
  const [languages, setLanguages] = useState([]);
  const [types, setTypes] = useState([]);
  const [organizations, setOrganizations] = useState([]);

  // Organizations shown in the organization chip: [{ name, url }]
  useEffect(() => {
    getJson(
      "/api/content-utils/product?resource_path=core-client-remote-repos/organizations/organization.json",
    )
      .then((res) => {
        if (res.ok) {
          setOrganizations(res.json?.organizations ?? []);
        } else {
          console.error("Could not load organizations:", res.error);
        }
      })
      .catch((err) => console.error("Error :", err));
  }, []);

  // Build the menu options from the list
  const options = useMemo(() => {
    const languageNames = (() => {
      try {
        return new Intl.DisplayNames([navigator.language || "en"], {
          type: "language",
        });
      } catch {
        return null;
      }
    })();

    const build = (getter, labelFn) => {
      const values = [...new Set(list.flatMap(getter).filter(Boolean))];
      return values
        .map((value) => ({ value, label: labelFn(value) }))
        .sort((a, b) => a.label.localeCompare(b.label));
    };

    return {
      languages: build(getLanguages, (code) => {
        let name;
        try {
          name = languageNames?.of(code);
        } catch {
          name = undefined;
        }
        return name && name !== code ? `${name} (${code})` : code;
      }),
      types: build(getTypes, (v) =>
        doI18n(`flavors:names:${v}`, i18nRef.current),
      ),
      // name is shown, url is what we filter on
      creators: organizations
        .map((o) => {
          const owner = o.url.split("/")[1];
          return {
            value: o.url.toLowerCase(),
            label: o.name,
            owner:
              o.name.toLowerCase() === owner?.toLowerCase() ? o.name : owner,
            type: "organization",
          };
        })
        .sort((a, b) => a.label.localeCompare(b.label)),
    };
  }, [list, i18nRef, organizations]);

  const filtered = useMemo(() => {
    const matches = (selected, values) =>
      selected.length === 0 || values.some((v) => selected.includes(v));

    return list.filter(
      (r) =>
        matches(languages, getLanguages(r)) &&
        matches(types, getTypes(r)) &&
        matches(collections, getOrganizations(r)),
    );
  }, [list, languages, types, collections]);

  // Report the filtered list to the parent
  useEffect(() => {
    onFilter(filtered);
  }, [filtered, onFilter]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <TextField
        fullWidth
        variant="filled"
        label={doI18n("library:pankosmia-rcl:search", i18nRef.current)}
        value={search}
        onChange={(e) => onSearch(e.target.value)}
      />

      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
        <FilterChip
          label={doI18n("library:pankosmia-rcl:collections", i18nRef.current)}
          options={options.creators}
          selected={collections}
          onChange={(values, allOptions) =>
            onCollectionsChange(
              values.map((value) =>
                allOptions.find((option) => option.value === value),
              ),
            )
          }
          searchable
          searchAtBottom
          remoteOwners
        />
        <FilterChip
          label={doI18n("library:pankosmia-rcl:row_language", i18nRef.current)}
          options={options.languages}
          selected={languages}
          onChange={setLanguages}
          searchable
        />
        <FilterChip
          label={doI18n("library:pankosmia-rcl:row_type", i18nRef.current)}
          options={options.types}
          selected={types}
          onChange={setTypes}
        />
        <Chip
          label={doI18n(
            "pages:core-remote-resources:my_updates",
            i18nRef.current,
          )}
          color="secondary"
          variant={myUpdatesOnly ? "filled" : "outlined"}
          icon={myUpdatesOnly ? <CheckIcon /> : undefined}
          onClick={() => onMyUpdatesChange(!myUpdatesOnly)}
          onDelete={myUpdatesOnly ? () => onMyUpdatesChange(false) : undefined}
          deleteIcon={<CloseIcon />}
        />
        <Chip
          label={doI18n(
            "pages:core-remote-resources:tc_ready",
            i18nRef.current,
          )}
          color="secondary"
          variant={tcReady ? "filled" : "outlined"}
          icon={tcReady ? <CheckIcon /> : undefined}
          onClick={() => onTcReadyChange(!tcReady)}
          onDelete={tcReady ? () => onTcReadyChange(false) : undefined}
          deleteIcon={<CloseIcon />}
        />
      </Box>
    </Box>
  );
}
``;
