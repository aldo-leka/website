import { AppNavigation } from "@/components/AppNavigation";

export default function EdgarReaderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <AppNavigation app="edgarReader" />
      {children}
    </>
  );
}
