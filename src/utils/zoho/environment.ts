// Everything the extension needs to know about the Zoho CRM data center and org a page belongs to.
// Pure functions, used by the content scripts and the tools.

export interface ZohoEnvironment {
    /** Page origin, e.g. https://crm.zoho.eu */
    origin: string;
    /** Data center suffix, e.g. "com", "eu", "com.au", "ca" */
    domainSuffix: string;
    isSandbox: boolean;
    /** Zoho Accounts server of the data center, e.g. https://accounts.zoho.eu */
    accountsDomain: string;
    /** Path prefix of the CRM web app including an optional org segment, e.g. "/crm/org20012345/" or "/crm/" */
    crmBasePath: string;
}

export interface ZohoRecordLocation {
    /** Module name as it appears in the URL, e.g. "Potentials" for Deals. Resolve it with findModuleForTab. */
    moduleTab: string;
    recordId: string;
}

const HOST_REGEX = /^(crm|crmsandbox)\.(zoho|zohocloud)\.([a-z]+(?:\.[a-z]+)?)$/;

// First path segments after /crm/ that are app routes, not an org segment
const CRM_ROUTES = new Set([
    "tab",
    "settings",
    "home",
    "search",
    "specific",
    "bp",
    "marketplace",
    "dashboards",
    "reports"
]);

export function getZohoEnvironment(url: string | undefined | null): ZohoEnvironment | null {
    if (!url) return null;

    let parsed: URL;
    try {
        parsed = new URL(url);
    } catch {
        return null;
    }
    if (parsed.protocol !== "https:") return null;

    const match = parsed.hostname.match(HOST_REGEX);
    if (!match) return null;

    const [, subdomain, brand, domainSuffix] = match;
    const isSandbox = subdomain === "crmsandbox";

    const segments = parsed.pathname.split("/").filter(Boolean);
    let crmBasePath = "/crm/";
    if (segments[0] === "crm" && segments[1] && !CRM_ROUTES.has(segments[1]) && !segments[1].includes(".")) {
        crmBasePath = `/crm/${segments[1]}/`;
    }

    return {
        origin: parsed.origin,
        domainSuffix,
        isSandbox,
        accountsDomain: `https://accounts.${brand}.${domainSuffix}`,
        crmBasePath
    };
}

/**
 * Zoho Writer of the CRM's data center, e.g. https://writer.zoho.eu for crm.zoho.eu and
 * crmsandbox.zoho.eu. Mail merge templates are Writer documents and only Writer knows their fields.
 */
export function getZohoWriterOrigin(url: string | undefined | null): string | null {
    const env = getZohoEnvironment(url);
    if (!env) return null;
    const brand = new URL(env.origin).hostname.match(HOST_REGEX)?.[2];
    return brand ? `https://writer.${brand}.${env.domainSuffix}` : null;
}

export function isZohoCrmPage(url: string): boolean {
    const env = getZohoEnvironment(url);
    return !!env && new URL(url).pathname.startsWith("/crm/");
}

export function getRecordLocation(url: string): ZohoRecordLocation | null {
    let pathname: string;
    try {
        pathname = new URL(url).pathname;
    } catch {
        return null;
    }
    const match = pathname.match(/\/tab\/([^/]+)\/(\d{6,})(?:\/|$)/);
    if (!match) return null;
    return { moduleTab: decodeURIComponent(match[1]), recordId: match[2] };
}

export function getSetupUrl(env: ZohoEnvironment, setupPath: string): string {
    return `${env.origin}${env.crmBasePath}settings/${setupPath}`;
}
