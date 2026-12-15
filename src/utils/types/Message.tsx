export enum MessageType {
    GETCURRENTTABID = "GetCurrentTabId",
    REFRESHBYPASSCACHE = "RefreshBypassCache",

    SETCONFIGURATION = "setConfiguration",
    GETCONFIGURATION = "getConfiguration",

    OPENOPTIONS = "OpenOptions",

    /** Reads the merge fields of a Zoho Writer document (a mail merge template). data: the document id */
    GETWRITERFIELDS = "GetWriterFields"
}
