// Merge fields of mail merge templates. They are Zoho Writer documents; the CRM only knows their
// name and id, Writer knows the fields. Writer's API answers with the user's Writer session, but not
// to the CRM page (no CORS headers), so the request is made by the background service worker, which
// may call writer.zoho.* through its host permission. Read-only: GET only.

import { getZohoWriterOrigin } from "./environment";
import type { ZohoApiResponse } from "./types";

export interface ZohoWriterMergeField {
    /** Key for merge data, e.g. "First_Name" or "Filiale.Email" for a lookup's field */
    id: string;
    display_name?: string;
    type?: string;
    module?: string;
    groupname?: string;
    [key: string]: any;
}

export interface ZohoWriterFields {
    merge: ZohoWriterMergeField[];
    fill?: unknown[];
    sign?: unknown;
    [key: string]: unknown;
}

/** Runs in the background service worker. `pageUrl` is the URL of the CRM tab that asked. */
export async function fetchWriterFields(
    pageUrl: string | undefined,
    documentId: unknown
): Promise<ZohoApiResponse<ZohoWriterFields>> {
    const origin = getZohoWriterOrigin(pageUrl);
    if (!origin) return { ok: false, status: 0, error: "This tab is not a Zoho CRM page." };
    if (typeof documentId !== "string" || !/^[A-Za-z0-9]+$/.test(documentId)) {
        return { ok: false, status: 0, error: "Invalid Writer document id." };
    }

    try {
        const response = await fetch(`${origin}/writer/api/v1/documents/${documentId}/fields`, {
            method: "GET",
            credentials: "include",
            headers: { Accept: "application/json" }
        });
        const isJson = response.headers.get("content-type")?.includes("json");
        const data = isJson ? await response.json().catch(() => null) : null;

        if (response.status === 401 || (!isJson && response.ok)) {
            // Writer redirects to its login page when there is no Writer session
            return {
                ok: false,
                status: response.status,
                error: `Zoho Writer did not answer with your session. Open ${origin} once in this browser, then reload.`
            };
        }
        if (!response.ok) {
            const error = data?.error ?? data;
            return {
                ok: false,
                status: response.status,
                error: error?.message ?? error?.code ?? `Zoho Writer answered with status ${response.status}.`
            };
        }
        return {
            ok: true,
            status: response.status,
            data: { ...data, merge: Array.isArray(data?.merge) ? data.merge : [] }
        };
    } catch (e) {
        return { ok: false, status: 0, error: e instanceof Error ? e.message : String(e) };
    }
}
