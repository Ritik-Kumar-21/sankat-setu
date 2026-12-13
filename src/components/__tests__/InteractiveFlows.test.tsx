// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiKeyModal } from "@/components/ApiKeyModal";
import { MediaIntakePanel } from "@/components/MediaIntakePanel";
import { TriageDossier } from "@/components/TriageDossier";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { SAMPLE_SCENARIOS, buildPreviewResponse } from "@/lib/sample-scenarios";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Interactive workflows & WCAG axe-core compliance", () => {
  it("passes axe-core WCAG 2.1 AA audit on rendered WorkspaceShell with zero violations", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ geminiConfigured: false, keySource: "none" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const { container } = render(
      <WorkspaceShell
        initialServerConfigured={false}
        initialDefaultModel="gemini-4-hydrogen"
      />,
    );

    const results = await axe.run(container, {
      rules: {
        // jsdom does not compute layout/CSS color contrast; contrast is verified in headless Chrome
        "color-contrast": { enabled: false },
      },
    });
    expect(results.violations).toEqual([]);
  });

  it("handles file upload validation, drag-drop, attachment removal, and clipboard paste", async () => {
    const onAttachmentsChange = vi.fn();
    const { container } = render(
      <MediaIntakePanel
        uiLocale="en"
        text=""
        onTextChange={vi.fn()}
        locationText=""
        onLocationChange={vi.fn()}
        reportLanguage="bilingual"
        onReportLanguageChange={vi.fn()}
        attachments={[]}
        onAttachmentsChange={onAttachmentsChange}
        activeScenarioId={null}
        onSelectScenario={vi.fn()}
        onAnalyze={vi.fn()}
        onReset={vi.fn()}
        isAnalyzing={false}
        errorMessage={null}
        onClearError={vi.fn()}
      />,
    );

    // Unsupported text and SVG image MIME types both show alert
    const imageInput = container.querySelector('input[accept*="image/png"]') as HTMLInputElement;
    const badFile = new File(["hello"], "notes.txt", { type: "text/plain" });
    fireEvent.change(imageInput, { target: { files: [badFile] } });
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Unsupported file type/i);
    });

    const badSvg = new File(["<svg><script>alert(1)</script></svg>"], "xss.svg", {
      type: "image/svg+xml",
    });
    fireEvent.change(imageInput, { target: { files: [badSvg] } });
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Unsupported file type/i);
    });
    expect(onAttachmentsChange).not.toHaveBeenCalled();

    // Valid image upload encodes attachment
    const validPng = new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])], "street.png", {
      type: "image/png",
    });
    fireEvent.change(imageInput, { target: { files: [validPng] } });
    await waitFor(() => {
      expect(onAttachmentsChange).toHaveBeenCalledTimes(1);
    });
    const added = onAttachmentsChange.mock.calls[0]?.[0] as Array<{ name: string }>;
    expect(added[0]?.name).toBe("street.png");
  });

  it("records live voice via MediaRecorder and handles mic permission denial cleanly", async () => {
    const onAttachmentsChange = vi.fn();
    render(
      <MediaIntakePanel
        uiLocale="en"
        text=""
        onTextChange={vi.fn()}
        locationText=""
        onLocationChange={vi.fn()}
        reportLanguage="bilingual"
        onReportLanguageChange={vi.fn()}
        attachments={[]}
        onAttachmentsChange={onAttachmentsChange}
        activeScenarioId={null}
        onSelectScenario={vi.fn()}
        onAnalyze={vi.fn()}
        onReset={vi.fn()}
        isAnalyzing={false}
        errorMessage={null}
        onClearError={vi.fn()}
      />,
    );

    // Define MediaRecorder first so browser-support check passes and tests getUserMedia denial
    let recorderInstance: {
      state: string;
      mimeType: string;
      ondataavailable: ((e: { data: Blob }) => void) | null;
      onstop: (() => void) | null;
      start: () => void;
      stop: () => void;
    } | null = null;

    class MockMediaRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      static isTypeSupported = () => true;
      constructor() {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        recorderInstance = this;
      }
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob([new Uint8Array(512)], { type: "audio/webm" }) });
        this.onstop?.();
      }
    }

    Object.defineProperty(globalThis, "MediaRecorder", {
      configurable: true,
      value: MockMediaRecorder,
    });

    // Denied mic shows graceful inline alert
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValueOnce(new Error("Permission denied")),
      },
    });
    fireEvent.click(screen.getByRole("button", { name: /Record voice/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Microphone access denied/i);
    });

    // Mock MediaRecorder happy path
    const stopTrack = vi.fn();
    const fakeStream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValueOnce(fakeStream),
      },
    });

    fireEvent.click(screen.getByRole("button", { name: /Record voice/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Stop recording/i })).toBeInTheDocument();
    });

    expect(recorderInstance).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Stop recording/i }));
    await waitFor(() => {
      expect(onAttachmentsChange).toHaveBeenCalled();
      expect(stopTrack).toHaveBeenCalled();
    });
  });

  it("tests ApiKeyModal connection verification, saving, clearing, and focus trap", async () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, availableModels: ["gemini-4-hydrogen"] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <ApiKeyModal
        open={true}
        onClose={onClose}
        sessionApiKey="AIzaSyOldKey123456789012"
        serverKeyConfigured={false}
        selectedModel="gemini-4-hydrogen"
        onSaveSettings={onSave}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Verify key with Gemini/i }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/Verified with Gemini API/i);
    });

    fireEvent.click(screen.getByRole("button", { name: /Save settings/i }));
    expect(onSave).toHaveBeenCalledWith({
      apiKey: "AIzaSyOldKey123456789012",
      model: "gemini-4-hydrogen",
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("exercises TriageDossier copy, JSON export, print, and live Responder update tab", async () => {
    const data = buildPreviewResponse("hindi-road-accident", "IN", "bilingual");
    expect(data).not.toBeNull();
    if (!data) return;

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: writeTextMock },
    });
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const createObjectUrlSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
    const revokeObjectUrlSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          update: {
            updatedSituationSummary: "Ambulance dispatched; keep lane clear.",
            urgencyChangedTo: null,
            newImmediateSteps: [
              {
                title: "Signal upstream traffic",
                detail: "Place warning markers 50m behind the stalled cars.",
                rationale: "Prevents secondary collision.",
              },
            ],
            updatedCallScript: {
              english: "Update: ambulance en route.",
              hindi: "अपडेट: एम्बुलेंस रास्ते में है।",
            },
            clarificationAnswer: "Keep the injured person still until EMS arrives.",
            stillUnverified: ["Number of injured passengers"],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <TriageDossier
        uiLocale="en"
        region="IN"
        data={data}
        reportLanguage="bilingual"
        geminiConfigured={true}
        sessionApiKey="AIzaSyTestKey123456789012"
        activeModel="gemini-4-hydrogen"
        onOpenSettings={vi.fn()}
      />,
    );

    // Urgency basis & extracted landmarks are visible on overview
    expect(screen.getByText(/Urgency basis:/i)).toBeInTheDocument();
    expect(screen.getByText(/Extracted landmarks:/i)).toBeInTheDocument();

    // Authority roles rendered in Verified resources tab
    fireEvent.click(screen.getByRole("tab", { name: /Verified resources/i }));
    expect(await screen.findByText(/Authorities & roles to contact/i)).toBeInTheDocument();

    // Copy call script
    fireEvent.click(screen.getByRole("tab", { name: /Overview & actions/i }));
    fireEvent.click(screen.getByRole("button", { name: /Copy script/i }));
    await waitFor(() => expect(writeTextMock).toHaveBeenCalledTimes(1));

    // Shareable brief exports
    fireEvent.click(screen.getByRole("tab", { name: /Shareable brief/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Copy WhatsApp \/ SMS brief/i }));
    fireEvent.click(screen.getByRole("button", { name: /Copy Markdown report/i }));
    fireEvent.click(screen.getByRole("button", { name: /Download JSON/i }));
    fireEvent.click(screen.getByRole("button", { name: /Print \/ Save PDF/i }));

    expect(createObjectUrlSpy).toHaveBeenCalled();
    expect(revokeObjectUrlSpy).toHaveBeenCalled();
    expect(anchorClickSpy).toHaveBeenCalled();
    expect(printSpy).toHaveBeenCalled();

    // Responder update live follow-up including stillUnverified output
    fireEvent.click(screen.getByRole("tab", { name: /Responder update/i }));
    fireEvent.change(await screen.findByLabelText(/Send field update/i), {
      target: { value: "Ambulance called, what next?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Update triage/i }));

    await waitFor(() => {
      expect(screen.getByText(/Ambulance dispatched; keep lane clear/i)).toBeInTheDocument();
      expect(screen.getByText(/Number of injured passengers/i)).toBeInTheDocument();
    });
  });

  it("submits live custom analysis via WorkspaceShell when server key is configured", async () => {
    const livePayload = {
      report: SAMPLE_SCENARIOS[0]!.previewReport,
      matchedResources: buildPreviewResponse("flood-school")!.matchedResources,
      metadata: {
        mode: "live_gemini",
        model: "gemini-4-hydrogen",
        analyzedAt: new Date().toISOString(),
        inputSummary: {
          textChars: 24,
          imageCount: 0,
          audioCount: 0,
          region: "IN",
          reportLanguage: "bilingual",
        },
      },
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/health")) {
        return new Response(JSON.stringify({ geminiConfigured: true, keySource: "server_env" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/analyze")) {
        return new Response(JSON.stringify(livePayload), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("img", {
        status: 200,
        headers: { "Content-Type": "image/jpeg" },
      });
    });

    render(
      <WorkspaceShell
        initialServerConfigured={true}
        initialDefaultModel="gemini-4-hydrogen"
      />,
    );

    fireEvent.change(screen.getByLabelText(/Situation note or forwarded message/i), {
      target: { value: "Water rising near school gate" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Analyze incident/i }));

    await waitFor(() => {
      expect(screen.getByText(/Live Gemini analysis/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalled();
  });

  it("covers clipboard paste, drag-drop, attachment removal, and ApiKeyModal focus trap", async () => {
    const onAttachmentsChange = vi.fn();
    const { container } = render(
      <MediaIntakePanel
        uiLocale="en"
        text="Help"
        onTextChange={vi.fn()}
        locationText=""
        onLocationChange={vi.fn()}
        reportLanguage="en"
        onReportLanguageChange={vi.fn()}
        attachments={[
          {
            id: "img-1",
            name: "gate.jpg",
            modality: "image",
            mimeType: "image/jpeg",
            base64Data: "ZmFrZQ==",
            sizeBytes: 1200,
          },
          {
            id: "aud-1",
            name: "voice.wav",
            modality: "audio",
            mimeType: "audio/wav",
            base64Data: "ZmFrZQ==",
            sizeBytes: 2400,
          },
        ]}
        onAttachmentsChange={onAttachmentsChange}
        activeScenarioId={null}
        onSelectScenario={vi.fn()}
        onAnalyze={vi.fn()}
        onReset={vi.fn()}
        isAnalyzing={false}
        errorMessage={null}
        onClearError={vi.fn()}
      />,
    );

    // Remove existing image & audio
    fireEvent.click(screen.getByRole("button", { name: "Remove gate.jpg" }));
    expect(onAttachmentsChange).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Remove voice.wav" }));
    expect(onAttachmentsChange).toHaveBeenCalledTimes(2);

    // Drag and drop onto dropzone
    const dropZone = container.querySelector('[class*="border-dashed"]') as HTMLElement;
    const droppedImg = new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])], "drop.png", {
      type: "image/png",
    });
    fireEvent.dragOver(dropZone);
    fireEvent.drop(dropZone, { dataTransfer: { files: [droppedImg] } });
    await waitFor(() => {
      expect(onAttachmentsChange).toHaveBeenCalledTimes(3);
    });

    // Clipboard paste
    const pastedImg = new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])], "clip.png", {
      type: "image/png",
    });
    const pasteEvent = new Event("paste", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: {
        items: [
          {
            type: "image/png",
            getAsFile: () => pastedImg,
          },
        ],
      },
    });
    window.dispatchEvent(pasteEvent);
    await waitFor(() => {
      expect(onAttachmentsChange).toHaveBeenCalledTimes(4);
    });
  });

  it("tests ApiKeyModal clear key, Tab focus trap, and failed verification message", async () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, error: "Invalid key" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <ApiKeyModal
        open={true}
        onClose={onClose}
        sessionApiKey="AIzaSyOldKey123456789012"
        serverKeyConfigured={false}
        selectedModel="gemini-4-hydrogen"
        onSaveSettings={onSave}
      />,
    );

    // Tab forward wrap-around & Shift+Tab backward wrap inside modal focus trap
    const closeBtn = screen.getByRole("button", { name: "Close settings" });
    const saveBtn = screen.getByRole("button", { name: "Save settings" });
    saveBtn.focus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);
    closeBtn.focus();
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(saveBtn);

    fireEvent.click(screen.getByRole("button", { name: /Verify key with Gemini/i }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/Invalid key/i);
    });

    fireEvent.click(screen.getByRole("button", { name: /Clear key/i }));
    expect(onSave).toHaveBeenCalledWith({ apiKey: "", model: "gemini-4-hydrogen" });
    expect(onClose).toHaveBeenCalled();
  });

  it("prompts for API key in WorkspaceShell when custom text is submitted without key", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ geminiConfigured: false, keySource: "none" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <WorkspaceShell
        initialServerConfigured={false}
        initialDefaultModel="gemini-4-hydrogen"
      />,
    );

    fireEvent.change(screen.getByLabelText(/Situation note or forwarded message/i), {
      target: { value: "Custom unconfigured emergency message" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Analyze incident/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent(/Gemini API key is required/i);
    });
  });

  it("disables empty form submission, inspects image lightbox, prevents duplicate simultaneous submissions, and handles offline mode", async () => {
    let analyzeCalls = 0;
    const analyzeResolver: { resolve?: (res: Response) => void } = {};
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/health")) {
        return new Response(JSON.stringify({ geminiConfigured: true, keySource: "server_env" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/analyze")) {
        analyzeCalls += 1;
        return new Promise<Response>((resolve) => {
          analyzeResolver.resolve = resolve;
        });
      }
      return new Response("img", { status: 200, headers: { "Content-Type": "image/jpeg" } });
    });

    render(
      <WorkspaceShell
        initialServerConfigured={true}
        initialDefaultModel="gemini-3.1-flash-lite"
      />,
    );

    // Wait for initial sample image attachment then inspect lightbox focus management
    const inspectBtn = await screen.findByRole("button", { name: /Inspect flooded-school-street\.jpg/i });
    inspectBtn.focus();
    fireEvent.click(inspectBtn);
    expect(screen.getByRole("dialog", { name: /Preview of flooded-school-street\.jpg/i })).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Close image preview/i }));
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(document.activeElement).toBe(inspectBtn);
    });

    // Empty form submission is disabled after Reset
    fireEvent.click(screen.getByRole("button", { name: /Reset/i }));
    const analyzeBtn = screen.getByRole("button", { name: /Analyze incident/i });
    expect(analyzeBtn).toBeDisabled();

    // Simultaneous double-click only triggers ONE fetch call
    fireEvent.change(screen.getByLabelText(/Situation note or forwarded message/i), {
      target: { value: "Flooding near bridge" },
    });
    expect(analyzeBtn).not.toBeDisabled();
    fireEvent.click(analyzeBtn);
    fireEvent.click(analyzeBtn);
    expect(analyzeCalls).toBe(1);

    await waitFor(() => {
      expect(analyzeResolver.resolve).toBeDefined();
    });

    analyzeResolver.resolve?.(
      new Response(JSON.stringify(buildPreviewResponse("flood-school")), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /Rising Floodwater Blocking Road Access/i }),
      ).toBeInTheDocument();
    });

    // Network disconnection displays offline banner and blocks request gracefully
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    window.dispatchEvent(new Event("offline"));
    await waitFor(() => {
      expect(screen.getByText(/You appear offline/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Analyze incident/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Network disconnected/i);
    });
    expect(analyzeCalls).toBe(1);

    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    window.dispatchEvent(new Event("online"));
  });

  it("handles server 502 error, network fetch failure, and Hindi document lang sync in WorkspaceShell", async () => {
    let analyzeAttempt = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/health")) {
        return new Response(JSON.stringify({ geminiConfigured: true, keySource: "server_env" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/analyze")) {
        analyzeAttempt += 1;
        if (analyzeAttempt === 1) {
          return new Response(JSON.stringify({ error: "Gemini upstream busy", code: "SERVICE_UNAVAILABLE" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }
        throw new TypeError("Failed to fetch");
      }
      return new Response("img", { status: 200, headers: { "Content-Type": "image/jpeg" } });
    });

    render(
      <WorkspaceShell
        initialServerConfigured={true}
        initialDefaultModel="gemini-3.1-flash-lite"
      />,
    );

    fireEvent.click(screen.getAllByRole("button", { name: "हिन्दी" })[0]!);
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("hi");
      expect(screen.getByText(/तात्कालिकता आधार:/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/स्थिति विवरण या प्राप्त संदेश/i), {
      target: { value: "मुख्य सड़क पर जलभराव है" },
    });
    fireEvent.click(screen.getByRole("button", { name: /स्थिति का विश्लेषण करें/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Gemini upstream busy/i);
    });

    fireEvent.click(screen.getByRole("button", { name: /स्थिति का विश्लेषण करें/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/नेटवर्क त्रुटि/i);
    });

    fireEvent.click(screen.getAllByRole("button", { name: "EN" })[0]!);
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("en");
    });
  });

  it("handles DossierFollowupTab error responses, offline disconnects, and network failures", async () => {
    const data = buildPreviewResponse("flood-school", "IN", "bilingual");
    expect(data).not.toBeNull();
    if (!data) return;

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Followup rate limited" }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockRejectedValueOnce(new TypeError("Network disconnected"));

    render(
      <TriageDossier
        uiLocale="en"
        region="IN"
        data={data}
        reportLanguage="bilingual"
        geminiConfigured={true}
        sessionApiKey="AIzaSyTestKey123456789012"
        activeModel="gemini-3.1-flash-lite"
        onOpenSettings={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: /Responder update/i }));
    const input = await screen.findByLabelText(/Send field update/i);
    fireEvent.change(input, { target: { value: "Water entered ground floor" } });

    // Server error path
    fireEvent.click(screen.getByRole("button", { name: /Update triage/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Followup rate limited/i);
    });

    // Network rejection path
    fireEvent.click(screen.getByRole("button", { name: /Update triage/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Network error while sending follow-up/i);
    });

    // Offline pre-flight short-circuit
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    fireEvent.click(screen.getByRole("button", { name: /Update triage/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Network disconnected/i);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  });

  it("loads Hindi voice sample audio scenario cleanly in WorkspaceShell", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]), {
          status: 200,
          headers: { "Content-Type": "audio/wav" },
        }),
    );

    render(
      <WorkspaceShell
        initialServerConfigured={true}
        initialDefaultModel="gemini-3.1-flash-lite"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Hindi voice report/i }));
    expect(await screen.findByText(/hindi-accident-voice\.wav/i)).toBeInTheDocument();
  });
});
