"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CertDelete({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (busy) return;
    if (!window.confirm(`"${title.slice(0, 60)}" public certs section se hat jayega. Pakka?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/certs?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) router.refresh();
      else if (res.status === 401) window.alert("Owner session expire ho gaya — page reload karo.");
      else window.alert("Remove nahi hua — dobara try karo.");
    } catch {
      window.alert("Network issue — dobara try karo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button className="cert-del" type="button" onClick={remove} disabled={busy}>
      {busy ? "…" : "remove"}
    </button>
  );
}
