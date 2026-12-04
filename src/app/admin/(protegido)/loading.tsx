export default function CarregandoPaginaAdmin() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse space-y-6">
      <div className="space-y-2">
        <div className="h-7 w-64 rounded-xl bg-slate-200 dark:bg-[#192d48]" />
        <div className="h-4 w-96 max-w-full rounded-lg bg-slate-200/70 dark:bg-[#192d48]/60" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="superficie-card h-28 rounded-2xl" />
        ))}
      </div>

      <div className="superficie-card h-80 rounded-2xl" />
    </div>
  );
}
