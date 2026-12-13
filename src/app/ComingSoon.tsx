export function ComingSoon({ section }: { section: string }) {
  return (
    <section>
      <h1 className="text-2xl font-bold">{section}</h1>
      <p className="mt-3">{section} is coming soon. It will use the same profile you set up for Nutrition.</p>
    </section>
  );
}
