import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputLabel from "@mui/material/InputLabel";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { SnackbarProvider, useSnackbar } from "notistack";
import { forwardRef, useEffect, useMemo, useRef, useState } from "react";

import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import { downloadBlob, downloadJsonFile } from "../../utils/global/common";
import useCopyWithSnack from "../../utils/hooks/use/useCopyWithSnack";
import {
    fetchMailMergeFields,
    fetchZohoTemplateContent,
    fetchZohoTemplates,
    templateModuleName,
    templateName,
    ZOHO_TEMPLATE_KINDS,
    type ZohoTemplate,
    type ZohoTemplateKind
} from "../../utils/zoho/templates";
import type { ZohoWriterFields } from "../../utils/zoho/writer";
import { clearZohoCache, useZohoLoader, useZohoModules } from "../../utils/zoho/ZohoApi";
import { JsonPanel, QueryError } from "../metadataBrowser/components";
import MetadataToolbar from "../metadataBrowser/MetadataToolbar";
import { MailMergeFieldsGrid, MergeAndInvokeScript } from "./MailMergeFields";

class TemplatesProcess extends ProcessButton {
    static id = "templates";
    constructor() {
        super("templates");
        this.process = Templates;
    }
}

const Templates = forwardRef<ProcessRef, ProcessProps>(function TemplatesProcess(props: ProcessProps, ref) {
    return (
        <SnackbarProvider dense maxSnack={3}>
            <TemplatesContent />
        </SnackbarProvider>
    );
});

function TemplatesContent() {
    const [kindId, setKindId] = useState<ZohoTemplateKind["id"]>("email");
    const kind = ZOHO_TEMPLATE_KINDS.find((entry) => entry.id === kindId)!;

    return (
        <Stack height="100%" minHeight={0}>
            <Stack direction="row" alignItems="center" pr={1}>
                <Tabs
                    value={kindId}
                    onChange={(_, value) => setKindId(value)}
                    variant="scrollable"
                    sx={{ px: 1, flex: 1, minHeight: 36, "& .MuiTab-root": { minHeight: 36, py: 0 } }}>
                    {ZOHO_TEMPLATE_KINDS.map((entry) => (
                        <Tab key={entry.id} value={entry.id} label={entry.label} />
                    ))}
                </Tabs>
                <ExportAllButton />
            </Stack>
            <Box flex="1 1 auto" minHeight={0}>
                <TemplateList key={kind.id} kind={kind} />
            </Box>
        </Stack>
    );
}

const ALL_MODULES = "__all__";

function TemplateList(props: { kind: ZohoTemplateKind }) {
    const { kind } = props;
    const [moduleApiName, setModuleApiName] = useState<string | null>(null);
    const query = useZohoLoader<ZohoTemplate[]>(`templates:${kind.id}:${moduleApiName ?? ""}`, () =>
        fetchZohoTemplates(kind, moduleApiName)
    );
    const [selected, setSelected] = useState<ZohoTemplate | null>(null);
    const copy = useCopyWithSnack({ textPrefix: "ID" });

    const columns = useMemo<GridColDef<ZohoTemplate>[]>(
        () => [
            {
                field: "name",
                headerName: "Name",
                flex: 1,
                minWidth: 140,
                valueGetter: (_value, row) => templateName(row)
            },
            {
                field: "module",
                headerName: "Module",
                width: 120,
                valueGetter: (_value, row) => templateModuleName(row)
            },
            { field: "subject", headerName: "Subject", flex: 1, minWidth: 140 },
            {
                field: "folder",
                headerName: "Folder",
                width: 130,
                valueGetter: (_value, row) => row.folder?.name ?? ""
            },
            { field: "category", headerName: "Category", width: 100 },
            { field: "editor_mode", headerName: "Editor", width: 90 },
            { field: "modified_time", headerName: "Modified", width: 170 },
            {
                field: "modified_by",
                headerName: "Modified by",
                width: 130,
                valueGetter: (_value, row) => row.modified_by?.name ?? ""
            },
            {
                field: "id",
                headerName: "ID",
                width: 170,
                renderCell: (params) => (
                    <Box
                        component="span"
                        sx={{ cursor: "copy", fontFamily: "monospace" }}
                        onClick={(event) => {
                            event.stopPropagation();
                            copy(String(params.value ?? ""));
                        }}>
                        {params.value}
                    </Box>
                )
            }
        ],
        [copy]
    );

    // Not every answer is guaranteed to carry ids (mail merge is undocumented), so fall back to the position
    const rows = useMemo(() => query.data ?? [], [query.data]);
    const rowIndex = useMemo(() => new Map(rows.map((row, index) => [row, index])), [rows]);

    return (
        <Stack direction="row" spacing={1} height="100%" p={1} minHeight={0} boxSizing="border-box">
            <Stack width="45%" minWidth={360} height="100%" spacing={0.5}>
                <Stack direction="row" alignItems="center" spacing={1}>
                    <ModuleSelect value={moduleApiName} onChange={setModuleApiName} />
                    {query.data && (
                        <Typography variant="caption">
                            {query.data.length} {query.data.length === 1 ? "template" : "templates"}
                        </Typography>
                    )}
                    <Box flex={1} />
                    <Tooltip title="Reload">
                        <IconButton size="small" onClick={query.reload}>
                            <RefreshIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Stack>
                <QueryError query={query} />
                {query.error && kind.id === "mailmerge" && !moduleApiName && (
                    <Alert severity="info">Zoho CRM may only list mail merge templates per module: choose one.</Alert>
                )}
                <Box flex="1 1 auto" minHeight={200}>
                    <DataGrid
                        rows={rows}
                        columns={columns}
                        loading={query.loading}
                        getRowId={(row) => row.id ?? rowIndex.get(row)}
                        initialState={{
                            density: "compact",
                            columns: {
                                columnVisibilityModel: {
                                    subject: kind.id === "email",
                                    editor_mode: false,
                                    modified_by: false,
                                    id: false
                                }
                            }
                        }}
                        hideFooterSelectedRowCount
                        onRowClick={(params) => setSelected(params.row)}
                        showToolbar
                        slots={{ toolbar: MetadataToolbar }}
                        slotProps={{
                            toolbar: {
                                showQuickFilter: true,
                                csvOptions: {
                                    fileName: `zoho-${kind.id}-templates${moduleApiName ? `-${moduleApiName}` : ""}`
                                }
                            }
                        }}
                    />
                </Box>
            </Stack>
            <Box flex="1 1 auto" minWidth={0} height="100%">
                {selected ? (
                    <TemplateDetails key={`${kind.id}:${selected.id}`} kind={kind} template={selected} />
                ) : (
                    <Typography variant="body2" color="text.secondary" p={2}>
                        Select a template to see its details. Everything is read with your own permissions, so templates
                        you can't open in Zoho CRM don't appear here either.
                    </Typography>
                )}
            </Box>
        </Stack>
    );
}

function ModuleSelect(props: { value: string | null; onChange: (value: string | null) => void }) {
    const modules = useZohoModules();
    return (
        <FormControl size="small" sx={{ minWidth: 200, maxWidth: 320 }}>
            <InputLabel id="templates-module-label">Module</InputLabel>
            <Select
                labelId="templates-module-label"
                label="Module"
                value={props.value ?? ALL_MODULES}
                onChange={(event) => props.onChange(event.target.value === ALL_MODULES ? null : event.target.value)}
                disabled={modules.loading}>
                <MenuItem value={ALL_MODULES}>All modules</MenuItem>
                {(modules.data ?? []).map((module) => (
                    <MenuItem key={module.api_name} value={module.api_name}>
                        {module.plural_label} ({module.api_name})
                    </MenuItem>
                ))}
            </Select>
        </FormControl>
    );
}

function TemplateDetails(props: { kind: ZohoTemplateKind; template: ZohoTemplate }) {
    const { kind, template } = props;
    const detail = useZohoLoader<ZohoTemplate>(
        kind.hasContent ? `template-content:${kind.id}:${template.id}` : null,
        () => fetchZohoTemplateContent(kind, template.id)
    );
    const isMailMerge = kind.id === "mailmerge";
    const mergeFields = useZohoLoader<ZohoWriterFields>(isMailMerge ? `writer-fields:${template.id}` : null, () =>
        fetchMailMergeFields(template)
    );
    const [tab, setTab] = useState<"preview" | "html" | "fields" | "deluge" | "json">(
        kind.hasContent ? "preview" : isMailMerge ? "fields" : "json"
    );
    const copy = useCopyWithSnack({ textPrefix: "HTML" });
    const value = detail.data ?? template;
    const content = typeof detail.data?.content === "string" ? detail.data.content : null;
    const name = templateName(template);

    return (
        <Stack height="100%" spacing={0.5}>
            <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle1" noWrap>
                    {name}
                </Typography>
                {templateModuleName(template) && <Chip size="small" label={templateModuleName(template)} />}
                <Box flex={1} />
                {content !== null && (
                    <>
                        <Button size="small" startIcon={<ContentCopyIcon />} onClick={() => copy(content)}>
                            Copy HTML
                        </Button>
                        <Button
                            size="small"
                            startIcon={<DownloadIcon />}
                            onClick={() =>
                                downloadBlob(new Blob([content], { type: "text/html" }), `${fileSafe(name)}.html`)
                            }>
                            Download HTML
                        </Button>
                    </>
                )}
            </Stack>
            {template.subject && (
                <Typography variant="body2">
                    <b>Subject:</b> {template.subject}
                </Typography>
            )}
            {(detail.loading || mergeFields.loading) && <LinearProgress />}
            <QueryError query={detail} />
            <QueryError query={mergeFields} />
            <Tabs value={tab} onChange={(_, next) => setTab(next)}>
                {kind.hasContent && <Tab value="preview" label="Preview" />}
                {kind.hasContent && <Tab value="html" label="HTML" />}
                {isMailMerge && <Tab value="fields" label="Merge fields" />}
                {isMailMerge && <Tab value="deluge" label="mergeAndInvoke" />}
                <Tab value="json" label="JSON" />
            </Tabs>
            <Box flex="1 1 auto" minHeight={0}>
                {tab === "preview" && content !== null && <TemplatePreview content={content} title={name} />}
                {tab === "html" && content !== null && (
                    <Box
                        component="pre"
                        height="100%"
                        overflow="auto"
                        m={0}
                        p={1}
                        boxSizing="border-box"
                        sx={{
                            fontFamily: "monospace",
                            fontSize: 12,
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-all",
                            bgcolor: "action.hover",
                            borderRadius: 1
                        }}>
                        {content}
                    </Box>
                )}
                {tab === "fields" && (
                    <MailMergeFieldsGrid
                        fields={mergeFields.data?.merge ?? []}
                        loading={mergeFields.loading}
                        fileName={`zoho-mailmerge-fields-${fileSafe(name)}`}
                    />
                )}
                {tab === "deluge" && mergeFields.data && (
                    <MergeAndInvokeScript template={template} fields={mergeFields.data.merge} />
                )}
                {tab === "json" && !detail.loading && (
                    <JsonPanel
                        value={
                            isMailMerge && mergeFields.data
                                ? { ...template, merge_fields: mergeFields.data.merge }
                                : value
                        }
                        fileName={`zoho-${kind.id}-template-${template.id}.json`}
                    />
                )}
            </Box>
        </Stack>
    );
}

/**
 * Renders the template's HTML in an iframe with an empty sandbox: no scripts, no forms, no access to
 * the CRM page or its session. The HTML is passed as srcdoc, so nothing is parsed into Zoho's page.
 * Merge fields like ${Leads.First Name} stay as they are.
 */
function TemplatePreview(props: { content: string; title: string }) {
    return (
        <Box
            component="iframe"
            title={props.title}
            sandbox=""
            srcDoc={props.content}
            referrerPolicy="no-referrer"
            sx={{ width: "100%", height: "100%", border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "#fff" }}
        />
    );
}

function fileSafe(name: string) {
    return name.replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(0, 80) || "template";
}

/**
 * Downloads all templates of all three kinds as one JSON file: email and inventory templates with their
 * content, mail merge templates with their merge fields from Zoho Writer (one request per template). A
 * kind or template that can't be read is listed under "errors" or keeps a content_error or
 * merge_fields_error.
 */
function ExportAllButton() {
    const { enqueueSnackbar } = useSnackbar();
    const [progress, setProgress] = useState<{ label: string; done: number; total: number } | null>(null);
    const unmounted = useRef(false);
    useEffect(
        () => () => {
            unmounted.current = true;
        },
        []
    );

    const exportAll = async () => {
        clearZohoCache();
        const result: Record<string, unknown[]> = {};
        const errors: Record<string, string> = {};
        let contentErrors = 0;

        for (const kind of ZOHO_TEMPLATE_KINDS) {
            setProgress({ label: kind.label, done: 0, total: 0 });
            const list = await fetchZohoTemplates(kind, null);
            if (unmounted.current) return;
            if (!list.ok || !list.data) {
                errors[kind.id] = list.error ?? `Request failed with status ${list.status}.`;
                continue;
            }
            const templates: unknown[] = [];
            for (const [index, template] of list.data.entries()) {
                if (unmounted.current) return;
                if (kind.hasContent) {
                    const detail = await fetchZohoTemplateContent(kind, template.id);
                    if (detail.ok && detail.data) {
                        templates.push({ ...template, ...detail.data });
                    } else {
                        contentErrors++;
                        templates.push({ ...template, content_error: detail.error ?? `Status ${detail.status}.` });
                    }
                } else {
                    // Mail merge templates: their merge fields from Zoho Writer instead of a content
                    const fields = await fetchMailMergeFields(template);
                    if (fields.ok && fields.data) {
                        templates.push({ ...template, merge_fields: fields.data.merge });
                    } else {
                        contentErrors++;
                        templates.push({ ...template, merge_fields_error: fields.error ?? `Status ${fields.status}.` });
                    }
                }
                setProgress({ label: kind.label, done: index + 1, total: list.data.length });
            }
            result[kind.id] = templates;
        }

        downloadJsonFile(
            { exported_at: new Date().toISOString(), origin: window.location.origin, templates: result, errors },
            `zoho-templates-${new Date().toISOString().slice(0, 10)}.json`
        );
        setProgress(null);
        const count = Object.values(result).reduce((sum, list) => sum + list.length, 0);
        const failedKinds = Object.keys(errors).length;
        enqueueSnackbar(
            failedKinds || contentErrors
                ? `${count} templates exported. ${failedKinds ? `${failedKinds} kind(s) could not be listed (see "errors"). ` : ""}${contentErrors ? `The content or fields of ${contentErrors} could not be read (see "content_error", "merge_fields_error").` : ""}`
                : `${count} templates exported with their content and merge fields.`,
            { variant: failedKinds || contentErrors ? "warning" : "default" }
        );
    };

    return (
        <Tooltip title="Download all email, inventory and mail merge templates, with their content and merge fields, as one JSON file">
            <span>
                <Button size="small" startIcon={<DownloadIcon />} onClick={exportAll} disabled={!!progress}>
                    {progress
                        ? progress.total
                            ? `${progress.label} ${progress.done}/${progress.total}…`
                            : `Loading ${progress.label.toLowerCase()}…`
                        : "Export all"}
                </Button>
            </span>
        </Tooltip>
    );
}

export default TemplatesProcess;
