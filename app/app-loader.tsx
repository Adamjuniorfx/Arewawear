/** The ArewaWear loading spinner (public/loading.gif), shown while the app fetches its data. */
export function AppLoader({ inline = false }: { inline?: boolean }) {
  return (
    <div className={inline ? "app-loader inline" : "app-loader"} role="status" aria-live="polite" aria-label="Loading">
      <img src="/loading.gif" alt="" />
    </div>
  );
}
