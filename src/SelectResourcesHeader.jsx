import {
  Box,
  Chip,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  MenuItem,
  MenuList,
  Popover,
  TextField,
} from "@mui/material";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { doI18n } from "pankosmia-lib/i18n";
import { i18nContext } from "pankosmia-rcl";
import { useContext, useEffect, useMemo, useState } from "react";
import { getJson } from "pankosmia-lib/http";
/* ------------------------------------------------------------------ */
/* Each getter returns an ARRAY of values for one record               */
/* ------------------------------------------------------------------ */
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
const isMyProject = (r) => r.local_path?.startsWith("_local_") ?? false;

// Text used by the search bar
const getSearchText = (r) =>
  [r.name, r.abbreviation, r.description, r.local_path]
    .filter((v) => typeof v === "string")
    .join(" ")
    .toLowerCase();

/* ------------------------------------------------------------------ */
/* Filter chip: left side opens the menu, right side (X) resets        */
/* ------------------------------------------------------------------ */
function FilterChip({
  label,
  options,
  selected,
  onChange,
  searchable = false,
}) {
  const { i18nRef } = useContext(i18nContext);
  const [anchorEl, setAnchorEl] = useState(null);
  const [query, setQuery] = useState("");
  const active = selected.length > 0;

  const labelOf = (v) => options.find((o) => o.value === v)?.label ?? v;
  const chipText = active
    ? labelOf(selected[0]) +
      (selected.length > 1 ? `, +${selected.length - 1}` : "")
    : label;

  const visibleOptions = options.filter((o) =>
    o.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const toggle = (value) =>
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );

  const close = () => {
    setAnchorEl(null);
    setQuery("");
  };

  return (
    <>
      <Chip
        color="secondary"
        variant={active ? "filled" : "outlined"}
        icon={active ? <CheckIcon /> : undefined}
        label={
          <Box
            component="span"
            sx={{ display: "inline-flex", alignItems: "center" }}
          >
            {chipText}
            <ArrowDropDownIcon fontSize="small" sx={{ ml: 0.5, mr: -0.5 }} />
          </Box>
        }
        onClick={(e) => setAnchorEl(e.currentTarget)}
        onDelete={active ? () => onChange([]) : undefined}
        deleteIcon={<CloseIcon />}
      />

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: {
            sx: {
              minWidth: 220,
              maxHeight: 360,
              display: "flex",
              flexDirection: "column",
            },
          },
        }}
      >
        {searchable && (
          <Box
            sx={{
              px: 2,
              pt: 1.5,
              pb: 1,
              borderBottom: 1,
              borderColor: "divider",
              flexShrink: 0,
            }}
          >
            <TextField
              fullWidth
              variant="standard"
              placeholder={doI18n(
                "library:pankosmia-rcl:search_unique",
                i18nRef.current,
              )}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              // keep MenuList keyboard navigation from stealing keystrokes
              onKeyDown={(e) => e.stopPropagation()}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <SearchIcon />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>
        )}

        <MenuList sx={{ overflowY: "auto" }}>
          {visibleOptions.length === 0 && (
            <MenuItem disabled>
              <ListItemText>
                {doI18n("library:pankosmia-rcl:no_results", i18nRef.current)}
              </ListItemText>
            </MenuItem>
          )}

          {visibleOptions.map((o) => {
            const isSelected = selected.includes(o.value);
            return (
              <MenuItem
                key={o.value}
                selected={isSelected}
                onClick={() => toggle(o.value)}
              >
                <ListItemIcon sx={{ minWidth: 32 }}>
                  {isSelected && <CheckIcon fontSize="small" />}
                </ListItemIcon>
                <ListItemText>{o.label}</ListItemText>
              </MenuItem>
            );
          })}
        </MenuList>
      </Popover>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Header: search bar and filter chips.                                */
/* Takes the full list and reports the filtered list.                  */
/* ------------------------------------------------------------------ */
export default function SelectResourcesHeader({ list, onFilter }) {
  const { i18nRef } = useContext(i18nContext);
  const [search, setSearch] = useState("");
  const [languages, setLanguages] = useState([]);
  const [types, setTypes] = useState([]);
  const [collections, setCollections] = useState([]);
  const [myProjectsOnly, setMyProjectsOnly] = useState(false);
  const [organizations, setOrganizations] = useState([]);

  // Organizations shown in the organization chip: [{ name, url }]
  useEffect(() => {
    getJson(
      "/api/content-utils/product?resource_path=core-client-remote-repos/organizations/organization.json",
    )
      .then((res) => {
        if (res.ok) {
          setOrganizations(res.json?.organizations ?? []);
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
        .map((o) => ({ value: o.url.toLowerCase(), label: o.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    };
  }, [list, i18nRef, organizations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = (selected, values) =>
      selected.length === 0 || values.some((v) => selected.includes(v));

    return list.filter(
      (r) =>
        (!q || getSearchText(r).includes(q)) &&
        matches(languages, getLanguages(r)) &&
        matches(types, getTypes(r)) &&
        matches(collections, getOrganizations(r)) &&
        (!myProjectsOnly || isMyProject(r)),
    );
  }, [list, search, languages, types, collections, myProjectsOnly]);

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
        onChange={(e) => setSearch(e.target.value)}
      />

      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
        <FilterChip
          label={doI18n("library:pankosmia-rcl:collections", i18nRef.current)}
          options={options.creators}
          selected={collections}
          onChange={setCollections}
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
          label={doI18n("library:pankosmia-rcl:my_updates", i18nRef.current)}
          color="secondary"
          variant={myProjectsOnly ? "filled" : "outlined"}
          icon={myProjectsOnly ? <CheckIcon /> : undefined}
          onClick={() => setMyProjectsOnly((v) => !v)}
          onDelete={myProjectsOnly ? () => setMyProjectsOnly(false) : undefined}
          deleteIcon={<CloseIcon />}
        />
      </Box>
    </Box>
  );
}
``;
