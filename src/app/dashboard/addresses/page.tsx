import { getActiveSessionContext, listAddressesForCustomer } from "@/lib/data/store";
import { AddressBookClient } from "@/components/address-book-client";

export const dynamic = "force-dynamic";

export default async function AddressesPage() {
  const session = await getActiveSessionContext();
  const addresses = listAddressesForCustomer(session.userId);
  return <AddressBookClient initialAddresses={addresses} />;
}
