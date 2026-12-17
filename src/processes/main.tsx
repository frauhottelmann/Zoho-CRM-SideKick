import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import BugReportIcon from "@mui/icons-material/BugReport";
import CloseIcon from "@mui/icons-material/Close";
import ExtensionIcon from "@mui/icons-material/Extension";
import GitHubIcon from "@mui/icons-material/GitHub";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import { StyledEngineProvider } from "@mui/material/styles";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { SnackbarProvider, useSnackbar } from "notistack";
import React, { useCallback, useEffect, useMemo, useState } from "react";

import { type StorageConfiguration } from "~/utils/types/StorageConfiguration";
import { WandMainIcon } from "~icons/WandMainIcon";
import type { ToolPanelButton } from "~utils/global/.toolPanelButton";

import packageJson from "../../package.json";
import BlackWhiteIconButton from "../utils/components/BlackWhiteIconButton";
import DetailsSnackbar from "../utils/components/DetailsSnackbar";
import OpenOptionsButton from "../utils/components/OpenOptionsButton";
import PanelDrawerItem from "../utils/components/PanelDrawer/PanelDrawerItem";
import { debugLog, getBridgeEventName, isArraysEquals, setStyle } from "../utils/global/common";
import MessageManager from "../utils/global/MessageManager";
import SpDevToolsContextProvider, { useSpDevTools } from "../utils/global/spContext";
import { SidekickThemeProvider } from "../utils/global/theme";
import {
    APPLICATION_NAME,
    MAIN_MENU_ID,
    PROJECT_PREFIX,
    STORAGE_ForegroundPanes,
    STORAGE_ListName
} from "../utils/global/var";
import { MessageType } from "../utils/types/Message";
import { setFitOverlaysActive } from "../utils/zoho/fitOverlays";
import { useZohoHeaderHeight } from "../utils/zoho/useZohoHeaderHeight";
import { defaultToolList, getToolButton } from "./buttonList";

// Zoho's own stylesheets set `overflow: hidden !important` on the body on some pages, e.g. with
// `body.builder_page_body` in the layout editor. That beats a plain `body` selector, turns the body into a
// scroll container, and Zoho then scrolls it while a section is dragged, so the page moves up and its fixed
// bottom bar ends up in the middle of the window. The never-matching id raises the specificity above Zoho's.
const PAGE_HTML_SELECTOR = "html:not(#zoho-sidekick-none)";
const PAGE_BODY_SELECTOR = `${PAGE_HTML_SELECTOR} > body:not(#zoho-sidekick-none)`;

// The page itself never needs to scroll while it is narrowed: Zoho scrolls its inner containers.
// Covers browsers or Zoho rules where the body still becomes a scroll container despite the clip.
function resetPageScroll() {
    for (const element of [document.scrollingElement, document.body]) {
        if (element && (element.scrollTop !== 0 || element.scrollLeft !== 0)) {
            element.scrollTop = 0;
            element.scrollLeft = 0;
        }
    }
}

export const MainScreen: React.FunctionComponent = () => {
    return (
        // <React.StrictMode>
        <StyledEngineProvider injectFirst>
            <SidekickThemeProvider>
                <SnackbarProvider
                    dense
                    maxSnack={5}
                    Components={{
                        detailsFile: DetailsSnackbar
                    }}>
                    <SpDevToolsContextProvider>
                        <MainScreenCustomPanel />
                    </SpDevToolsContextProvider>
                </SnackbarProvider>
            </SidekickThemeProvider>
        </StyledEngineProvider>
        // </React.StrictMode>
    );
};

const DRAWER_BUTTON_CONTAINER_WIDTH = 47;
const MAIN_MENU_WIDTH = 322;

const MainScreenCustomPanel: React.FunctionComponent = () => {
    const [isMainDrawerOpened, setIsMainDrawerOpened] = useState<boolean>(true);
    const zohoHeaderHeight = useZohoHeaderHeight(DRAWER_BUTTON_CONTAINER_WIDTH);

    const [panelOpenedId, setPanelOpenedId] = useState<string | null>(null);

    const [processesList, setProcessesList] = useState<StorageConfiguration[]>([]);
    const [openedProcesses, setOpenedProcesses] = useState<{
        [processId: string]: ToolPanelButton;
    }>({});
    const [openedProcessesBadge, setOpenedProcessesBadge] = useState<{
        [processId: string]: React.ReactNode | null;
    }>({});

    const [isForegroundPanes, setIsForegroundPanes] = useState<boolean>(false);

    useEffect(() => {
        MessageManager.sendMessage(MessageType.GETCONFIGURATION, {
            key: STORAGE_ListName
        }).then(function (response: StorageConfiguration[]) {
            if (
                response &&
                isArraysEquals(
                    response.map((t) => t.id),
                    defaultToolList.map((t) => t.id)
                )
            ) {
                setProcessesList(response);
                return;
            } else {
                MessageManager.sendMessage(MessageType.SETCONFIGURATION, {
                    key: STORAGE_ListName,
                    configurations: defaultToolList
                });
                setProcessesList(defaultToolList);
            }
        });

        MessageManager.sendMessage(MessageType.GETCONFIGURATION, {
            key: STORAGE_ForegroundPanes
        }).then(function (response: boolean | null) {
            setIsForegroundPanes(response ?? false);
        });
    }, []);

    useEffect(() => {
        const setPageStyle = async () => {
            let drawerButtonWidth = isMainDrawerOpened ? DRAWER_BUTTON_CONTAINER_WIDTH : 0;

            let panelWidth = 0;
            if (!isForegroundPanes && panelOpenedId !== null && isMainDrawerOpened) {
                if (panelOpenedId !== MAIN_MENU_ID && openedProcesses[panelOpenedId].widthNumber > 0) {
                    panelWidth = openedProcesses[panelOpenedId].widthNumber;
                } else {
                    panelWidth = MAIN_MENU_WIDTH;
                }
            }
            const reservedWidth = drawerButtonWidth + panelWidth;
            // Make room for the side bar and the opened panel next to the Zoho CRM page. Zoho centers the body
            // with auto margins, so pin it to the left or the freed space ends up split on both sides.
            // Zoho also places fixed elements (help panel, bottom bar, dialogs) against the viewport, which
            // ignores the body width. A transform makes the body their containing block, so they end at the
            // left edge of the side panel too. The side panel itself is mounted outside the body.
            setStyle(
                document,
                "resizezohomainscreen",
                reservedWidth > 0
                    ? {
                          // Zoho keeps hidden fixed elements below the window (e.g. the chatbot at top: 1208px).
                          // Inside the transformed body they would extend the page and make it scroll past its end,
                          // so the body clips them like the window did and the document itself does not scroll.
                          [PAGE_HTML_SELECTOR]: ["overflow: hidden !important"],
                          [PAGE_BODY_SELECTOR]: [
                              `width: calc(100% - ${reservedWidth}px) !important`,
                              "height: 100vh !important",
                              "margin-left: 0 !important",
                              "margin-right: 0 !important",
                              "transform: translateX(0) !important",
                              "overflow: clip !important"
                          ]
                      }
                    : {}
            );
            if (reservedWidth > 0) {
                // Undo a scroll that happened before the page was clipped
                resetPageScroll();
                document.body.addEventListener("scroll", resetPageScroll, { passive: true });
            } else {
                document.body.removeEventListener("scroll", resetPageScroll);
            }
            // Let Zoho recalculate layouts that depend on the available width
            window.dispatchEvent(new Event("resize"));
            // Zoho positions its modals and side sheets from the window width, which the body width does not change
            setFitOverlaysActive(reservedWidth > 0);
        };

        setPageStyle();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [panelOpenedId, isForegroundPanes, isMainDrawerOpened]);

    useEffect(() => {
        if (panelOpenedId && openedProcesses[panelOpenedId] && !openedProcesses[panelOpenedId].isPanelProcess) {
            openedProcesses[panelOpenedId].execute();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [panelOpenedId]);

    useEffect(() => {
        processesList
            .filter((processid) => processid.startOnLoad)
            .sort((processA, processB) => processA.startOnPosition! - processB.startOnPosition!)
            .forEach((processid, index) => {
                const process = getToolButton(processid.id);
                if (!process) return;
                setOpenedProcesses((prev) => ({
                    ...prev,
                    [process.prefixedId]: process
                }));
                setOpenedProcessesBadge((prevBadge) => ({
                    ...prevBadge,
                    [process.prefixedId]: null
                }));
                if (processid.expand) {
                    setPanelOpenedId(process.prefixedId);
                }
            });
    }, [processesList]);

    const togglePanelDrawer = (processid: string) => {
        setPanelOpenedId((prev) => (prev !== processid ? processid : null));
    };

    const openProcess = useCallback((process: ToolPanelButton) => {
        setOpenedProcesses((prev) => {
            const alreadyOpenedProcess: ToolPanelButton | undefined = prev[process.prefixedId];
            if (!alreadyOpenedProcess) {
                togglePanelDrawer(process.prefixedId);
                setOpenedProcessesBadge((prevBadge) => ({
                    ...prevBadge,
                    [process.prefixedId]: null
                }));
                return { ...prev, [process.prefixedId]: process };
            }
            togglePanelDrawer(alreadyOpenedProcess.prefixedId);
            return prev;
        });
    }, []);

    // The X only collapses a tool's panel. Its icon stays in the toolbar and the tool keeps its state; which
    // tools the toolbar shows is set in the Configuration Manager.
    const closeProcess = useCallback((processId: string) => {
        setPanelOpenedId((prev) => (prev === processId ? null : prev));
    }, []);

    const toolsButton = useMemo(
        () =>
            processesList
                ?.filter((process) => !process.hidden)
                .map((process, index) => {
                    const toolButton = getToolButton(process.id);
                    if (!toolButton) return null;
                    if (toolButton.openable) {
                        return toolButton.getOpeningButton(openProcess);
                    } else {
                        return toolButton.getFunctionButton();
                    }
                }),
        [processesList, openProcess]
    );

    const onDragEnd = (result: DropResult) => {
        if (!result.destination) {
            return;
        }

        if (
            result.destination.index === result.source.index &&
            result.destination.droppableId === result.source.droppableId
        ) {
            return;
        }

        setOpenedProcesses((previousProcessList) => {
            const processIdList = Object.keys(previousProcessList);
            const originalProcessIndex = result.source!.index;
            const futureProcessIndex = result.destination!.index;

            const removedKey = processIdList.splice(originalProcessIndex, 1);
            processIdList.splice(futureProcessIndex, 0, ...removedKey);

            return processIdList.reduce<typeof previousProcessList>((obj, key) => {
                obj[key] = previousProcessList[key];
                return obj;
            }, {});
        });
    };

    return (
        <>
            <Drawer
                open={isMainDrawerOpened}
                anchor={"right"}
                hideBackdrop
                sx={{
                    width: DRAWER_BUTTON_CONTAINER_WIDTH,
                    flexShrink: 0
                }}
                PaperProps={{
                    sx: {
                        width: DRAWER_BUTTON_CONTAINER_WIDTH,
                        bgcolor: "background.paper"
                        // backgroundColor: "rgb(246,247,248)"
                    }
                }}
                variant="persistent">
                <Stack direction="column" justifyContent="space-between" height="100%" pb={6}>
                    <Stack direction="column">
                        <Tooltip
                            title={<Typography variant="h6">{APPLICATION_NAME}</Typography>}
                            placement="left"
                            disableInteractive>
                            <Button
                                key={`${MAIN_MENU_ID}-processButton`}
                                onClick={() => togglePanelDrawer(MAIN_MENU_ID)}
                                sx={{
                                    minWidth: "unset",
                                    // As high as Zoho's top bar, so the divider below continues Zoho's line
                                    height: zohoHeaderHeight,
                                    borderRadius: 0,
                                    boxShadow: "unset"
                                }}>
                                <WandMainIcon sx={{ fontSize: 25 }} />
                            </Button>
                        </Tooltip>

                        <Divider />

                        <DragDropContext onDragEnd={onDragEnd}>
                            <Droppable droppableId={MAIN_MENU_ID + "droppable"} key={MAIN_MENU_ID + "droppable"}>
                                {(providerDroppable) => (
                                    <Stack
                                        direction="column"
                                        ref={providerDroppable.innerRef}
                                        {...providerDroppable.droppableProps}>
                                        {Object.values(openedProcesses).map((process, index) => {
                                            const badgeValue = openedProcessesBadge[process.prefixedId];
                                            const hasBadge = badgeValue !== null;

                                            return (
                                                <Draggable
                                                    draggableId={process.prefixedId}
                                                    index={index}
                                                    key={process.prefixedId + "draggable"}>
                                                    {(providerDraggable) => (
                                                        <Box
                                                            key={process.prefixedId + "-maincontentbox"}
                                                            ref={providerDraggable.innerRef}
                                                            {...providerDraggable.draggableProps}
                                                            {...providerDraggable.dragHandleProps}
                                                            width="100%"
                                                            sx={{
                                                                aspectRatio: "1/1"
                                                            }}>
                                                            <Tooltip
                                                                title={
                                                                    <Typography variant="h6">
                                                                        {process.panelButtonName}
                                                                    </Typography>
                                                                }
                                                                placement="left"
                                                                disableInteractive>
                                                                <Button
                                                                    key={`${process.prefixedId}-processButton`}
                                                                    variant={
                                                                        panelOpenedId === process.prefixedId
                                                                            ? "contained"
                                                                            : "text"
                                                                    }
                                                                    onClick={() =>
                                                                        togglePanelDrawer(process.prefixedId)
                                                                    }
                                                                    fullWidth
                                                                    sx={{
                                                                        minWidth: "unset",
                                                                        aspectRatio: "1 / 1",
                                                                        borderRadius: 0,
                                                                        boxShadow: "unset",
                                                                        color:
                                                                            panelOpenedId === process.prefixedId
                                                                                ? "white"
                                                                                : "black"
                                                                    }}>
                                                                    {hasBadge ? (
                                                                        <Badge
                                                                            badgeContent={badgeValue}
                                                                            color="info"
                                                                            sx={(theme) => ({
                                                                                [`& .${PROJECT_PREFIX}Badge-badge`]: {
                                                                                    aspectRatio: "1 / 1",
                                                                                    border: `2px solid ${theme.palette.background.paper}`
                                                                                }
                                                                            })}>
                                                                            {process.panelButtonIcon}
                                                                        </Badge>
                                                                    ) : (
                                                                        process.panelButtonIcon
                                                                    )}
                                                                </Button>
                                                            </Tooltip>
                                                        </Box>
                                                    )}
                                                </Draggable>
                                            );
                                        })}
                                        {providerDroppable.placeholder}
                                    </Stack>
                                )}
                            </Droppable>
                        </DragDropContext>
                    </Stack>
                    <Typography
                        sx={{
                            writingMode: "vertical-rl",
                            px: 1,
                            color: "silver",
                            userSelect: "none",
                            cursor: "default"
                        }}>
                        Hide <ArrowDownwardIcon />
                    </Typography>
                </Stack>
            </Drawer>

            <PanelDrawerItem
                width={MAIN_MENU_WIDTH}
                top={zohoHeaderHeight}
                open={isMainDrawerOpened && panelOpenedId === MAIN_MENU_ID}>
                <>
                    <Typography variant="h5" padding={"15px 15px 5px 15px"} sx={{ userSelect: "none" }}>
                        {APPLICATION_NAME}
                    </Typography>

                    <Stack
                        spacing={0.5}
                        width="-webkit-fill-available"
                        padding="10px"
                        pb="5px"
                        height="calc(100% - 63px)"
                        justifyContent="space-between">
                        <Stack spacing={0.5} width="-webkit-fill-available" overflow="auto">
                            {toolsButton.length > 0 && toolsButton.every((t) => t) ? (
                                toolsButton
                            ) : (
                                <>
                                    <Typography>
                                        It seems there was a problem retrieving the tools list. Try resetting the tools
                                        list by clicking on the extensions button (
                                        <ExtensionIcon fontSize="inherit" />) in your browser toolbar and opening the
                                        extension, which will show you the options.
                                    </Typography>
                                    <OpenOptionsButton variant="contained" />
                                </>
                            )}
                        </Stack>

                        <MainScreenFooter />
                    </Stack>
                </>
            </PanelDrawerItem>

            {Object.values(openedProcesses)
                .filter((process) => process.isPanelProcess)
                .map((process) => {
                    return (
                        <DrawerTool
                            key={`${process.prefixedId}-drawertool`}
                            closeProcess={closeProcess}
                            panelOpenedId={isMainDrawerOpened ? panelOpenedId : null}
                            top={zohoHeaderHeight}
                            process={process}
                            setOpenedProcessesBadge={setOpenedProcessesBadge}
                        />
                    );
                })}

            <Box position={"static"}>
                <Tooltip
                    placement="left"
                    title={
                        <Typography variant="caption">
                            {isMainDrawerOpened ? "Hide" : "Show"} {APPLICATION_NAME} toolbar and panels
                        </Typography>
                    }>
                    <Button
                        onClick={() => setIsMainDrawerOpened((prev) => !prev)}
                        sx={{
                            position: "fixed",
                            bgcolor: "background.paper",
                            borderRadius: "20px 0 0 20px",
                            bottom: 10,
                            right: 0,
                            minWidth: 0,
                            width: DRAWER_BUTTON_CONTAINER_WIDTH * 0.8,
                            height: DRAWER_BUTTON_CONTAINER_WIDTH * 0.8,
                            zIndex: 100000
                        }}>
                        <KeyboardArrowRightIcon
                            sx={{
                                transition: "transform 0.3s ease-in-out",
                                transform: isMainDrawerOpened ? "scaleX(1)" : "scaleX(-1)"
                            }}
                        />
                    </Button>
                </Tooltip>
            </Box>
        </>
    );
};

let clickCount = 0;
let timer: NodeJS.Timeout;
const clickThreshold = 15;
const timeThreshold = 8000;

function MainScreenFooter() {
    const { enqueueSnackbar } = useSnackbar();
    const { isDebug } = useSpDevTools();

    const handleHiddenAction = useCallback(() => {
        clickCount++;

        if (clickCount === 1) {
            timer = setTimeout(() => {
                clickCount = 0;
            }, timeThreshold);
        } else if (clickCount >= clickThreshold) {
            enqueueSnackbar(`Debug Mode ${!isDebug.value ? "activated" : "deactivated"}.`, { variant: "info" });
            isDebug.toggle();
            clearTimeout(timer);
            clickCount = 0;
        }
    }, [isDebug, enqueueSnackbar]);

    return (
        <Paper elevation={0}>
            <Stack direction="column">
                <Divider />
                <Stack spacing={1} mt="5px" direction="row" alignItems="center" ml="auto">
                    <Tooltip title={<Typography>Github project</Typography>} arrow disableInteractive>
                        <a href="https://github.com/frauhottelmann/Zoho-CRM-SideKick" target="_blank" rel="noreferrer">
                            <BlackWhiteIconButton size="small" color="#2dba4e">
                                <GitHubIcon fontSize="inherit" />
                            </BlackWhiteIconButton>
                        </a>
                    </Tooltip>
                    <Tooltip title={<Typography>Report an issue</Typography>} arrow disableInteractive>
                        <a
                            href="https://github.com/frauhottelmann/Zoho-CRM-SideKick/issues/new"
                            target="_blank"
                            rel="noreferrer">
                            <BlackWhiteIconButton size="small" color="#df5050">
                                <BugReportIcon fontSize="inherit" />
                            </BlackWhiteIconButton>
                        </a>
                    </Tooltip>
                    <Divider orientation="vertical" flexItem />
                    <Typography
                        variant="caption"
                        color="grey"
                        textAlign="end"
                        sx={{ userSelect: "none" }}
                        onClick={handleHiddenAction}>
                        v{packageJson.version}
                    </Typography>
                </Stack>
            </Stack>
        </Paper>
    );
}

interface DrawerToolProps {
    process: ToolPanelButton;
    setOpenedProcessesBadge: (
        value: React.SetStateAction<{
            [processid: string]: React.ReactNode | null;
        }>
    ) => void;
    closeProcess: (processId: string) => void;
    panelOpenedId: string | null;
    top: number;
}
function DrawerTool(props: DrawerToolProps) {
    const { process, setOpenedProcessesBadge, closeProcess, panelOpenedId, top } = props;

    const verticalTitle = useMemo(() => process.widthNumber < 100 && process.widthNumber > 0, [process]);

    const setBadgeInner = useCallback(
        (content: React.ReactNode | null) => {
            setOpenedProcessesBadge((prevBadge) => {
                const copyBadge = { ...prevBadge };
                copyBadge[process.prefixedId] = content;
                return copyBadge;
            });
        },
        [setOpenedProcessesBadge, process]
    );

    useEffect(() => {
        const eventName = getBridgeEventName(process.prefixedId);

        const callback = (e: Event) => {
            const { badgeContent } = (e as CustomEvent).detail;
            if (badgeContent) {
                setBadgeInner(badgeContent);
            }
        };

        window.addEventListener(eventName, callback, false);

        return () => window.removeEventListener(eventName, callback, false);
    }, [process.prefixedId, setBadgeInner]);

    const width = useMemo(() => {
        if (typeof process.width === "string") {
            if (process.width.endsWith("%")) {
                return `calc(${process.width} - (${DRAWER_BUTTON_CONTAINER_WIDTH}px * (${parseInt(process.width)} / 100)))`;
            } else {
                return parseInt(process.width);
            }
        } else {
            return process.width;
        }
    }, [process.width]);

    return (
        <PanelDrawerItem
            key={`${process.prefixedId}-processPanel`}
            width={width}
            top={top}
            open={panelOpenedId === process.prefixedId}>
            <Stack direction="column" width="100%" height="100%">
                <Stack
                    direction={verticalTitle ? "column-reverse" : "row"}
                    padding={"15px 15px 5px 15px"}
                    justifyContent="space-between"
                    sx={{ userSelect: "none" }}>
                    <Typography
                        variant="h5"
                        sx={{
                            writingMode: verticalTitle ? "vertical-lr" : "unset"
                        }}>
                        {process.menuButtonName}
                    </Typography>
                    <IconButton onClick={() => closeProcess(process.prefixedId)}>
                        <CloseIcon />
                    </IconButton>
                </Stack>

                <Stack id={process.prefixedId} flex="1 1 auto" minHeight={0}>
                    {/* {process.getProcess(setBadgeInner)} */}
                </Stack>
            </Stack>
        </PanelDrawerItem>
    );
}

debugLog("Main loaded");
