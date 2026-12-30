"use client";

import { useState } from "react";
import { Check, MapPin, Plus, Star, Trash2 } from "lucide-react";
import {
  classifyPhDestinationRegion,
  PH_PROVINCE_DIRECTORY,
} from "@/lib/domain/ph-locations";
import type { PhAddress } from "@/lib/domain/types";

export function AddressBookClient({
  initialAddresses,
}: {
  initialAddresses: PhAddress[];
}) {
  const [addresses, setAddresses] = useState<PhAddress[]>(initialAddresses);
  const [showForm, setShowForm] = useState(initialAddresses.length === 0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [label, setLabel] = useState("Home Address");
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("+63 9");
  const [streetAddress, setStreetAddress] = useState("");
  const [barangay, setBarangay] = useState("");
  const [province, setProvince] = useState("Metro Manila");
  const [city, setCity] = useState("Taguig City");
  const [postalCode, setPostalCode] = useState("1634");
  const [isDefault, setIsDefault] = useState(true);

  const provinceEntry =
    PH_PROVINCE_DIRECTORY.find((p) => p.province === province) ??
    PH_PROVINCE_DIRECTORY[0]!;
  const autoClassification = classifyPhDestinationRegion(
    province,
    city,
    provinceEntry.regionGroup,
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          recipientName,
          phone,
          streetAddress,
          barangay,
          city,
          province,
          regionGroup: provinceEntry.regionGroup,
          postalCode,
          isDefault,
        }),
      });
      const data = (await res.json()) as {
        addresses?: PhAddress[];
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error ?? "Failed to save address.");
        return;
      }
      if (data.addresses) setAddresses(data.addresses);
      setShowForm(false);
      setRecipientName("");
      setStreetAddress("");
      setBarangay("");
      setFeedback("Philippine delivery address saved and auto-classified.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSetDefault(addressId: string) {
    const res = await fetch("/api/addresses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addressId, setDefault: true }),
    });
    if (res.ok) {
      const data = (await res.json()) as { addresses: PhAddress[] };
      setAddresses(data.addresses);
    }
  }

  async function handleDelete(addressId: string) {
    const res = await fetch(`/api/addresses?id=${encodeURIComponent(addressId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = (await res.json()) as { addresses: PhAddress[] };
      setAddresses(data.addresses);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0f223d]">
            Philippine Address Book
          </h1>
          <p className="mt-1 text-sm text-[#5b6472]">
            Manage multiple delivery addresses with automatic Metro Manila vs. Provincial rate classification.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#d95d24] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#be4d1a]"
        >
          <Plus className="h-4 w-4" />
          Add PH Address
        </button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <Check className="h-4 w-4" />
          {feedback}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="card-surface space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0f223d]">
              New Philippine Delivery Address
            </h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                autoClassification === "METRO_MANILA"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-cyan-50 text-cyan-800"
              }`}
            >
              Auto-Zone:{" "}
              {autoClassification === "METRO_MANILA"
                ? "Metro Manila (NCR Rate)"
                : "Provincial Rate"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Label</label>
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., BGC Condo / Cebu Home"
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Recipient Name</label>
              <input
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Full name for ID check"
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Mobile (+63)</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+63 917 555 0192"
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#0f223d]">
                Street Address / Condo Unit / Building
              </label>
              <input
                required
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                placeholder="Unit 18B, High Street South Tower 2"
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Barangay</label>
              <input
                required
                value={barangay}
                onChange={(e) => setBarangay(e.target.value)}
                placeholder="e.g., Fort Bonifacio"
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Province</label>
              <select
                value={province}
                onChange={(e) => {
                  const next = e.target.value;
                  setProvince(next);
                  const entry = PH_PROVINCE_DIRECTORY.find(
                    (p) => p.province === next,
                  );
                  if (entry?.sampleCities[0]) {
                    setCity(entry.sampleCities[0]);
                  }
                }}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              >
                {PH_PROVINCE_DIRECTORY.map((p) => (
                  <option key={p.province} value={p.province}>
                    {p.province} — {p.regionGroup}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                City / Municipality
              </label>
              <input
                required
                list="ph-city-suggestions"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
              <datalist id="ph-city-suggestions">
                {provinceEntry.sampleCities.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                Postal Code (4 digits)
              </label>
              <input
                required
                pattern="\d{4}"
                maxLength={4}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="1634"
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#3d4654]">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-[#e4e1d9]"
            />
            Set as default Philippine delivery address
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="cursor-pointer rounded-lg border border-[#e4e1d9] px-4 py-2 text-xs font-semibold text-[#3d4654]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d3659]"
            >
              {busy ? "Saving…" : "Save Address"}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {addresses.map((addr) => (
          <div key={addr.id} className="card-surface flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#d95d24]" />
                  <h3 className="text-sm font-bold text-[#0f223d]">{addr.label}</h3>
                  {addr.isDefault && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#0f223d] px-2 py-0.5 text-[10px] font-semibold text-white">
                      <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                      Default
                    </span>
                  )}
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    addr.region === "METRO_MANILA"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-cyan-50 text-cyan-800"
                  }`}
                >
                  {addr.region === "METRO_MANILA" ? "Metro Manila" : "Provincial"}
                </span>
              </div>
              <p className="mt-3 text-sm font-semibold text-[#0f223d]">
                {addr.recipientName}
              </p>
              <p className="font-mono text-xs text-[#5b6472]">{addr.phone}</p>
              <p className="mt-2 text-xs leading-relaxed text-[#3d4654]">
                {addr.streetAddress}
                <br />
                Brgy. {addr.barangay}, {addr.city}, {addr.province} {addr.postalCode}
                {addr.regionGroup ? (
                  <>
                    <br />
                    <span className="text-[#7c8594]">{addr.regionGroup}</span>
                  </>
                ) : null}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#e4e1d9] pt-3">
              {!addr.isDefault && (
                <button
                  type="button"
                  onClick={() => handleSetDefault(addr.id)}
                  className="cursor-pointer rounded-md border border-[#e4e1d9] px-2.5 py-1 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
                >
                  Make Default
                </button>
              )}
              <button
                type="button"
                aria-label={`Delete ${addr.label}`}
                onClick={() => handleDelete(addr.id)}
                className="cursor-pointer rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
