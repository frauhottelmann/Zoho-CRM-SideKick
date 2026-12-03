import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { useSnackbar } from "notistack";
import { useEffect, useMemo, useRef, useState } from "react";

import { downloadJsonFile } from "../../utils/global/common";
import { ZOHO_SETTINGS, type ZohoSettingDefinition } from "../../utils/zoho/settings";
import { clearZohoCache, fetchZohoSetting, useZohoModules, useZohoSetting } from "../../utils/zoho/ZohoApi";
import { JsonDialog, JsonPanel, QueryError } from "./components";
import FunctionsBrowser from "./FunctionsBrowser";
import MetadataToolbar from "./MetadataToolbar";

/** Lists the setup areas of Zoho CRM (users, roles, workflow rules, ...) and shows the one selected. */
function SettingsBrowser() {
    const [selected, setSelected] = useState<ZohoSettingDefinition | null>(null);

    const columns = useMemo<GridColDef<ZohoSettingDefinition>[]>(
        () => [
            { field: "label", headerName: "Setting", flex: 1, minWidth: 140 },
            { field: "group", headerName: "Area", width: 120 },
            {
                field: "path",
                headerName: "Endpoint",
                flex: 1,
                minWidth: 140,
                renderCell: (params) => (
                    <Box component="span" sx={{ fontFamily: "monospace" }}>
                        {params.value}
                    </Box>
                )
            }
        ],
        []
    );

    return (
        <Stack direction="row" spacing={1} height="100%" p={1} minHeight={0} boxSizing="border-box">
            <Stack width="38%" minWidth={320} height="100%" spacing={0.5}>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                    <Typography variant="subtitle2">Settings</Typography>
                    <ExportAllButton />
                </Stack>
                <Box flex="1 1 auto" minHeight={200}>
                    <DataGrid
                        rows={ZOHO_SETTINGS}
                        columns={columns}
                        initialState={{ density: "compact", columns: { columnVisibilityModel: { path: false } } }}
                        hideFooterSelectedRowCount
                        onRowClick={(params) => setSelected(params.row)}
                        showToolbar
                        slots={{ toolbar: MetadataToolbar }}
                        slotProps={{ toolbar: { showQuickFilter: true, csvOptions: { fileName: "zoho-settings" } } }}
                    />
                </Box>
            </Stack>
            <Box flex="1 1 auto" minWidth={0} height="100%">
                {selected ? (
                    selected.id === "functions" ? (
                        <FunctionsBrowser setting={selected} />
                    ) : (
                        <SettingDetails key={selected.id} setting={selected} />
                    )
                ) : (
                    <Typography variant="body2" color="text.secondary" p={2}>
                        Select a setting to see its metadata. Everything is read with your own permissions, so areas
                        your profile can't open in Zoho CRM show an error here too.
                    </Typography>
                )}
            </Box>
        </Stack>
    );
}

function SettingDetails(props: { setting: ZohoSettingDefinition }) {
    const { setting } = props;
    const [moduleApiName, setModuleApiName] = useState<string | null>(null);
    const query = useZohoSetting(setting, moduleApiName);
    const rows = Array.isArray(query.data) ? (query.data as Record<string, any>[]) : null;
    const [tab, setTab] = useState<"table" | "json">("table");
    // Settings that are a single object (fiscal year, business hours, ...) have no table
    const activeTab = rows || query.loading ? tab : "json";
    const fileName = `zoho-settings-${setting.id}${moduleApiName ? `-${moduleApiName}` : ""}`;

    return (
        <Stack height="100%" spacing={0.5}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle1">{setting.label}</Typography>
                <Chip size="small" label={setting.path} sx={{ fontFamily: "monospace" }} />
                {rows && (
                    <Typography variant="caption">
                        {rows.length} {rows.length === 1 ? "entry" : "entries"}
                    </Typography>
                )}
                <Box flex={1} />
                <Tooltip title="Reload">
                    <IconButton size="small" onClick={query.reload}>
                        <RefreshIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Stack>
            {setting.needsModule && <ModuleSelect value={moduleApiName} onChange={setModuleApiName} />}
            <QueryError query={query} />
            {query.error ? null : setting.needsModule && !moduleApiName ? (
                <Typography variant="body2" color="text.secondary" p={1}>
                    This setting is defined per module. Choose a module above.
                </Typography>
            ) : (
                <>
                    <Tabs value={activeTab} onChange={(_, value) => setTab(value)}>
                        <Tab value="table" label="Table" disabled={!rows} />
                        <Tab value="json" label="JSON" />
                    </Tabs>
                    <Box flex="1 1 auto" minHeight={200}>
                        {activeTab === "table" ? (
                            <SettingGrid rows={rows ?? []} loading={query.loading} fileName={fileName} />
                        ) : (
                            !query.loading &&
                            !query.error && <JsonPanel value={query.data} fileName={`${fileName}.json`} />
                        )}
                    </Box>
                </>
            )}
        </Stack>
    );
}

function ModuleSelect(props: { value: string | null; onChange: (value: string) => void }) {
    const modules = useZohoModules();
    return (
        <FormControl size="small" sx={{ maxWidth: 320 }}>
            <InputLabel id="settings-module-label">Module</InputLabel>
            <Select
                labelId="settings-module-label"
                label="Module"
                value={props.value ?? ""}
                onChange={(event) => props.onChange(event.target.value)}
                disabled={modules.loading}>
                {(modules.data ?? []).map((module) => (
                    <MenuItem key={module.api_name} value={module.api_name}>
                        {module.plural_label} ({module.api_name})
                    </MenuItem>
                ))}
            </Select>
        </FormControl>
    );
}

// Keys that make good columns, in display order. The first ones found in the data are shown.
const PREFERRED_COLUMNS = [
    "name",
    "full_name",
    "display_label",
    "display_value",
    "api_name",
    "email",
    "status",
    "active",
    "type",
    "module",
    "role",
    "profile",
    "description",
    "modified_time",
    "id"
];
const MAX_COLUMNS = 8;

/** Shows nested objects by their name (lookups like module, role, owner), lists by their count */
function formatValue(value: unknown): string {
    if (value === null || value === undefined) return "";
    if (Array.isArray(value)) return `${value.length} item${value.length === 1 ? "" : "s"}`;
    if (typeof value === "object") {
        const object = value as Record<string, any>;
        const name = object.api_name ?? object.name ?? object.display_label ?? object.full_name ?? object.id;
        return name !== undefined ? String(name) : JSON.stringify(value);
    }
    return String(value);
}

function SettingGrid(props: { rows: Record<string, any>[]; loading: boolean; fileName: string }) {
    const { rows, loading, fileName } = props;
    const [detail, setDetail] = useState<object | null>(null);

    // Settings have no common shape, so the columns come from the keys the entries have
    const columns = useMemo<GridColDef[]>(() => {
        const keys = new Set<string>();
        rows.slice(0, 50).forEach((row) => Object.keys(row ?? {}).forEach((key) => keys.add(key)));
        let chosen = PREFERRED_COLUMNS.filter((key) => keys.has(key));
        if (chosen.length < 3) {
            const extra = [...keys].filter((key) => !chosen.includes(key) && !Array.isArray(rows[0]?.[key]));
            chosen = [...chosen, ...extra].slice(0, MAX_COLUMNS);
        }
        return chosen.slice(0, MAX_COLUMNS).map((key) => ({
            field: key,
            headerName: key,
            flex: 1,
            minWidth: key === "id" ? 170 : 110,
            valueGetter: (value: unknown) => formatValue(value)
        }));
    }, [rows]);

    // Not every setting has an id, so rows are identified by their position
    const rowIndex = useMemo(() => new Map(rows.map((row, index) => [row, index])), [rows]);

    return (
        <>
            <DataGrid
                rows={rows}
                columns={columns}
                loading={loading}
                getRowId={(row) => rowIndex.get(row) ?? row.id}
                initialState={{ density: "compact" }}
                hideFooterSelectedRowCount
                onRowDoubleClick={(params) => setDetail(params.row)}
                showToolbar
                slots={{ toolbar: MetadataToolbar }}
                slotProps={{ toolbar: { showQuickFilter: true, csvOptions: { fileName } } }}
            />
            <JsonDialog value={detail} onClose={() => setDetail(null)} />
        </>
    );
}

/**
 * Reads every setting that doesn't need a module, one after the other, and downloads them as one JSON
 * file. Settings that fail (missing permission, feature not in this edition) are listed under "errors".
 */
function ExportAllButton() {
    const { enqueueSnackbar } = useSnackbar();
    const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
    // The export keeps running in the background when the panel closes; it then stops quietly
    const unmounted = useRef(false);
    useEffect(
        () => () => {
            unmounted.current = true;
        },
        []
    );

    const exportAll = async () => {
        const settings = ZOHO_SETTINGS.filter((setting) => !setting.needsModule);
        const result: Record<string, unknown> = {};
        const errors: Record<string, string> = {};
        clearZohoCache();
        setProgress({ done: 0, total: settings.length });

        for (const [index, setting] of settings.entries()) {
            if (unmounted.current) return;
            const response = await fetchZohoSetting(setting);
            if (response.ok) result[setting.id] = response.data;
            else errors[setting.id] = response.error ?? `Request failed with status ${response.status}.`;
            setProgress({ done: index + 1, total: settings.length });
        }

        const date = new Date().toISOString().slice(0, 10);
        downloadJsonFile(
            {
                exported_at: new Date().toISOString(),
                origin: window.location.origin,
                settings: result,
                errors,
                not_included: ZOHO_SETTINGS.filter((setting) => setting.needsModule).map((setting) => setting.id)
            },
            `zoho-settings-${date}.json`
        );
        setProgress(null);
        const failed = Object.keys(errors).length;
        enqueueSnackbar(
            failed
                ? `${settings.length - failed} settings exported, ${failed} could not be read (see "errors").`
                : `${settings.length} settings exported.`,
            { variant: failed ? "warning" : "default" }
        );
    };

    return (
        <Tooltip title="Download every setting that isn't defined per module as one JSON file">
            <span>
                <Button size="small" startIcon={<DownloadIcon />} onClick={exportAll} disabled={!!progress}>
                    {progress ? `Exporting ${progress.done}/${progress.total}…` : "Export all as JSON"}
                </Button>
            </span>
        </Tooltip>
    );
}

export default SettingsBrowser;
