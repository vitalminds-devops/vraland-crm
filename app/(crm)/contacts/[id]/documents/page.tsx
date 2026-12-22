import { redirect } from "next/navigation";

/** Documents are managed on the contact's Documents tab; old links land there. */
export default async function ContactDocumentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/contacts/${id}?tab=documents`);
}
