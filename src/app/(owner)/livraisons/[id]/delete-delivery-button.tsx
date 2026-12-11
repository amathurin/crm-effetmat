"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteDelivery } from "../actions";

export function DeleteDeliveryButton({ id, fileCount }: { id: string; fileCount: number }) {
  return (
    <form
      action={deleteDelivery}
      onSubmit={(e) => {
        const what = fileCount ? `cette livraison et ses ${fileCount} fichier(s)` : "cette livraison";
        if (!confirm(`Supprimer définitivement ${what} ? Le lien du client ne fonctionnera plus.`)) e.preventDefault();
      }}
      className="border-t border-border pt-3"
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" size="sm" className="text-danger">
        <Trash2 className="size-4" /> Supprimer la livraison et ses fichiers
      </Button>
    </form>
  );
}
