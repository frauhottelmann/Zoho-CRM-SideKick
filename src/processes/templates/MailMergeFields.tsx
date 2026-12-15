import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { useMemo, useState } from "react";

import useCopyWithSnack from "../../utils/hooks/use/useCopyWithSnack";
import {
    templateModuleName,
    templateName,
    templateWriterDocumentId,
    type ZohoTemplate
} from "../../utils/zoho/templates";
import type { ZohoWriterMergeField } from "../../utils/zoho/writer";
import { copyableCell } from "../metadataBrowser/components";
import MetadataToolbar from "../metadataBrowser/MetadataToolbar";

/** The merge fields of a mail merge template, as Zoho Writer lists them. */
export function MailMergeFieldsGrid(props: { fields: ZohoWriterMergeField[]; loading: boolean; fileName: string }) {
    const copy = useCopyWithSnack({ textPrefix: "Field" });
    const columns = useMemo<GridColDef<ZohoWriterMergeField>[]>(
        () => [
            { field: "id", headerName: "Merge key", flex: 1, minWidth: 160, renderCell: copyableCell(copy) },
            { field: "display_name", headerName: "Label", flex: 1, minWidth: 140 },
            { field: "type", headerName: "Type", width: 90 },
            { field: "module", headerName: "Module", width: 120 },
            { field: "groupname", headerName: "Group", width: 120 }
        ],
        [copy]
    );
    return (
        <DataGrid
            rows={props.fields}
            columns={columns}
            loading={props.loading}
            getRowId={(row) => row.id}
            initialState={{ density: "compact" }}
            hideFooterSelectedRowCount
            showToolbar
            slots={{ toolbar: MetadataToolbar }}
            slotProps={{ toolbar: { showQuickFilter: true, csvOptions: { fileName: props.fileName } } }}
        />
    );
}

function delugeString(value: string) {
    return `"${value
        .replace(/\\/g, "\\\\")
        .replace(/"/g, '\\"')
        .replace(/[\r\n]+/g, " ")}"`;
}

/**
 * Deluge code that merges the template with zoho.writer.mergeAndInvoke, with one entry per merge
 * field of the document (see https://www.zoho.com/deluge/help/writer/merge-and-invoke.html).
 */
export function buildMergeAndInvokeScript(template: ZohoTemplate, fields: ZohoWriterMergeField[], connection: string) {
    const module = templateModuleName(template);
    const width = Math.max(0, ...fields.map((field) => field.id.length));
    const lines = [
        `// Mail merge template ${delugeString(templateName(template))}${module ? ` (${module})` : ""}`,
        `// Needs a connection to Zoho Writer with the scopes ZohoWriter.documentEditor.ALL and ZohoWriter.merge.ALL.`,
        `documentId = ${delugeString(templateWriterDocumentId(template) ?? "")};`,
        ``,
        `mergeValues = Map();`,
        ...fields.map(
            (field) =>
                `mergeValues.put(${delugeString(field.id)},${" ".repeat(width - field.id.length + 1)}"");` +
                (field.display_name ? ` // ${field.display_name.replace(/[\r\n]+/g, " ")}` : "")
        ),
        ``,
        `mergeDetail = Map();`,
        `mergeDetail.put("merge_data", {"data": mergeValues});`,
        ``,
        `settings = Map();`,
        `settings.put("output_settings", {"format": "pdf"});`,
        `// Test merges add a watermark and use no credits; remove for real documents`,
        `settings.put("test_mode", true);`,
        ``,
        `response = zoho.writer.mergeAndInvoke(documentId, mergeDetail, settings, ${delugeString(connection)});`,
        `info response;`
    ];
    return lines.join("\n");
}

export function MergeAndInvokeScript(props: { template: ZohoTemplate; fields: ZohoWriterMergeField[] }) {
    const [connection, setConnection] = useState("zoho_writer");
    const script = useMemo(
        () => buildMergeAndInvokeScript(props.template, props.fields, connection || "zoho_writer"),
        [props.template, props.fields, connection]
    );
    const copy = useCopyWithSnack({ textPrefix: "Script" });

    return (
        <Stack height="100%" spacing={0.5}>
            <Stack direction="row" spacing={1} alignItems="center" pt={0.5}>
                <TextField
                    size="small"
                    label="Connection link name"
                    value={connection}
                    onChange={(event) => setConnection(event.target.value)}
                />
                <Typography variant="caption" color="text.secondary" flex={1}>
                    Fill in the values, or set them from a record with zoho.crm.getRecordById.
                </Typography>
                <Button size="small" startIcon={<ContentCopyIcon />} onClick={() => copy(script)}>
                    Copy Deluge
                </Button>
            </Stack>
            <Box
                component="pre"
                flex="1 1 auto"
                minHeight={0}
                overflow="auto"
                m={0}
                p={1}
                sx={{ fontFamily: "monospace", fontSize: 12, bgcolor: "action.hover", borderRadius: 1 }}>
                {script}
            </Box>
        </Stack>
    );
}
