import { QueueView } from "@/components/QueueView";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-8">
      <header>
        <h1 className="text-2xl font-bold">QuickOps Queue</h1>
        <p className="text-gray-600 dark:text-gray-400">
          See every request and who is working on it.
        </p>
      </header>

      <QueueView />
    </main>
  );
}
