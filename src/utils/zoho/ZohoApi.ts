// Page-side access to Zoho CRM. The tools run inside the Zoho CRM tab, so requests go to the CRM's own
// API endpoints on the same origin and use the session the user is already logged in with: no OAuth
// client, no extra login, and every tab works with the org it shows.

import { useCallback, useEffect, useRef, useState } from "react";

import { getZohoEnvironment } from "./environment";
import type { ZohoSettingDefinition } from "./settings";
import type { ZohoApiRequest, ZohoApiResponse, ZohoField, ZohoLayout, ZohoModule, ZohoRelatedList } from "./types";

// API versions the web app serves on its own origin, newest first. The first one that answers is kept.
const API_VERSIONS = ["v8", "v7", "v6", "v2.2"];
let workingVersion: string | null = null;

function getCookie(pattern: RegExp): string | null {
    for (const cookie of document.cookie.split(";")) {
        const [name, ...value] = cookie.trim().split("=");
        if (pattern.test(name)) return decodeURIComponent(value.join("="));
    }
    return null;
}

function getSessionHeaders(): Record<string, string> {
    const headers: Record<string, string> = { Accept: "application/json" };

    // Zoho protects its endpoints with a CSRF token stored in a cookie and echoed in this header
    const csrfToken = getCookie(/^CSRF_TOKEN$/i) ?? getCookie(/csrf/i);
    if (csrfToken) headers["X-ZCSRF-TOKEN"] = `crmcsrfparam=${csrfToken}`;

    // Users who belong to several orgs: target the org shown in this tab
    const orgId = (window as any).crmZgid ?? window.location.pathname.match(/^\/crm\/org(\d+)\//)?.[1];
    if (orgId) headers["X-CRM-ORG"] = String(orgId);

    return headers;
}

async function fetchVersion<T>(
    version: string,
    request: ZohoApiRequest,
    tryNext = !workingVersion
): Promise<ZohoApiResponse<T> | null> {
    const url = new URL(`${window.location.origin}/crm/${version}/${request.path}`);
    Object.entries(request.params ?? {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    });

    const response = await fetch(url.toString(), {
        method: "GET",
        credentials: "include",
        headers: getSessionHeaders()
    });

    // This version is not served here: let the caller try the next one
    if (response.status === 404 && tryNext) return null;
    if (response.status === 204) return { ok: true, status: 204, data: null as T };
    if (response.status === 401) {
        return { ok: false, status: 401, error: "The Zoho session expired. Reload the page and log in again." };
    }

    const isJson = response.headers.get("content-type")?.includes("json");
    const data = isJson ? await response.json().catch(() => null) : null;
    if (!isJson && tryNext) return null;

    if (!response.ok) {
        return {
            ok: false,
            status: response.status,
            data,
            error: data?.message ?? data?.code ?? `Request failed with status ${response.status}.`
        };
    }
    return { ok: true, status: response.status, data };
}

export async function zohoRequest<T = any>(
    path: string,
    params?: ZohoApiRequest["params"]
): Promise<ZohoApiResponse<T>> {
    if (!getZohoEnvironment(window.location.href)) {
        return { ok: false, status: 0, error: "This tab is not a Zoho CRM page." };
    }
    if (!path || /[:?#]|\.\./.test(path) || path.startsWith("/")) {
        return { ok: false, status: 0, error: "Invalid API path." };
    }

    try {
        for (const version of workingVersion ? [workingVersion] : API_VERSIONS) {
            const response = await fetchVersion<T>(version, { path, params });
            if (response) {
                if (response.ok) workingVersion = version;
                return response;
            }
        }
        return { ok: false, status: 0, error: "Zoho CRM did not answer on any known API version." };
    } catch (e) {
        return { ok: false, status: 0, error: e instanceof Error ? e.message : String(e) };
    }
}

/**
 * Like zohoRequest, but tries every API version for this one request, even when another version is
 * already known to work. For undocumented endpoints that only some versions serve (mail merge
 * templates). The version that answers is not remembered for other requests.
 */
export async function zohoRequestAnyVersion<T = any>(
    path: string,
    params?: ZohoApiRequest["params"]
): Promise<ZohoApiResponse<T>> {
    if (!getZohoEnvironment(window.location.href)) {
        return { ok: false, status: 0, error: "This tab is not a Zoho CRM page." };
    }
    if (!path || /[:?#]|\.\./.test(path) || path.startsWith("/")) {
        return { ok: false, status: 0, error: "Invalid API path." };
    }

    try {
        for (const [index, version] of API_VERSIONS.entries()) {
            const response = await fetchVersion<T>(version, { path, params }, index < API_VERSIONS.length - 1);
            if (response) return response;
        }
        return { ok: false, status: 404, error: "Zoho CRM did not answer on any known API version." };
    } catch (e) {
        return { ok: false, status: 0, error: e instanceof Error ? e.message : String(e) };
    }
}

// Metadata rarely changes while a page is open, so successful answers are cached per tool bundle
const cache = new Map<string, Promise<ZohoApiResponse>>();

function cachedRequest<T>(path: string, params?: ZohoApiRequest["params"]): Promise<ZohoApiResponse<T>> {
    const key = path + JSON.stringify(params ?? {});
    const existing = cache.get(key);
    if (existing) return existing as Promise<ZohoApiResponse<T>>;

    const request = zohoRequest<T>(path, params).then((response) => {
        if (!response.ok) cache.delete(key);
        return response;
    });
    cache.set(key, request);
    return request;
}

export function clearZohoCache() {
    cache.clear();
}

export interface ZohoQueryState<T> {
    data: T | null;
    loading: boolean;
    error: string | null;
    reload: () => void;
}

/**
 * Runs `load` whenever `key` changes and keeps its result. A null key means "nothing to load".
 * `reload` clears the request cache first, so the next load asks Zoho again.
 */
export function useZohoLoader<T>(key: string | null, load: () => Promise<ZohoApiResponse<T>>): ZohoQueryState<T> {
    const [reloadCount, setReloadCount] = useState(0);
    const [result, setResult] = useState<{ requestKey: string; data: T | null; error: string | null } | null>(null);
    const requestKey = key === null ? null : `${key}#${reloadCount}`;

    const loadRef = useRef(load);
    useEffect(() => {
        loadRef.current = load;
    });

    useEffect(() => {
        if (requestKey === null) return;
        let cancelled = false;
        loadRef.current().then((response) => {
            if (cancelled) return;
            setResult({
                requestKey,
                data: response.ok ? (response.data ?? null) : null,
                error: response.ok ? null : (response.error ?? "Unknown error.")
            });
        });
        return () => {
            cancelled = true;
        };
    }, [requestKey]);

    const reload = useCallback(() => {
        clearZohoCache();
        setReloadCount((count) => count + 1);
    }, []);

    // While a new key loads, the previous data stays visible (as before), the error does not
    const current = result?.requestKey === requestKey ? result : null;
    return {
        data: requestKey === null ? null : ((current ?? result)?.data ?? null),
        loading: requestKey !== null && !current,
        error: current?.error ?? null,
        reload
    };
}

/** Runs a cached GET request whenever `path` changes. A null path means "nothing to load". */
export function useZohoQuery<T, R = any>(
    path: string | null,
    params: ZohoApiRequest["params"] | undefined,
    select: (data: R) => T
): ZohoQueryState<T> {
    const key = path === null ? null : path + JSON.stringify(params ?? {});
    return useZohoLoader<T>(key, () =>
        cachedRequest<R>(path!, params).then((response): ZohoApiResponse<T> =>
            response.ok
                ? { ok: true, status: response.status, data: response.data ? select(response.data) : undefined }
                : { ok: false, status: response.status, error: response.error }
        )
    );
}

// Upper bound for paged settings, so a misbehaving endpoint can't loop forever (50 x 200 entries)
const MAX_PAGES = 50;

/**
 * Loads one setup area completely: follows the pages of paged endpoints and returns the content of the
 * response key, i.e. the list (or object) Zoho returns, without the paging info. An empty answer (204)
 * becomes an empty list.
 */
export async function fetchZohoSetting(
    setting: ZohoSettingDefinition,
    moduleApiName?: string | null
): Promise<ZohoApiResponse<unknown>> {
    if (setting.needsModule && !moduleApiName) {
        return { ok: false, status: 0, error: "Select a module first." };
    }
    const baseParams = { ...setting.params, ...(setting.needsModule ? { module: moduleApiName } : {}) };

    if (!setting.paginated) {
        const response = await cachedRequest<Record<string, unknown>>(setting.path, baseParams);
        if (!response.ok) return response;
        return { ok: true, status: response.status, data: response.data?.[setting.key] ?? [] };
    }

    return fetchZohoPages(setting.path, baseParams, setting.key, setting.perPage);
}

function firstId(items: unknown[]): unknown {
    const first = items[0] as Record<string, unknown> | undefined;
    return first && typeof first === "object" ? (first.id ?? JSON.stringify(first)) : first;
}

/**
 * Reads every page of a paged list and returns the content of `key`. Zoho signals more pages with
 * info.more_records, but not every endpoint sends info (mail merge templates, some settings), so a
 * full page without info is taken as "there may be more" too. An endpoint that ignores the page
 * parameter answers with the first page again; that ends the loop instead of repeating the entries.
 */
export async function fetchZohoPages(
    path: string,
    baseParams: ZohoApiRequest["params"],
    key: string,
    perPage = 200,
    request: (path: string, params: ZohoApiRequest["params"]) => Promise<ZohoApiResponse<any>> = cachedRequest
): Promise<ZohoApiResponse<unknown>> {
    const items: unknown[] = [];
    let pageToken: string | undefined;
    let previousFirstId: unknown;
    for (let page = 1; page <= MAX_PAGES; page++) {
        const params = { ...baseParams, per_page: perPage, ...(pageToken ? { page_token: pageToken } : { page }) };
        const response = await request(path, params);
        if (!response.ok) return response;

        const chunk = response.data?.[key];
        if (chunk !== undefined && chunk !== null && !Array.isArray(chunk)) {
            return { ok: true, status: response.status, data: chunk };
        }
        if (!Array.isArray(chunk) || chunk.length === 0) break;
        if (page > 1 && firstId(chunk) === previousFirstId) break;
        previousFirstId = firstId(chunk);
        items.push(...chunk);

        const info = response.data?.info;
        const more =
            typeof info?.more_records === "boolean" ? info.more_records : chunk.length >= (info?.per_page ?? perPage);
        if (!more) break;
        pageToken = info?.next_page_token ?? undefined;
    }
    return { ok: true, status: 200, data: items };
}

export function useZohoSetting(setting: ZohoSettingDefinition | null, moduleApiName: string | null) {
    const ready = setting && (!setting.needsModule || moduleApiName);
    const key = ready ? `${setting.id}:${setting.needsModule ? moduleApiName : ""}` : null;
    return useZohoLoader<unknown>(key, () => fetchZohoSetting(setting!, moduleApiName));
}

export function useZohoModules() {
    return useZohoQuery<ZohoModule[], { modules: ZohoModule[] }>("settings/modules", undefined, (data) =>
        (data.modules ?? []).filter((module) => module.api_supported)
    );
}

export function useZohoFields(moduleApiName: string | null) {
    return useZohoQuery<ZohoField[], { fields: ZohoField[] }>(
        moduleApiName ? "settings/fields" : null,
        { module: moduleApiName },
        (data) => data.fields ?? []
    );
}

export function useZohoLayouts(moduleApiName: string | null) {
    return useZohoQuery<ZohoLayout[], { layouts: ZohoLayout[] }>(
        moduleApiName ? "settings/layouts" : null,
        { module: moduleApiName },
        (data) => data.layouts ?? []
    );
}

export function useZohoRelatedLists(moduleApiName: string | null) {
    return useZohoQuery<ZohoRelatedList[], { related_lists: ZohoRelatedList[] }>(
        moduleApiName ? "settings/related_lists" : null,
        { module: moduleApiName },
        (data) => data.related_lists ?? []
    );
}

export function useZohoRecord(moduleApiName: string | null, recordId: string | null) {
    return useZohoQuery<Record<string, any>, { data: Record<string, any>[] }>(
        moduleApiName && recordId ? `${encodeURIComponent(moduleApiName)}/${recordId}` : null,
        undefined,
        (data) => data.data?.[0] ?? null
    );
}

export interface ZohoFunctionCode {
    /** "text" for Deluge (a single .ds file), "zip" for Java, Node.js and Python projects */
    kind: "text" | "zip";
    text?: string;
    blob: Blob;
    fileName?: string;
}

/**
 * Downloads the source code of a function. Unlike the other endpoints this one answers with a file,
 * not JSON, and it only exists from API v8 on, so it doesn't go through the version fallback.
 */
export async function fetchZohoFunctionCode(
    functionId: string,
    version?: "draft"
): Promise<ZohoApiResponse<ZohoFunctionCode>> {
    if (!getZohoEnvironment(window.location.href)) {
        return { ok: false, status: 0, error: "This tab is not a Zoho CRM page." };
    }
    if (!/^[A-Za-z0-9_-]+$/.test(functionId)) {
        return { ok: false, status: 0, error: "Invalid function id." };
    }

    const url = new URL(`${window.location.origin}/crm/v8/settings/functions/${functionId}/code`);
    if (version) url.searchParams.set("version", version);

    try {
        const response = await fetch(url.toString(), {
            method: "GET",
            credentials: "include",
            headers: { ...getSessionHeaders(), Accept: "*/*" }
        });
        const contentType = response.headers.get("content-type") ?? "";

        if (!response.ok) {
            if (response.status === 401) {
                return { ok: false, status: 401, error: "The Zoho session expired. Reload the page and log in again." };
            }
            const data = contentType.includes("json") ? await response.json().catch(() => null) : null;
            return {
                ok: false,
                status: response.status,
                error: data?.message ?? data?.code ?? `Request failed with status ${response.status}.`
            };
        }

        const blob = await response.blob();
        const fileName = response.headers
            .get("content-disposition")
            ?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)?.[1];
        // ZIP files start with "PK"; the content type alone isn't reliable for downloads
        const magic = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
        const isZip = contentType.includes("zip") || (magic[0] === 0x50 && magic[1] === 0x4b);

        return {
            ok: true,
            status: response.status,
            data: {
                kind: isZip ? "zip" : "text",
                text: isZip ? undefined : await blob.text(),
                blob,
                fileName: fileName ? decodeURIComponent(fileName) : undefined
            }
        };
    } catch (e) {
        return { ok: false, status: 0, error: e instanceof Error ? e.message : String(e) };
    }
}
