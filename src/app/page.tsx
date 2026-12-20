import VoiceStudioApp from "@/components/VoiceStudioApp";
import { loadChannelConfig, loadStudioProjects } from "@/lib/loadStudioData";

export const dynamic = "force-static";

export default function HomePage() {
  const initialProjects = loadStudioProjects();
  const initialChannelConfig = loadChannelConfig();
  return (
    <VoiceStudioApp
      initialProjects={initialProjects}
      initialChannelConfig={initialChannelConfig}
    />
  );
}
