import {
  Box,
  Chip,
  Divider,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  MenuItem,
  MenuList,
  Popover,
  TextField,
  Typography,
} from "@mui/material";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { doI18n } from "pankosmia-lib/i18n";
import { i18nContext } from "pankosmia-rcl";
import { useContext, useState } from "react";
import useOwnerOptions from "./useOwnerOptions.js";

export default function FilterChip({
  label,
  options,
  selected,
  onChange,
  searchable = false,
  searchAtBottom = false,
  remoteOwners = false,
}) {
  const { i18nRef } = useContext(i18nContext);
  const [anchorEl, setAnchorEl] = useState(null);
  const [query, setQuery] = useState("");
  const {
    allOptions,
    ownerMatches,
    ownerError,
    ownersLoading,
    usersTruncated,
  } = useOwnerOptions(options, query, remoteOwners, anchorEl);
  const active = selected.length > 0;

  const labelOf = (v) => allOptions.find((o) => o.value === v)?.label ?? v;
  const chipText = active
    ? labelOf(selected[0]) +
      (selected.length > 1 ? `, +${selected.length - 1}` : "")
    : label;

  const queryText = query.trim().toLowerCase();
  const searchOptions = remoteOwners
    ? allOptions.filter(
        (option) =>
          !options.some((configured) => configured.value === option.value) &&
          ownerMatches?.query === query.trim() &&
          ownerMatches.values.includes(option.value),
      )
    : [];
  const visibleOptions = remoteOwners
    ? options
    : allOptions.filter((option) =>
        option.label.toLowerCase().includes(queryText),
      );
  const showSearchOptions =
    remoteOwners &&
    (searchOptions.length > 0 || (queryText.length > 0 && !ownersLoading));

  const toggle = (value) =>
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
      allOptions,
    );

  const close = () => {
    setAnchorEl(null);
    setQuery("");
  };

  const searchField = (
    <Box sx={{ px: 2, pt: searchAtBottom ? 1 : 1.5, pb: 1, flexShrink: 0 }}>
      <TextField
        fullWidth
        variant="standard"
        placeholder={doI18n(
          "library:pankosmia-rcl:search_unique",
          i18nRef.current,
        )}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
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
      {ownerError && (
        <Typography color="error" variant="caption" role="alert">
          {doI18n(
            "pages:core-remote-resources:owner_search_error",
            i18nRef.current,
          )}{" "}
          {ownerError}
        </Typography>
      )}
      {usersTruncated && (
        <Typography variant="caption" display="block">
          {doI18n(
            "pages:core-remote-resources:owner_search_refine",
            i18nRef.current,
          )}
        </Typography>
      )}
    </Box>
  );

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
              maxHeight: remoteOwners ? "min(600px, 80vh)" : 360,
              display: "flex",
              flexDirection: "column",
            },
          },
        }}
      >
        {searchable && !searchAtBottom && (
          <>
            {searchField}
            <Divider />
          </>
        )}

        <MenuList
          sx={{
            overflowY: "auto",
            minHeight: 0,
            ...(remoteOwners && { flex: "1 1 auto" }),
          }}
        >
          {visibleOptions.length === 0 && !remoteOwners && (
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
        {searchable && searchAtBottom && (
          <>
            <Divider />
            {searchField}
          </>
        )}
        {showSearchOptions && (
          <>
            <Divider />
            <MenuList
              sx={{
                overflowY: "auto",
                minHeight: 0,
                maxHeight: 240,
                flex: "0 1 auto",
              }}
            >
              {queryText && searchOptions.length === 0 && !ownersLoading && (
                <MenuItem disabled>
                  <ListItemText>
                    {doI18n(
                      "library:pankosmia-rcl:no_results",
                      i18nRef.current,
                    )}
                  </ListItemText>
                </MenuItem>
              )}
              {searchOptions.map((o) => {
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
          </>
        )}
      </Popover>
    </>
  );
}
