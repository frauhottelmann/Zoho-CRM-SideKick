// The Zoho CRM setup areas the metadata browser can read, besides the modules. Every entry is a GET
// endpoint of the CRM API v8 (paths, parameters and response keys as in Zoho's OpenAPI specification,
// https://github.com/zoho/crm-oas/tree/main/v8.0). Some exist only in certain editions or when the
// feature is enabled; those answer with an error that the browser shows as it is.

import type { ZohoApiRequest } from "./types";

export type ZohoSettingGroup = "Organization" | "Users & access" | "Automation" | "Customization" | "Templates";

export interface ZohoSettingDefinition {
    /** Stable id, used for file names and as key in the combined export */
    id: string;
    label: string;
    group: ZohoSettingGroup;
    /** Path relative to /crm/<version>/ */
    path: string;
    params?: ZohoApiRequest["params"];
    /** Key of the response object that holds the data */
    key: string;
    /** The endpoint pages its results with page/per_page and info.more_records */
    paginated?: boolean;
    perPage?: number;
    /** The endpoint answers per module only: the browser asks for a module first */
    needsModule?: boolean;
}

export const ZOHO_SETTINGS: ZohoSettingDefinition[] = [
    // Organization
    { id: "org", label: "Organization", group: "Organization", path: "org", key: "org" },
    { id: "currencies", label: "Currencies", group: "Organization", path: "org/currencies", key: "currencies" },
    {
        id: "fiscal_year",
        label: "Fiscal year",
        group: "Organization",
        path: "settings/fiscal_year",
        key: "fiscal_year"
    },
    {
        id: "business_hours",
        label: "Business hours",
        group: "Organization",
        path: "settings/business_hours",
        key: "business_hours"
    },
    {
        id: "shift_hours",
        label: "Shift hours",
        group: "Organization",
        path: "settings/business_hours/shift_hours",
        key: "shift_hours"
    },
    {
        id: "holidays",
        label: "Holidays",
        group: "Organization",
        path: "settings/holidays",
        key: "holidays",
        paginated: true
    },
    {
        id: "from_addresses",
        label: "From addresses",
        group: "Organization",
        path: "settings/emails/actions/from_addresses",
        key: "from_addresses"
    },

    // Users & access
    {
        id: "users",
        label: "Users",
        group: "Users & access",
        path: "users",
        params: { type: "AllUsers" },
        key: "users",
        paginated: true
    },
    { id: "roles", label: "Roles", group: "Users & access", path: "settings/roles", key: "roles" },
    {
        id: "profiles",
        label: "Profiles",
        group: "Users & access",
        path: "settings/profiles",
        key: "profiles",
        paginated: true
    },
    {
        id: "user_groups",
        label: "User groups",
        group: "Users & access",
        path: "settings/user_groups",
        key: "user_groups",
        paginated: true
    },
    {
        id: "territories",
        label: "Territories",
        group: "Users & access",
        path: "settings/territories",
        key: "territories",
        paginated: true
    },
    {
        id: "data_sharing",
        label: "Data sharing rules",
        group: "Users & access",
        path: "settings/data_sharing",
        key: "data_sharing"
    },

    // Automation
    {
        id: "workflow_rules",
        label: "Workflow rules",
        group: "Automation",
        path: "settings/automation/workflow_rules",
        key: "workflow_rules",
        paginated: true
    },
    {
        id: "field_updates",
        label: "Field updates",
        group: "Automation",
        path: "settings/automation/field_updates",
        key: "field_updates",
        paginated: true
    },
    {
        id: "email_notifications",
        label: "Email notifications",
        group: "Automation",
        path: "settings/automation/email_notifications",
        key: "email_notifications",
        paginated: true
    },
    {
        id: "tasks",
        label: "Task actions",
        group: "Automation",
        path: "settings/automation/tasks",
        key: "tasks",
        paginated: true
    },
    {
        id: "webhooks",
        label: "Webhooks",
        group: "Automation",
        path: "settings/automation/webhooks",
        key: "webhooks",
        paginated: true
    },
    {
        id: "functions",
        label: "Functions (without code)",
        group: "Automation",
        path: "settings/functions",
        key: "functions",
        paginated: true
    },
    {
        id: "assignment_rules",
        label: "Assignment rules",
        group: "Automation",
        path: "settings/automation/assignment_rules",
        key: "assignment_rules"
    },
    {
        id: "scoring_rules",
        label: "Scoring rules",
        group: "Automation",
        path: "settings/automation/scoring_rules",
        key: "scoring_rules",
        paginated: true
    },
    {
        id: "approval_process",
        label: "Approval processes",
        group: "Automation",
        path: "settings/approval_process",
        key: "approval_process",
        paginated: true
    },
    {
        id: "blueprints",
        label: "Blueprints",
        group: "Automation",
        path: "settings/blueprints",
        key: "blueprints",
        paginated: true
    },
    {
        id: "cadences",
        label: "Cadences",
        group: "Automation",
        path: "settings/automation/cadences",
        key: "cadences",
        paginated: true
    },

    // Customization
    { id: "variables", label: "Variables", group: "Customization", path: "settings/variables", key: "variables" },
    {
        id: "variable_groups",
        label: "Variable groups",
        group: "Customization",
        path: "settings/variable_groups",
        key: "variable_groups"
    },
    {
        id: "global_picklists",
        label: "Global picklists",
        group: "Customization",
        path: "settings/global_picklists",
        key: "global_picklists"
    },
    { id: "wizards", label: "Wizards", group: "Customization", path: "settings/wizards", key: "wizards" },
    { id: "webforms", label: "Web forms", group: "Customization", path: "settings/webforms", key: "webforms" },
    { id: "kiosks", label: "Kiosks", group: "Customization", path: "settings/kiosks", key: "kiosks" },
    { id: "portals", label: "Portals", group: "Customization", path: "settings/portals", key: "portals" },
    {
        id: "custom_views",
        label: "Custom views",
        group: "Customization",
        path: "settings/custom_views",
        key: "custom_views",
        paginated: true,
        needsModule: true
    },
    {
        id: "tags",
        label: "Tags",
        group: "Customization",
        path: "settings/tags",
        key: "tags",
        needsModule: true
    },
    {
        id: "duplicate_check_preference",
        label: "Duplicate check preference",
        group: "Customization",
        path: "settings/duplicate_check_preference",
        key: "duplicate_check_preference",
        needsModule: true
    },
    {
        id: "record_locking_configurations",
        label: "Record locking",
        group: "Customization",
        path: "settings/record_locking_configurations",
        key: "record_locking_configurations",
        needsModule: true
    },

    // Templates
    {
        id: "email_templates",
        label: "Email templates",
        group: "Templates",
        path: "settings/email_templates",
        key: "email_templates",
        paginated: true
    },
    {
        id: "inventory_templates",
        label: "Inventory templates",
        group: "Templates",
        path: "settings/inventory_templates",
        key: "inventory_templates",
        paginated: true
    }
];
