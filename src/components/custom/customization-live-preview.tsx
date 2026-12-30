"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";

import { useAppSelector } from "@/redux/hooks";
import { InfoIcon } from "@/components/custom/info-icon";
import { LauncherPreview } from "@/components/custom/customization-launcher";
import type {
  DisplayStyle,
  LauncherPosition,
} from "@/redux/api-slice/customization-slice";
import {
  IconExternalLink,
  IconHeadphones,
  IconHome,
  IconInfoCircle,
  IconMaximize,
  IconMessage,
  IconMessageCircle,
  IconMicrophone,
  IconMoodSmile,
  IconPaperclip,
  IconSend,
  IconVolume,
  IconX,
} from "@tabler/icons-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isValidUrl, normalizeUrl } from "@/lib/url";
import type {
  ActionButton,
  QuickLinkItem,
} from "@/components/custom/customization-types";
import { DEFAULTS as AI_DEFAULTS } from "@/components/custom/customization-ai-info";

type AiDisclaimer = { title?: string | null; description?: string | null };

type CustomizationLivePreviewProps = {
  personaName?: string;
  storeLabel: string;
  logoUrl: string | null;
  welcomeMessage: string;
  greetingMessage: string;
  themeColor: string;
  secondaryColor: string;
  themeVars: React.CSSProperties;
  actionButtons: ActionButton[];
  quickLinks: QuickLinkItem[];
  launcherPosition?: LauncherPosition;
  launcherDisplay?: DisplayStyle;
  launcherMobileDisplay?: DisplayStyle;
  launcherTexts?: string[];
  aiDisclaimer?: AiDisclaimer | null;
  /** Old prop name, still accepted until the parent page is updated. */
  aiInfo?: AiDisclaimer | null;
  initialTab?: "home" | "messages";
  homeOnly?: boolean;
  whiteHomeHeader?: boolean;
  showHomeTab?: boolean;
  readOnly?: boolean;
  initialAiInfoOpen?: boolean;
  infoText?: string;
};

export default function CustomizationLivePreview({
  personaName,
  storeLabel,
  logoUrl,
  welcomeMessage,
  greetingMessage,
  themeColor,
  secondaryColor,
  themeVars,
  actionButtons,
  quickLinks,
  launcherPosition = "bottom_right",
  launcherDisplay = "icon_text",
  launcherMobileDisplay = "icon_text",
  launcherTexts = [],
  aiDisclaimer,
  aiInfo,
  initialTab = "messages",
  homeOnly = false,
  whiteHomeHeader = false,
  showHomeTab,
  readOnly = false,
  initialAiInfoOpen = false,
  infoText = "Preview your widget's colors, logo, messages and button style as you edit. Click Save Changes to publish them to your store.",
}: CustomizationLivePreviewProps) {
  const [previewTab, setPreviewTab] = useState<"home" | "messages">(initialTab);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [previewMode, setPreviewMode] = useState<"chat" | "button">("chat");
  const [inputMessage, setInputMessage] = useState("");
  const [showAiInfo, setShowAiInfo] = useState(initialAiInfoOpen);
  const ai = aiDisclaimer ?? aiInfo ?? {};
  const savedHomeEnabled = useAppSelector(
    (state) =>
      state.GetCustomizationReducer.FetchWidgetCustomizationState
        .FetchWidgetCustomizationData?.is_home_page_enabled === true,
  );
  const showHome = showHomeTab ?? savedHomeEnabled;
  if (!showHome && !homeOnly && previewTab === "home") {
    setPreviewTab("messages");
  }

  return (
    <div className="desktop:sticky desktop:top-6">
      <Card className="overflow-hidden shadow-lg">
        <CardHeader>
          <div className="flex w-full items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              Live Chatbot Preview
              <InfoIcon text={infoText} />
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="p-4" style={themeVars}>
            {previewMode === "button" ? (
              <LauncherPreview
                device={device}
                onDeviceChange={setDevice}
                position={launcherPosition}
                display={
                  device === "mobile" ? launcherMobileDisplay : launcherDisplay
                }
                text={launcherTexts.find((text) => text.trim()) ?? ""}
                iconUrl={logoUrl}
                themeColor={themeColor}
                hideDeviceSwitch
              />
            ) : (
              <div
                className={`${readOnly ? "[&_button]:pointer-events-none [&_input]:pointer-events-none" : ""} relative mx-auto flex h-[calc(60vh+120px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-gray-100 shadow-sm ${device === "mobile" ? "max-w-[280px]" : "w-full"}`}
              >
                {homeOnly || previewTab === "home" ? (
                  <>
                    <div
                      className={`flex items-center justify-between gap-3 px-4 pt-4 pb-2 ${whiteHomeHeader ? "bg-white" : ""}`}
                    >
                      {logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={logoUrl}
                          alt="Chatbot logo"
                          className="h-10 w-auto object-contain"
                        />
                      ) : (
                        <div className="flex size-10 items-center justify-center rounded-lg bg-[var(--cb-icon-bg)]">
                          <IconHeadphones className="size-5 text-[var(--cb-primary)]" />
                        </div>
                      )}
                      <IconX
                        className={`size-5 ${whiteHomeHeader ? "text-slate-700" : "text-white"}`}
                      />
                    </div>

                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
                      <p className="px-2 text-sm font-medium text-slate-800">
                        {welcomeMessage}
                      </p>

                      {actionButtons.length > 0 && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-3">
                          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                            <span className="inline-flex size-7 items-center justify-center rounded-md bg-[var(--cb-icon-bg)]">
                              <IconHeadphones className="size-4 text-[var(--cb-primary)]" />
                            </span>
                            Need Help?
                          </p>
                          <div className="space-y-2">
                            {actionButtons.map((button, index) => (
                              <button
                                key={`${button.id ?? "new"}-${index}`}
                                type="button"
                                onClick={() => {
                                  if (!homeOnly) setPreviewTab("messages");
                                }}
                                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium transition hover:bg-slate-50"
                              >
                                <span className="flex items-center gap-2">
                                  <span className="flex size-7 items-center justify-center rounded-md bg-[var(--cb-icon-bg)] text-[var(--cb-primary)]">
                                    <IconMessageCircle className="size-3.5" />
                                  </span>
                                  {button.name}
                                </span>
                                <span className="text-slate-400">›</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {quickLinks.length > 0 && (
                        <div className="rounded-2xl border border-slate-200 bg-white">
                          <p className="px-3 pt-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Quick Links
                          </p>
                          <div className="divide-y divide-slate-200">
                            {quickLinks.map((link, index) => (
                              <button
                                key={link.id ?? index}
                                type="button"
                                disabled={!isValidUrl(link.url)}
                                onClick={() => {
                                  const normalized = normalizeUrl(link.url);
                                  if (isValidUrl(normalized)) {
                                    window.open(
                                      normalized,
                                      "_blank",
                                      "noopener,noreferrer",
                                    );
                                  }
                                }}
                                className="flex w-full items-center justify-between px-3 py-3 text-sm font-medium text-slate-700 transition enabled:hover:bg-[var(--cb-hover-bg)] disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {link.label}
                                <IconExternalLink className="size-4 text-slate-400" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {/* Messages header */}
                    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-black/15 bg-white px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          {logoUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={logoUrl}
                              alt=""
                              className="size-9 rounded-full object-contain"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-black">
                              {personaName?.trim() || "Your Support Team"}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-black">
                        <span className="inline-flex size-9 items-center justify-center rounded-full transition hover:bg-slate-100">
                          <IconVolume className="size-4" />
                        </span>
                        <span className="inline-flex size-9 items-center justify-center rounded-full transition hover:bg-slate-100">
                          <IconMaximize className="size-4" />
                        </span>
                        <span className="inline-flex size-9 items-center justify-center rounded-full transition hover:bg-slate-100">
                          <IconX className="size-4" />
                        </span>
                      </div>
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                      <div className="flex-1 overflow-y-auto bg-white p-4">
                        <div
                          className="rich-text-render w-fit max-w-[86%] rounded-2xl px-4 py-2 text-sm text-slate-900"
                          style={{ backgroundColor: secondaryColor }}
                        >
                          <ReactMarkdown>{greetingMessage}</ReactMarkdown>
                        </div>

                        <div className="mt-6 flex justify-end">
                          <div
                            className="w-fit rounded-2xl px-4 py-2 text-sm font-medium text-[var(--cb-header-text)]"
                            style={{ backgroundColor: themeColor }}
                          >
                            Hello Chatbot
                          </div>
                        </div>

                        <div className="mt-6">
                          <div
                            className="w-fit max-w-[86%] rounded-2xl px-4 py-2 text-sm text-slate-900"
                            style={{ backgroundColor: secondaryColor }}
                          >
                            I&apos;m here to help with your shopping needs!
                          </div>
                        </div>
                      </div>

                      <div className="bg-white p-3">
                        <div className="rounded-3xl border border-slate-300 bg-white px-4 pt-3 pb-2">
                          <input
                            type="text"
                            placeholder="Message..."
                            value={inputMessage}
                            onChange={(event) =>
                              setInputMessage(event.target.value)
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") setInputMessage("");
                            }}
                            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                          />
                          <div className="mt-1 flex items-center justify-between text-slate-500">
                            <div className="flex items-center gap-1">
                              <IconMoodSmile className="size-5" />
                              <IconMicrophone className="size-5" />
                              <IconPaperclip className="size-5" />
                            </div>
                            <button
                              type="button"
                              onClick={() => setInputMessage("")}
                              className="inline-flex size-8 items-center justify-center rounded-full bg-slate-200 text-slate-500 transition hover:bg-slate-300"
                            >
                              <IconSend className="size-4" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-2 text-center text-[11px] text-slate-400">
                          This AI-Chatbot can make mistakes.{" "}
                          <button
                            type="button"
                            onClick={() => setShowAiInfo(true)}
                            className="font-bold text-slate-900 underline"
                          >
                            Learn more
                          </button>
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {previewTab === "messages" && showAiInfo && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 p-4">
                    <div className="flex w-full max-w-xs max-h-[min(500px,85%)] flex-col overflow-hidden rounded-xl bg-white text-[#111827] shadow-lg">
                      {/* Header */}
                      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-4 pb-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-gray-200">
                            <IconInfoCircle className="size-3.5" />
                          </span>

                          <h3 className="min-w-0 text-base leading-tight font-bold [overflow-wrap:anywhere]">
                            {ai.title}
                          </h3>
                        </div>

                        <button
                          type="button"
                          aria-label="Close"
                          onClick={() => setShowAiInfo(false)}
                          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-gray-200"
                        >
                          <IconX className="size-3.5" />
                        </button>
                      </div>

                      {/* Scrollable Description + Button */}
                      <div className="min-h-0 overflow-x-hidden overflow-y-auto px-4 pb-4">
                        <div
                          className="text-sm leading-relaxed [overflow-wrap:anywhere] [&_:is(h1,h2,h3,h4,h5,h6)]:font-bold [&_:is(h1,h2,h3,h4,h5,h6)]:[font-size:revert] [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-4"
                          dangerouslySetInnerHTML={{
                            __html: ai.description ?? "",
                          }}
                        />

                        <button
                          type="button"
                          onClick={() => setShowAiInfo(false)}
                          className="mt-4 w-full rounded-lg py-2.5 text-center text-[11px] font-bold text-white"
                          style={{ backgroundColor: themeColor }}
                        >
                          {AI_DEFAULTS.button_label}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {!homeOnly && !readOnly && (
                  <div
                    className={`grid shrink-0 ${showHome ? "grid-cols-2" : "grid-cols-1"} border-t border-slate-200 bg-gray-100`}
                  >
                    {showHome && (
                      <div
                        aria-disabled="true"
                        className="pointer-events-none flex select-none flex-col items-center gap-1 px-3 py-3 text-xs font-medium text-slate-500"
                      >
                        <IconHome className="size-5" />
                        <span>Home</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewTab("messages")}
                      className={`flex flex-col items-center gap-1 px-3 py-3 text-xs font-medium transition hover:bg-slate-50 ${previewTab === "messages" ? "text-[var(--cb-primary)]" : "text-slate-500"}`}
                    >
                      <IconMessage className="size-5" />
                      <span>Messages</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
