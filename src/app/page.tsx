import VoiceStudioApp from "@/components/VoiceStudioApp";
import { loadStudioProjects } from "@/lib/loadStudioData";

export const dynamic = "force-static";

export default function HomePage() {
  const initialProjects = loadStudioProjects();
  return <VoiceStudioApp initialProjects={initialProjects} />;
}
