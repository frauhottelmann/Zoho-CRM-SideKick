// The three kinds of templates Zoho CRM has. Email and inventory templates are documented in the CRM
// API v8 (https://github.com/zoho/crm-oas/tree/main/v8.0, email_templates and inventory_templates):
// the list holds the metadata, the content (HTML) only comes with a single template by its id.
// Mail merge templates have no documented list endpoint; the web app's settings/templates with
// type=mailmerge is used instead. They are Zoho Writer documents, so the CRM has no content for them.

import messageManager from "../global/MessageManager";
import { MessageType } from "../types/Message";
import type { ZohoSettingDefinition } from "./settings";
import type { ZohoApiResponse } from "./types";
import type { ZohoWriterFields } from "./writer";
import { fetchZohoPages, fetchZohoSetting, zohoRequest, zohoRequestAnyVersion } from "./ZohoApi";

export type ZohoTemplateKindId = "email" | "inventory" | "mailmerge";

export interface ZohoTemplateKind {
    id: ZohoTemplateKindId;
    label: string;
    /** Path of the list, relative to /crm/<version>/ */
    path: string;
    /** The content can be read per template */
    hasContent: boolean;
}

export const ZOHO_TEMPLATE_KINDS: ZohoTemplateKind[] = [
    { id: "email", label: "Email templates", path: "settings/email_templates", hasContent: true },
    {
        id: "inventory",
        label: "Inventory templates",
        path: "settings/inventory_templates",

        hasContent: true
    },
    { id: "mailmerge", label: "Mail merge templates", path: "settings/templates", hasContent: false }
];

export interface ZohoTemplate {
    id: string;
    name?: string;
    subject?: string;
    content?: string;
    module?: { api_name?: string; id?: string } | string | null;
    folder?: { name?: string; id?: string } | null;
    category?: string;
    editor_mode?: string;
    modified_time?: string;
    modified_by?: { name?: string; id?: string } | null;
    [key: string]: any;
}

const LIST_SETTINGS: Record<"email" | "inventory", ZohoSettingDefinition> = {
    email: {
        id: "email_templates",
        label: "Email templates",
        group: "Templates",
        path: "settings/email_templates",
        key: "email_templates",
        paginated: true
    },
    inventory: {
        id: "inventory_templates",
        label: "Inventory templates",
        group: "Templates",
        path: "settings/inventory_templates",
        key: "inventory_templates",
        paginated: true
    }
};

/** Takes the list under `key`, or, for answers of unknown shape, the first list in the answer. */
function pickList(data: Record<string, unknown> | null | undefined, key: string): unknown[] {
    if (!data) return [];
    const value = data[key];
    if (Array.isArray(value)) return value;
    return (Object.values(data).find((entry) => Array.isArray(entry)) as unknown[]) ?? [];
}

/** Lists the templates of one kind, of all modules or of one (module = its API name). */
export async function fetchZohoTemplates(
    kind: ZohoTemplateKind,
    moduleApiName: string | null
): Promise<ZohoApiResponse<ZohoTemplate[]>> {
    if (kind.id === "mailmerge") {
        const params = { type: "mailmerge", module: moduleApiName ?? undefined };
        const first = await zohoRequestAnyVersion<Record<string, unknown>>(kind.path, params);
        if (!first.ok) return { ok: false, status: first.status, error: first.error };
        // The list key isn't documented: use "templates" or the first list in the answer
        const key = Array.isArray(first.data?.templates)
            ? "templates"
            : (Object.entries(first.data ?? {}).find(([, value]) => Array.isArray(value))?.[0] ?? "templates");
        const response = await fetchZohoPages(kind.path, params, key, 200, zohoRequestAnyVersion);
        if (!response.ok) return { ok: false, status: response.status, error: response.error };
        return { ok: true, status: response.status, data: Array.isArray(response.data) ? response.data : [] };
    }

    const setting = LIST_SETTINGS[kind.id];
    const response = await fetchZohoSetting(
        moduleApiName ? { ...setting, params: { ...setting.params, module: moduleApiName } } : setting
    );
    if (!response.ok) return { ok: false, status: response.status, error: response.error };
    return { ok: true, status: response.status, data: Array.isArray(response.data) ? response.data : [] };
}

/** Reads one email or inventory template with its content. */
export async function fetchZohoTemplateContent(
    kind: ZohoTemplateKind,
    templateId: string
): Promise<ZohoApiResponse<ZohoTemplate>> {
    if (!kind.hasContent) return { ok: false, status: 0, error: "This kind of template has no content in Zoho CRM." };
    if (!/^[0-9A-Za-z_-]+$/.test(templateId)) return { ok: false, status: 0, error: "Invalid template id." };

    const setting = LIST_SETTINGS[kind.id as "email" | "inventory"];
    const response = await zohoRequest<Record<string, unknown>>(`${kind.path}/${templateId}`);
    if (!response.ok) return { ok: false, status: response.status, error: response.error };
    const template = pickList(response.data, setting.key)[0] as ZohoTemplate | undefined;
    if (!template) return { ok: false, status: response.status, error: "Zoho CRM returned no template." };
    return { ok: true, status: response.status, data: template };
}

export function templateModuleName(template: ZohoTemplate): string {
    const module = template.module;
    if (!module) return "";
    return typeof module === "string" ? module : (module.api_name ?? "");
}

export function templateName(template: ZohoTemplate): string {
    return template.name ?? template.display_name ?? template.file_name ?? template.id ?? "";
}

/** The Zoho Writer document behind a mail merge template */
export function templateWriterDocumentId(template: ZohoTemplate): string | null {
    const id = template.resource_id ?? template.document_id;
    return typeof id === "string" && id ? id : null;
}

/** Reads the merge fields of a mail merge template from Zoho Writer, through the background worker. */
export async function fetchMailMergeFields(template: ZohoTemplate): Promise<ZohoApiResponse<ZohoWriterFields>> {
    const documentId = templateWriterDocumentId(template);
    if (!documentId) return { ok: false, status: 0, error: "This template has no Writer document id." };
    const response = (await messageManager.sendMessage(MessageType.GETWRITERFIELDS, documentId)) as
        ZohoApiResponse<ZohoWriterFields> | undefined;
    return response ?? { ok: false, status: 0, error: "The extension did not answer. Reload the page and try again." };
}
