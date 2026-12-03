import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import JsonView from "@uiw/react-json-view";
import { useSnackbar } from "notistack";

import { downloadJsonFile } from "../../utils/global/common";
import type { ZohoQueryState } from "../../utils/zoho/ZohoApi";

export function copyableCell(copy: (text: string) => void) {
    return (params: { value?: any }) => (
        <Tooltip title="Click to copy" placement="left" disableInteractive>
            <Box
                component="span"
                sx={{ cursor: "copy", fontFamily: "monospace" }}
                onClick={(event) => {
                    event.stopPropagation();
                    copy(String(params.value ?? ""));
                }}>
                {params.value}
            </Box>
        </Tooltip>
    );
}

export function QueryError(props: { query: Pick<ZohoQueryState<any>, "error"> }) {
    const { query } = props;
    if (!query.error) return null;
    return (
        <Alert severity="error" sx={{ mb: 0.5 }}>
            {query.error}
        </Alert>
    );
}

export function JsonDialog(props: { value: object | null; onClose: () => void }) {
    return (
        <Dialog open={!!props.value} onClose={props.onClose} maxWidth="md" fullWidth>
            <DialogTitle>Details</DialogTitle>
            <DialogContent>
                {props.value && <JsonView value={props.value} collapsed={2} displayDataTypes={false} />}
            </DialogContent>
        </Dialog>
    );
}

export function copyJson(value: unknown, enqueueSnackbar: ReturnType<typeof useSnackbar>["enqueueSnackbar"]) {
    navigator.clipboard
        .writeText(JSON.stringify(value, null, 2))
        .then(() => enqueueSnackbar("JSON copied.", { variant: "default" }))
        .catch((error) => {
            console.warn("Copy failed", error);
            enqueueSnackbar("Copying the JSON failed.", { variant: "error" });
        });
}

/** A JSON tree with buttons to download it as a file and copy it to the clipboard. */
export function JsonPanel(props: { value: unknown; fileName: string }) {
    const { value, fileName } = props;
    const { enqueueSnackbar } = useSnackbar();

    return (
        <Stack height="100%" spacing={0.5}>
            <Stack direction="row" spacing={1}>
                <Button size="small" startIcon={<DownloadIcon />} onClick={() => downloadJsonFile(value, fileName)}>
                    Download JSON
                </Button>
                <Button size="small" startIcon={<ContentCopyIcon />} onClick={() => copyJson(value, enqueueSnackbar)}>
                    Copy JSON
                </Button>
            </Stack>
            <Box flex="1 1 auto" minHeight={0} overflow="auto">
                {value !== null && typeof value === "object" ? (
                    <JsonView value={value} collapsed={2} displayDataTypes={false} />
                ) : (
                    <Box component="pre" m={0}>
                        {JSON.stringify(value, null, 2)}
                    </Box>
                )}
            </Box>
        </Stack>
    );
}
