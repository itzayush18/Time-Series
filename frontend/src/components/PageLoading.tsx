export default function PageLoading({
  label = "Loading page",
  layout = "directory",
}: {
  label?: string;
  layout?: "home" | "article" | "directory";
}) {
  const line = (className: string) => (
    <div className={`rounded-lg bg-slate-100 ${className}`} />
  );
  return (
    <div
      role="status"
      aria-label={label}
      aria-busy="true"
      className={`space-y-8 motion-safe:animate-pulse ${layout === "article" ? "mx-auto max-w-4xl" : ""}`}
    >
      <span className="sr-only">{label}…</span>
      <div aria-hidden="true" className="space-y-8">
        {layout === "home" ? (
          <div className="grid items-center gap-8 py-8 lg:grid-cols-2">
            <div className="space-y-5">
              {line("h-6 w-52")}
              {line("h-12 w-4/5")}
              {line("h-12 w-3/5")}
              <div className="space-y-3 pt-2">
                {line("h-4 w-full")}
                {line("h-4 w-5/6")}
                {line("h-4 w-2/3")}
              </div>
              <div className="flex gap-3 pt-3">
                {line("h-11 w-44")}
                {line("h-11 w-36")}
              </div>
            </div>
            <div className="h-80 rounded-3xl border border-slate-200 bg-white p-7">
              {line("h-full w-full")}
            </div>
          </div>
        ) : (
          <div className="space-y-5 pt-3">
            {line("h-4 w-36")}
            {line("h-10 w-2/3")}
            {line("h-4 w-full max-w-xl")}
            {line("h-4 w-4/5 max-w-lg")}
          </div>
        )}
        {layout === "article" ? (
          <div className="content-article space-y-5">
            {line("h-7 w-52")}
            {[100, 90, 95, 80, 100, 65].map((width, i) => (
              <div
                key={i}
                className="h-4 rounded bg-slate-100"
                style={{ width: `${width}%` }}
              />
            ))}
            {line("mt-8 h-36 w-full")}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6"
              >
                {line("h-9 w-9")}
                {line("h-5 w-3/4")}
                {line("h-4 w-full")}
                {line("h-4 w-5/6")}
                {line("mt-6 h-8 w-28")}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
