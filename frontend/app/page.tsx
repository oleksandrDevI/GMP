import { CompaniesMonitor } from "./components/CompaniesMonitor";

export default function Home() {
  return (
    <div className="min-h-full flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <CompaniesMonitor />
    </div>
  );
}
