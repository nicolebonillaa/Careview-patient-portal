export default function PageStub({ title }: { title: string }) {
  return (
    <>
      <h1 className="page__title">{title}</h1>
      <p className="muted">Coming soon.</p>
    </>
  );
}