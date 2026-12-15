import DescriptionIcon from "@mui/icons-material/Description";
import Typography from "@mui/material/Typography";

import { ToolPanelButton } from "~utils/global/.toolPanelButton";

class TemplatesButton extends ToolPanelButton {
    static id = "templates";
    constructor() {
        super("templates", "Templates", () => DescriptionIcon, "100%");
        this.description = (
            <>
                <Typography>
                    <i>Look into the templates of your Zoho CRM organization.</i>
                </Typography>
                <Typography>
                    Lists the email, inventory and mail merge templates, for all modules or one. Email and inventory
                    templates show a preview and their HTML, to copy or download. Every list can be exported as CSV or
                    JSON, and "Export all" downloads all templates with their content in one JSON file.
                </Typography>
            </>
        );
    }
}

export default TemplatesButton;
