import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { useSnackbar } from "notistack";
import { useEffect, useMemo, useRef, useState } from "react";

import { downloadBlob, downloadJsonFile } from "../../utils/global/common";
import useCopyWithSnack from "../../utils/hooks/use/useCopyWithSnack";
import type { ZohoSettingDefinition } from "../../utils/zoho/settings";
import {
    clearZohoCache,
    fetchZohoFunctionCode,
    fetchZohoSetting,
    useZohoLoader,
    useZohoSetting,
    type ZohoFunctionCode
} from "../../utils/zoho/ZohoApi";
import { copyableCell, JsonPanel, QueryError } from "./components";
import MetadataToolbar from "./MetadataToolbar";

interface ZohoFunction {
    id: string;
    api_name: string;
    name?: string;
    display_name?: string;
    category?: string;
    language?: string;
    runtime?: string;
    state?: string;
    has_draft?: boolean;
    [key: string]: any;
}

type CodeVersion = "published" | "draft";

/** Custom functions: their metadata, the source code of the selected one, and an export of all of them. */
function FunctionsBrowser(props: { setting: ZohoSettingDefinition }) {
    const { setting } = props;
    const query = useZohoSetting(setting, null);
    const functions = Array.isArray(query.data) ? (query.data as ZohoFunction[]) : null;
    const [selected, setSelected] = useState<ZohoFunction | null>(null);
    const [tab, setTab] = useState<"functions" | "json">("functions");
    const copy = useCopyWithSnack({ textPrefix: "API name" });

    const columns = useMemo<GridColDef<ZohoFunction>[]>(
        () => [
            {
                field: "name",
                headerName: "Name",
                flex: 1,
                minWidth: 140,
                valueGetter: (_value, row) => row.display_name ?? row.name
            },
            { field: "api_name", headerName: "API name", flex: 1, minWidth: 140, renderCell: copyableCell(copy) },
            { field: "category", headerName: "Category", width: 120 },
            {
                field: "runtime",
                headerName: "Runtime",
                width: 110,
                valueGetter: (_value, row) => row.runtime ?? row.language
            },
            { field: "state", headerName: "State", width: 90 },
            { field: "has_draft", headerName: "Draft", type: "boolean", width: 70 },
            { field: "modified_time", headerName: "Modified", width: 170 },
            { field: "id", headerName: "ID", width: 170 }
        ],
        [copy]
    );

    return (
        <Stack height="100%" spacing={0.5}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle1">{setting.label}</Typography>
                <Chip size="small" label={setting.path} sx={{ fontFamily: "monospace" }} />
                {functions && <Typography variant="caption">{functions.length} functions</Typography>}
                <Box flex={1} />
                <ExportFunctionsButton setting={setting} />
                <Tooltip title="Reload">
                    <IconButton size="small" onClick={query.reload}>
                        <RefreshIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Stack>
            <QueryError query={query} />
            {!query.error && (
                <>
                    <Tabs value={tab} onChange={(_, value) => setTab(value)}>
                        <Tab value="functions" label="Functions" />
                        <Tab value="json" label="JSON" />
                    </Tabs>
                    {tab === "functions" ? (
                        <Stack flex="1 1 auto" minHeight={0} spacing={0.5}>
                            <Box height="45%" minHeight={160}>
                                <DataGrid
                                    rows={functions ?? []}
                                    columns={columns}
                                    loading={query.loading}
                                    initialState={{
                                        density: "compact",
                                        columns: { columnVisibilityModel: { id: false, modified_time: false } }
                                    }}
                                    hideFooterSelectedRowCount
                                    onRowClick={(params) => setSelected(params.row)}
                                    showToolbar
                                    slots={{ toolbar: MetadataToolbar }}
                                    slotProps={{
                                        toolbar: { showQuickFilter: true, csvOptions: { fileName: "zoho-functions" } }
                                    }}
                                />
                            </Box>
                            <Box flex="1 1 auto" minHeight={0}>
                                {selected ? (
                                    <FunctionCode key={selected.id} fn={selected} />
                                ) : (
                                    <Typography variant="body2" color="text.secondary" p={1}>
                                        Select a function to see its source code.
                                    </Typography>
                                )}
                            </Box>
                        </Stack>
                    ) : (
                        <Box flex="1 1 auto" minHeight={0}>
                            {!query.loading && <JsonPanel value={query.data} fileName="zoho-settings-functions.json" />}
                        </Box>
                    )}
                </>
            )}
        </Stack>
    );
}

function codeFileName(fn: ZohoFunction, code: ZohoFunctionCode) {
    return code.fileName ?? `${fn.api_name}.${code.kind === "zip" ? "zip" : "ds"}`;
}

function FunctionCode(props: { fn: ZohoFunction }) {
    const { fn } = props;
    // A function that was never published only has a draft
    const [version, setVersion] = useState<CodeVersion>(fn.state === "draft" ? "draft" : "published");
    const code = useZohoLoader<ZohoFunctionCode>(`function-code:${fn.id}:${version}`, () =>
        fetchZohoFunctionCode(fn.id, version === "draft" ? "draft" : undefined)
    );
    const copy = useCopyWithSnack({ textPrefix: "Code" });

    return (
        <Stack height="100%" spacing={0.5}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle2" noWrap>
                    {fn.display_name ?? fn.name ?? fn.api_name}
                </Typography>
                {fn.has_draft && (
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={version}
                        onChange={(_, value) => value && setVersion(value)}>
                        <ToggleButton value="published" sx={{ py: 0 }}>
                            Published
                        </ToggleButton>
                        <ToggleButton value="draft" sx={{ py: 0 }}>
                            Draft
                        </ToggleButton>
                    </ToggleButtonGroup>
                )}
                <Box flex={1} />
                {code.data?.kind === "text" && (
                    <Button size="small" startIcon={<ContentCopyIcon />} onClick={() => copy(code.data?.text ?? "")}>
                        Copy code
                    </Button>
                )}
                <Button
                    size="small"
                    startIcon={<DownloadIcon />}
                    disabled={!code.data}
                    onClick={() => code.data && downloadBlob(code.data.blob, codeFileName(fn, code.data))}>
                    Download
                </Button>
            </Stack>
            {code.loading && <LinearProgress />}
            <QueryError query={code} />
            {code.data?.kind === "zip" && !code.loading && (
                <Alert severity="info">
                    This function is a {fn.runtime ?? fn.language ?? "multi-file"} project. Its code comes as a ZIP
                    file: use Download.
                </Alert>
            )}
            {code.data?.kind === "text" && !code.loading && (
                <Box
                    component="pre"
                    flex="1 1 auto"
                    minHeight={0}
                    overflow="auto"
                    m={0}
                    p={1}
                    sx={{ fontFamily: "monospace", fontSize: 12, bgcolor: "action.hover", borderRadius: 1 }}>
                    {code.data.text}
                </Box>
            )}
        </Stack>
    );
}

function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

/**
 * Downloads all functions with their metadata and source code as one JSON file. Each function gets its
 * published code, or its draft if it was never published. Projects (Java, Node.js, Python) come as ZIP
 * and are embedded as base64. Functions whose code can't be read keep their metadata and a code_error.
 */
function ExportFunctionsButton(props: { setting: ZohoSettingDefinition }) {
    const { enqueueSnackbar } = useSnackbar();
    const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
    const unmounted = useRef(false);
    useEffect(
        () => () => {
            unmounted.current = true;
        },
        []
    );

    const exportAll = async () => {
        clearZohoCache();
        setProgress({ done: 0, total: 0 });
        const list = await fetchZohoSetting(props.setting);
        if (unmounted.current) return;
        if (!list.ok || !Array.isArray(list.data)) {
            setProgress(null);
            enqueueSnackbar(`Loading the functions failed: ${list.error ?? "unexpected answer"}`, {
                variant: "error"
            });
            return;
        }

        const functions = list.data as ZohoFunction[];
        const exported: Record<string, unknown>[] = [];
        for (const [index, fn] of functions.entries()) {
            if (unmounted.current) return;
            let version: CodeVersion = fn.state === "draft" ? "draft" : "published";
            let code = await fetchZohoFunctionCode(fn.id, version === "draft" ? "draft" : undefined);
            if (!code.ok && version === "published" && fn.has_draft) {
                version = "draft";
                code = await fetchZohoFunctionCode(fn.id, "draft");
            }

            if (code.ok && code.data) {
                exported.push({
                    ...fn,
                    code_version: version,
                    code_file_name: codeFileName(fn, code.data),
                    ...(code.data.kind === "text"
                        ? { code: code.data.text }
                        : { code_encoding: "base64", code_zip: await blobToBase64(code.data.blob) })
                });
            } else {
                exported.push({ ...fn, code_error: code.error ?? `Request failed with status ${code.status}.` });
            }
            setProgress({ done: index + 1, total: functions.length });
        }

        downloadJsonFile(
            {
                exported_at: new Date().toISOString(),
                origin: window.location.origin,
                count: exported.length,
                functions: exported
            },
            `zoho-functions-${new Date().toISOString().slice(0, 10)}.json`
        );
        setProgress(null);
        const failed = exported.filter((fn) => fn.code_error).length;
        enqueueSnackbar(
            failed
                ? `${exported.length} functions exported, the code of ${failed} could not be read (see "code_error").`
                : `${exported.length} functions exported with their code.`,
            { variant: failed ? "warning" : "default" }
        );
    };

    return (
        <Tooltip title="Download all functions with their metadata and source code as one JSON file">
            <span>
                <Button size="small" startIcon={<DownloadIcon />} onClick={exportAll} disabled={!!progress}>
                    {progress
                        ? progress.total
                            ? `Exporting ${progress.done}/${progress.total}…`
                            : "Loading…"
                        : "Export all with code"}
                </Button>
            </span>
        </Tooltip>
    );
}

export default FunctionsBrowser;
