export default function CarregandoPaginaAdmin() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="space-y-2">
        <div className="h-7 w-64 rounded-xl bg-white/10" />
        <div className="h-4 w-96 max-w-full rounded-lg bg-white/5" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-28 rounded-2xl border border-white/10 bg-[#121923]"
          />
        ))}
      </div>

      <div className="h-80 rounded-3xl border border-white/10 bg-[#121923]" />
    </div>
  );
}
