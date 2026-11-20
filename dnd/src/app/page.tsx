import styles from "./page.module.css";

export default function Home() {
  return (
    <main className="min-h-screen p-6 md:p-10">
      <div className="mx-auto max-w-5xl space-y-4">
        <h1 className="text-2xl font-semibold">Карта боя D&amp;D</h1>
        <p className="text-sm text-neutral-400">Основа приложения готова. Игровые инструменты появятся на следующем этапе.</p>
        <section className={styles.viewport} aria-label="Область карты" />
      </div>
    </main>
  );
}
