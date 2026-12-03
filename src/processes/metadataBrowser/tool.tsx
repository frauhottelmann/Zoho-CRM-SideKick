import RefreshIcon from "@mui/icons-material/Refresh";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { SnackbarProvider } from "notistack";
import { forwardRef, useMemo, useState } from "react";

import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import useCopyWithSnack from "../../utils/hooks/use/useCopyWithSnack";
import type { ZohoModule } from "../../utils/zoho/types";
import { useZohoFields, useZohoLayouts, useZohoModules, useZohoRelatedLists } from "../../utils/zoho/ZohoApi";
import { copyableCell, JsonDialog, JsonPanel, QueryError } from "./components";
import MetadataToolbar from "./MetadataToolbar";
import SettingsBrowser from "./SettingsBrowser";

class MetadataBrowserProcess extends ProcessButton {
    static id = "metadatabrowser";
    constructor() {
        super("metadatabrowser");
        this.process = MetadataBrowser;
    }
}

const MetadataBrowser = forwardRef<ProcessRef, ProcessProps>(function MetadataBrowserProcess(props: ProcessProps, ref) {
    return (
        <SnackbarProvider dense maxSnack={3}>
            <MetadataBrowserContent />
        </SnackbarProvider>
    );
});

function MetadataBrowserContent() {
    const [view, setView] = useState<"modules" | "settings">("modules");

    return (
        <Stack height="100%" minHeight={0}>
            <Tabs
                value={view}
                onChange={(_, value) => setView(value)}
                sx={{ px: 1, minHeight: 36, "& .MuiTab-root": { minHeight: 36, py: 0 } }}>
                <Tab value="modules" label="Modules" />
                <Tab value="settings" label="Settings" />
            </Tabs>
            <Box flex="1 1 auto" minHeight={0}>
                {view === "modules" ? <ModulesView /> : <SettingsBrowser />}
            </Box>
        </Stack>
    );
}

function ModulesView() {
    const modules = useZohoModules();
    const [selectedModule, setSelectedModule] = useState<ZohoModule | null>(null);
    const copy = useCopyWithSnack({ textPrefix: "API name" });

    const moduleColumns = useMemo<GridColDef<ZohoModule>[]>(
        () => [
            { field: "plural_label", headerName: "Label", flex: 1, minWidth: 120 },
            { field: "api_name", headerName: "API name", flex: 1, minWidth: 120, renderCell: copyableCell(copy) },
            { field: "module_name", headerName: "Module name (URL)", flex: 1, minWidth: 120 },
            { field: "generated_type", headerName: "Type", width: 90 }
        ],
        [copy]
    );

    return (
        <Stack direction="row" spacing={1} height="100%" p={1} minHeight={0} boxSizing="border-box">
            <Stack width="38%" minWidth={320} height="100%" spacing={0.5}>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                    <Typography variant="subtitle2">Modules</Typography>
                    <Tooltip title="Reload metadata">
                        <IconButton size="small" onClick={modules.reload}>
                            <RefreshIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Stack>
                <QueryError query={modules} />
                <Box flex="1 1 auto" minHeight={200}>
                    <DataGrid
                        rows={modules.data ?? []}
                        columns={moduleColumns}
                        loading={modules.loading}
                        initialState={{ density: "compact" }}
                        hideFooterSelectedRowCount
                        onRowClick={(params) => setSelectedModule(params.row)}
                        showToolbar
                        slots={{ toolbar: MetadataToolbar }}
                        slotProps={{ toolbar: { showQuickFilter: true, csvOptions: { fileName: "zoho-modules" } } }}
                    />
                </Box>
            </Stack>
            <Box flex="1 1 auto" minWidth={0} height="100%">
                {selectedModule ? (
                    <ModuleDetails module={selectedModule} />
                ) : (
                    <Typography variant="body2" color="text.secondary" p={2}>
                        Select a module to see its fields, layouts and related lists.
                    </Typography>
                )}
            </Box>
        </Stack>
    );
}

function ModuleDetails(props: { module: ZohoModule }) {
    const { module } = props;
    const [tab, setTab] = useState(0);
    const copy = useCopyWithSnack({ textPrefix: "API name" });

    return (
        <Stack height="100%" spacing={0.5}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle1">{module.plural_label}</Typography>
                <Chip size="small" label={module.api_name} onClick={() => copy(module.api_name)} />
            </Stack>
            <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable">
                <Tab label="Fields" />
                <Tab label="Layouts" />
                <Tab label="Related lists" />
                <Tab label="Module JSON" />
            </Tabs>
            <Box flex="1 1 auto" minHeight={200}>
                {tab === 0 && <FieldsGrid moduleApiName={module.api_name} />}
                {tab === 1 && <LayoutsGrid moduleApiName={module.api_name} />}
                {tab === 2 && <RelatedListsGrid moduleApiName={module.api_name} />}
                {tab === 3 && <JsonPanel value={module} fileName={`zoho-module-${module.api_name}.json`} />}
            </Box>
        </Stack>
    );
}

function FieldsGrid(props: { moduleApiName: string }) {
    const fields = useZohoFields(props.moduleApiName);
    const copy = useCopyWithSnack({ textPrefix: "API name" });
    const [detail, setDetail] = useState<object | null>(null);

    const columns = useMemo<GridColDef[]>(
        () => [
            { field: "field_label", headerName: "Label", flex: 1, minWidth: 140 },
            { field: "api_name", headerName: "API name", flex: 1, minWidth: 140, renderCell: copyableCell(copy) },
            { field: "data_type", headerName: "Data type", width: 110 },
            { field: "json_type", headerName: "JSON type", width: 90 },
            { field: "custom_field", headerName: "Custom", type: "boolean", width: 75 },
            { field: "system_mandatory", headerName: "Mandatory", type: "boolean", width: 90 },
            {
                field: "read_only",
                headerName: "Read only",
                type: "boolean",
                width: 85,
                valueGetter: (_value, row) => !!(row.read_only || row.field_read_only)
            },
            { field: "length", headerName: "Length", type: "number", width: 75 },
            {
                field: "lookup",
                headerName: "Lookup module",
                width: 120,
                valueGetter: (_value, row) => row.lookup?.module?.api_name ?? ""
            },
            {
                field: "pick_list_values",
                headerName: "Picklist values",
                flex: 1,
                minWidth: 160,
                valueGetter: (_value, row) =>
                    (row.pick_list_values ?? []).map((value: any) => value.actual_value).join(", ")
            }
        ],
        [copy]
    );

    return (
        <>
            <QueryError query={fields} />
            <DataGrid
                rows={fields.data ?? []}
                columns={columns}
                loading={fields.loading}
                hideFooterSelectedRowCount
                onRowDoubleClick={(params) => setDetail(params.row)}
                initialState={{
                    density: "compact",
                    columns: { columnVisibilityModel: { json_type: false, length: false } }
                }}
                showToolbar
                slots={{ toolbar: MetadataToolbar }}
                slotProps={{
                    toolbar: { showQuickFilter: true, csvOptions: { fileName: `zoho-fields-${props.moduleApiName}` } }
                }}
            />
            <JsonDialog value={detail} onClose={() => setDetail(null)} />
        </>
    );
}

function LayoutsGrid(props: { moduleApiName: string }) {
    const layouts = useZohoLayouts(props.moduleApiName);
    const [detail, setDetail] = useState<object | null>(null);

    const columns = useMemo<GridColDef[]>(
        () => [
            { field: "name", headerName: "Name", flex: 1, minWidth: 140 },
            { field: "display_label", headerName: "Label", flex: 1, minWidth: 140 },
            { field: "status", headerName: "Status", width: 100 },
            { field: "visible", headerName: "Visible", type: "boolean", width: 80 },
            {
                field: "sections",
                headerName: "Sections",
                flex: 1,
                minWidth: 160,
                valueGetter: (_value, row) =>
                    (row.sections ?? []).map((section: any) => section.display_label).join(", ")
            },
            { field: "id", headerName: "ID", width: 170 }
        ],
        []
    );

    return (
        <>
            <QueryError query={layouts} />
            <DataGrid
                rows={layouts.data ?? []}
                columns={columns}
                loading={layouts.loading}
                initialState={{ density: "compact" }}
                hideFooterSelectedRowCount
                onRowDoubleClick={(params) => setDetail(params.row)}
                showToolbar
                slots={{ toolbar: MetadataToolbar }}
                slotProps={{
                    toolbar: { showQuickFilter: true, csvOptions: { fileName: `zoho-layouts-${props.moduleApiName}` } }
                }}
            />
            <JsonDialog value={detail} onClose={() => setDetail(null)} />
        </>
    );
}

function RelatedListsGrid(props: { moduleApiName: string }) {
    const relatedLists = useZohoRelatedLists(props.moduleApiName);
    const copy = useCopyWithSnack({ textPrefix: "API name" });

    const columns = useMemo<GridColDef[]>(
        () => [
            { field: "display_label", headerName: "Label", flex: 1, minWidth: 140 },
            { field: "api_name", headerName: "API name", flex: 1, minWidth: 140, renderCell: copyableCell(copy) },
            {
                field: "module",
                headerName: "Module",
                width: 140,
                valueGetter: (_value, row) => row.module?.api_name ?? ""
            },
            { field: "type", headerName: "Type", width: 110 },
            { field: "visible", headerName: "Visible", type: "boolean", width: 80 }
        ],
        [copy]
    );

    return (
        <>
            <QueryError query={relatedLists} />
            <DataGrid
                rows={relatedLists.data ?? []}
                columns={columns}
                loading={relatedLists.loading}
                initialState={{ density: "compact" }}
                hideFooterSelectedRowCount
                showToolbar
                slots={{ toolbar: MetadataToolbar }}
                slotProps={{
                    toolbar: {
                        showQuickFilter: true,
                        csvOptions: { fileName: `zoho-related-lists-${props.moduleApiName}` }
                    }
                }}
            />
        </>
    );
}

export default MetadataBrowserProcess;
