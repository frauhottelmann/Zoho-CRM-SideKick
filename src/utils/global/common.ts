import { BRIDGE_SUFFIX, Env, EXTENSION_STORAGE_SUFFIX, PROJECT_PREFIX } from "./var";

export function setStyle(_document: Document, stylesheetid: string, style: { [querySelector: string]: string[] }) {
    var styleNode = _document.querySelector<HTMLStyleElement>("#" + stylesheetid);
    if (styleNode == null) {
        styleNode = _document.createElement("style");
        styleNode.id = stylesheetid;
        _document.head.appendChild(styleNode);
    }
    let styleText = "";
    for (var key in style) {
        var value = style[key];
        var styleElementsText = "";
        for (let i = 0; i < value.length; i++) {
            const styleElement = value[i];
            styleElementsText += styleElement + ";";
        }
        styleText += key + "{" + styleElementsText + "}";
    }
    styleNode.innerText = styleText;
}

export function waitForElm<T extends HTMLElement>(
    _document: Document,
    selector: string,
    options: { infiniteWait?: boolean; waitingTime?: number; signal?: AbortSignal } = {}
) {
    return new Promise<T | null>((resolve, reject) => {
        const { infiniteWait = false, waitingTime = 4000, signal } = options;

        if (signal?.aborted) {
            return reject(new DOMException(`waitForElm ${selector} - Aborted when starting`));
        }

        const existing = _document.querySelector<T>(selector);
        if (existing) {
            return resolve(existing);
        }

        let timeout: NodeJS.Timeout;
        const observer = new MutationObserver((mutations) => {
            if (signal?.aborted) {
                observer.disconnect();
                return reject(new DOMException(`waitForElm ${selector} - Aborted after mutation`));
            }
            if (_document.querySelector(selector)) {
                clearTimeout(timeout);
                observer.disconnect();
                resolve(_document.querySelector<T>(selector));
            }
        });

        if (!infiniteWait) {
            timeout = setTimeout(() => {
                debugLog(
                    "SidePanel Tools - waitForElm: the DOM element",
                    selector,
                    "is not found on document",
                    _document
                );
                observer.disconnect();
                resolve(null);
            }, waitingTime);
        }

        signal?.addEventListener("abort", () => {
            clearTimeout(timeout);
            observer.disconnect();
            reject(new DOMException(`waitForElm ${selector} - Aborted with signal event`));
        });

        observer.observe(_document.body, {
            childList: true,
            subtree: true
        });
    });
}

export function waitForElmList<T extends HTMLElement>(selector: string) {
    return new Promise<NodeListOf<T> | null>((resolve) => {
        if (document.querySelectorAll(selector).length > 0) {
            return resolve(document.querySelectorAll<T>(selector));
        }

        const observer = new MutationObserver((mutations) => {
            if (document.querySelectorAll(selector).length > 0) {
                resolve(document.querySelectorAll<T>(selector));
                observer.disconnect();
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    });
}

// export function GetData(id: string): string {
//     var data = document.getElementById(id);
//     return data?.getAttribute("data") ?? '';
// }

export function GetExtensionId(): string {
    const extensionId = document.documentElement.getAttribute(PROJECT_PREFIX + EXTENSION_STORAGE_SUFFIX);
    return extensionId;
}

// export function GetUrl(url: string): string {
//     var extensionUrl = GetData("extensionUrl");
//     return extensionUrl + url;
// }

export function formatId(guid: string) {
    return guid?.replace("{", "").replace("}", "");
}

export function getDifferenceInArrays<T>(a: T[], b: T[]): T[] {
    return [
        ...a.filter((element) => {
            return !b.includes(element);
        }),
        ...b.filter((element) => {
            return !a.includes(element);
        })
    ];
}

export function isArraysEquals<T>(a: T[], b: T[]): boolean {
    return getDifferenceInArrays(a, b).length === 0;
}

export function isObjectEquals(object1: any, object2: any) {
    const keys1 = Object.keys(object1);
    const keys2 = Object.keys(object2);

    if (keys1.length !== keys2.length) {
        return false;
    }

    for (const key of keys1) {
        const val1 = object1[key];
        const val2 = object2[key];
        const areObjects = isObject(val1) && isObject(val2);
        if ((areObjects && !isObjectEquals(val1, val2)) || (!areObjects && val1 !== val2)) {
            return false;
        }
    }

    return true;
}

export function isObject(object: any) {
    return object != null && typeof object === "object";
}

export function capitalizeFirstLetter(str: string) {
    if (!str) return "";

    var firstCodeUnit = str[0];

    if (firstCodeUnit < "\uD800" || firstCodeUnit > "\uDFFF") {
        return str[0].toUpperCase() + str.slice(1);
    }

    return str.slice(0, 2).toUpperCase() + str.slice(2);
}

export const groupBy = function (xs: any[], key: string): { [key: string]: any[] } {
    return xs.reduce(function (rv, x) {
        (rv[x[key]] = rv[x[key]] || []).push(x);
        return rv;
    }, {});
};

export function debugLog(...args: any[]) {
    if (Env.DEBUG) {
        console.debug(...args);
    }
}
export function debugError(...args: any[]) {
    if (Env.DEBUG) {
        console.error(...args);
    }
}

export function yieldToMain() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}

export const noOperation = () => {
    return "" as any;
};

export type StringKeys<T> = {
    [K in keyof T]: T[K] extends string ? K : never;
}[keyof T];

export function getBridgeEventName(toolId: string) {
    return `${toolId}:${BRIDGE_SUFFIX}`;
}

/** Fired by the side panel right before it removes a tool's container from the page. */
export function getCloseEventName(toolId: string) {
    return `${toolId}:close`;
}

/** Saves `data` as a pretty-printed JSON file through the browser's download dialog. */
export function downloadJsonFile(data: unknown, fileName: string) {
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), fileName);
}

/** Saves a file through the browser's download dialog. */
export function downloadBlob(file: Blob, fileName: string) {
    const url = URL.createObjectURL(file);
    const element = document.createElement("a");
    element.href = url;
    element.download = fileName;
    document.body.appendChild(element); // Required for this to work in Firefox
    element.click();
    element.remove();
    // Firefox starts the download asynchronously, so the URL must outlive the click
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
