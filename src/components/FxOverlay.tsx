export function FxOverlay() {
  return (
    <>
      <div
        id="fx-overlay"
        className="fixed inset-0 z-50 overflow-hidden pointer-events-none"
        aria-hidden="true"
      />
      <div
        id="fx-banner"
        className="hidden fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-5 py-2.5 rounded-2xl shadow-lg font-extrabold text-sm sm:text-base tracking-tight text-center whitespace-nowrap"
      />
    </>
  );
}
