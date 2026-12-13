// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiKeyModal } from "@/components/ApiKeyModal";
import { HeaderBar } from "@/components/HeaderBar";
import { MediaIntakePanel } from "@/components/MediaIntakePanel";
import { TriageDossier } from "@/components/TriageDossier";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import { sanitizeTelHref } from "@/lib/api-helpers";
import { buildPreviewResponse } from "@/lib/sample-scenarios";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Accessibility & interactive UI behavior", () => {
  it("supports WAI-ARIA tablist keyboard navigation and panel switching in TriageDossier", async () => {
    const data = buildPreviewResponse("flood-school", "IN", "bilingual");
    expect(data).not.toBeNull();
    if (!data) return;

    render(
      <TriageDossier
        uiLocale="en"
        region="IN"
        data={data}
        reportLanguage="bilingual"
        geminiConfigured={false}
        sessionApiKey=""
        activeModel="gemini-4-hydrogen"
        onOpenSettings={vi.fn()}
      />,
    );

    const summaryTab = screen.getByRole("tab", { name: /Overview & actions/i });
    const evidenceTab = screen.getByRole("tab", { name: /Evidence & gaps/i });

    expect(summaryTab).toHaveAttribute("aria-selected", "true");
    expect(evidenceTab).toHaveAttribute("aria-selected", "false");

    // ArrowRight moves selection and focus to Evidence & gaps
    summaryTab.focus();
    fireEvent.keyDown(summaryTab, { key: "ArrowRight" });
    expect(evidenceTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "tab-evidence");
    expect(await screen.findByText(/Observed from submitted inputs/i)).toBeInTheDocument();

    // Home returns to the first tab
    fireEvent.keyDown(evidenceTab, { key: "Home" });
    expect(summaryTab).toHaveAttribute("aria-selected", "true");
  });

  it("toggles accessible checkbox steps and updates progress counter", () => {
    const data = buildPreviewResponse("flood-school", "IN", "bilingual");
    expect(data).not.toBeNull();
    if (!data) return;

    render(
      <TriageDossier
        uiLocale="en"
        region="IN"
        data={data}
        reportLanguage="bilingual"
        geminiConfigured={false}
        sessionApiKey=""
        activeModel="gemini-4-hydrogen"
        onOpenSettings={vi.fn()}
      />,
    );

    expect(screen.getByText("0/3 completed")).toBeInTheDocument();
    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes[0]).toHaveAttribute("aria-checked", "false");

    fireEvent.click(checkboxes[0]!);
    expect(checkboxes[0]).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("1/3 completed")).toBeInTheDocument();
  });

  it("closes ApiKeyModal cleanly on Escape key press", () => {
    const onClose = vi.fn();
    render(
      <ApiKeyModal
        open={true}
        onClose={onClose}
        sessionApiKey=""
        serverKeyConfigured={false}
        selectedModel="gemini-4-hydrogen"
        onSaveSettings={vi.fn()}
      />,
    );

    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("exposes pressed states on HeaderBar language switcher and sanitizes tel URIs", () => {
    const onLocaleChange = vi.fn();
    render(
      <HeaderBar
        uiLocale="en"
        onUiLocaleChange={onLocaleChange}
        region="IN"
        onRegionChange={vi.fn()}
        geminiConfigured={false}
        activeModel="gemini-4-hydrogen"
        onOpenSettings={vi.fn()}
      />,
    );

    const enBtn = screen.getByRole("button", { name: "EN" });
    const hiBtn = screen.getByRole("button", { name: "हिन्दी" });
    expect(enBtn).toHaveAttribute("aria-pressed", "true");
    expect(hiBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(hiBtn);
    expect(onLocaleChange).toHaveBeenCalledWith("hi");
    expect(sanitizeTelHref("1-800-843-5678")).toBe("tel:18008435678");
    expect(sanitizeTelHref("+91 112;evil")).toBe("tel:+91112");
  });

  it("navigates Verified resources and Shareable brief tabs in TriageDossier", async () => {
    const data = buildPreviewResponse("flood-school", "IN", "bilingual");
    expect(data).not.toBeNull();
    if (!data) return;

    render(
      <TriageDossier
        uiLocale="en"
        region="IN"
        data={data}
        reportLanguage="bilingual"
        geminiConfigured={false}
        sessionApiKey=""
        activeModel="gemini-4-hydrogen"
        onOpenSettings={vi.fn()}
      />,
    );

    const resourcesTab = screen.getByRole("tab", { name: /Verified resources/i });
    fireEvent.click(resourcesTab);
    expect(
      await screen.findByText(/Verified emergency services and relief organizations/i),
    ).toBeInTheDocument();

    const browseBtn = screen.getByRole("button", { name: /Browse full IN verified directory/i });
    fireEvent.click(browseBtn);
    expect(screen.getByRole("table")).toBeInTheDocument();

    const reportTab = screen.getByRole("tab", { name: /Shareable brief/i });
    fireEvent.click(reportTab);
    expect(await screen.findByText(/Copy WhatsApp \/ SMS brief/i)).toBeInTheDocument();
  });

  it("handles MediaIntakePanel scenario selection, language buttons, and submit/reset", () => {
    const onSelectScenario = vi.fn();
    const onAnalyze = vi.fn();
    const onReset = vi.fn();

    render(
      <MediaIntakePanel
        uiLocale="en"
        text="Flooded road near school"
        onTextChange={vi.fn()}
        locationText=""
        onLocationChange={vi.fn()}
        reportLanguage="bilingual"
        onReportLanguageChange={vi.fn()}
        attachments={[]}
        onAttachmentsChange={vi.fn()}
        activeScenarioId="flood-school"
        onSelectScenario={onSelectScenario}
        onAnalyze={onAnalyze}
        onReset={onReset}
        isAnalyzing={false}
        errorMessage={null}
        onClearError={vi.fn()}
      />,
    );

    const scenarioBtn = screen.getByRole("button", { name: /Hindi voice report/i });
    fireEvent.click(scenarioBtn);
    expect(onSelectScenario).toHaveBeenCalledWith("hindi-road-accident");

    const analyzeBtn = screen.getByRole("button", { name: /Analyze incident/i });
    fireEvent.click(analyzeBtn);
    expect(onAnalyze).toHaveBeenCalledTimes(1);

    const resetBtn = screen.getByRole("button", { name: /Reset/i });
    fireEvent.click(resetBtn);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("renders WorkspaceShell with skip link, region switching, and reset", async () => {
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

    expect(screen.getByText(/Skip to main workspace/i)).toBeInTheDocument();
    expect(screen.getByText(/Rising Floodwater Blocking Road Access/i)).toBeInTheDocument();

    // Switch region to US and verify directory updates cleanly
    const regionSelect = screen.getByLabelText(/Region directory/i);
    fireEvent.change(regionSelect, { target: { value: "US" } });
    fireEvent.click(screen.getByRole("tab", { name: /Verified resources/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "911 Emergency Dispatch" }),
      ).toBeInTheDocument();
    });

    // Reset clears dossier back to empty state
    fireEvent.click(screen.getByRole("button", { name: /Reset/i }));
    expect(screen.getByText(/Structured triage dossier appears here/i)).toBeInTheDocument();
  });
});
