import { WorkspaceShell } from "@/components/WorkspaceShell";
import { resolveGeminiApiKey, resolveGeminiModel } from "@/lib/gemini-triage";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const serverConfigured = Boolean(resolveGeminiApiKey(null));
  const defaultModel = resolveGeminiModel(null);

  return (
    <WorkspaceShell
      initialServerConfigured={serverConfigured}
      initialDefaultModel={defaultModel}
    />
  );
}
