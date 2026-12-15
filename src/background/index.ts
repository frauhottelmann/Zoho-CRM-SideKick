import { getExtensionConfiguration, setExtensionConfiguration } from "~processes/setConfiguration/background";
import { MessageType } from "~utils/types/Message";
import { fetchWriterFields } from "~utils/zoho/writer";

chrome.runtime.onMessage.addListener(messagesStation);

function messagesStation(
    message: { type: string; data: any },
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: any) => void
) {
    switch (message.type) {
        case MessageType.REFRESHBYPASSCACHE:
            if (sender.tab?.id) {
                chrome.tabs.reload(sender.tab.id, { bypassCache: true });
            }
            return false;
        case MessageType.GETCURRENTTABID:
            sendResponse(sender.tab?.id);
            return true;

        case MessageType.SETCONFIGURATION:
            setExtensionConfiguration(message.data);
            return false;
        case MessageType.GETCONFIGURATION:
            getExtensionConfiguration(message.data).then(sendResponse);
            return true;

        case MessageType.GETWRITERFIELDS:
            // The Writer host comes from the tab that asks, not from the message, so a page can only
            // reach the Writer of its own CRM data center
            fetchWriterFields(sender.tab?.url ?? sender.url, message.data).then(sendResponse);
            return true;

        case MessageType.OPENOPTIONS:
            chrome.action.openPopup();
            return false;

        default:
            break;
    }

    return false;
}
