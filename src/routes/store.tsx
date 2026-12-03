import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { storeModsQuery } from "@/lib/mods-store";
import { BUILTIN_MODS, parseModConfig, type Mod } from "@/game/mods";
import { loadInstalled, saveInstalled } from "@/game/storage";

export const Route = createFileRoute("/store")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Store de mods — Cubeterre" }, { name: "description", content: "Téléchargez et publiez des mods pour Cubeterre." },
    { property: "og:title", content: "Store de mods — Cubeterre" }, { property: "og:description", content: "Mods créés par la communauté." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(storeModsQuery),
  errorComponent: () => <p className="p-8">Le store n'a pas pu être chargé.</p>,
  notFoundComponent: () => <p className="p-8">Introuvable.</p>,
  component: Store,
});

function Store() {
  const { data } = useSuspenseQuery(storeModsQuery);
  const qc = useQueryClient();
  const [name, setName] = useState(""); const [author, setAuthor] = useState(""); const [desc, setDesc] = useState("");
  const [json, setJson] = useState(JSON.stringify(BUILTIN_MODS[0]!.config, null, 2));
  const install = (m: Mod) => {
    const list = loadInstalled().filter((x) => x.id !== m.id); saveInstalled([...list, m]);
    void supabase.rpc("increment_mod_downloads", { mod_id: m.id });
    toast.success(`${m.name} installé — choisissez-le dans le menu`);
  };
  const publish = useMutation({
    mutationFn: async () => {
      let raw: unknown; try { raw = JSON.parse(json); } catch { throw new Error("JSON invalide"); }
      const config = parseModConfig(raw); if (!config) throw new Error("Configuration du mod invalide");
      const { error } = await supabase.from("mods").insert({ name, author, description: desc, config });
      if (error) throw new Error("Publication refusée (vérifiez nom et auteur)");
    },
    onSuccess: () => { toast.success("Mod publié !"); setName(""); setDesc(""); void qc.invalidateQueries({ queryKey: storeModsQuery.queryKey }); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <main className="min-h-screen bg-background text-foreground menu-bg">
      <div className="mx-auto max-w-5xl px-4 py-10 space-y-10">
        <div className="flex items-center justify-between"><h1 className="font-pixel text-3xl text-primary">Store de mods</h1><Button variant="outline" asChild><Link to="/">Menu</Link></Button></div>
        <section className="grid gap-3 sm:grid-cols-2">
          {data.length === 0 && <p className="text-muted-foreground">Aucun mod publié pour l'instant. Soyez le premier !</p>}
          {data.map((m) => (
            <div key={m.id} className="block-card p-4">
              <h3 className="font-pixel truncate">{m.name}</h3>
              <p className="text-xs text-muted-foreground">par {m.author} · {m.downloads} téléchargements</p>
              <p className="mt-2 text-sm">{m.description}</p>
              <Button size="sm" className="mt-3" onClick={() => install(m)}>Installer</Button>
            </div>
          ))}
        </section>
        <section className="block-card p-5 space-y-4">
          <h2 className="font-pixel text-xl">Publier un mod</h2>
          <p className="text-sm text-muted-foreground">Partez d'un mod de base, modifiez les valeurs (gravité, ennemis, couleurs du ciel…) puis publiez.</p>
          <div className="flex flex-wrap gap-2">{BUILTIN_MODS.map((m) => <Button key={m.id} size="sm" variant="secondary" onClick={() => setJson(JSON.stringify(m.config, null, 2))}>Base : {m.name}</Button>)}</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="n">Nom du mod</Label><Input id="n" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label htmlFor="a">Auteur</Label><Input id="a" value={author} maxLength={40} onChange={(e) => setAuthor(e.target.value)} /></div>
          </div>
          <div><Label htmlFor="d">Description</Label><Textarea id="d" value={desc} maxLength={500} onChange={(e) => setDesc(e.target.value)} /></div>
          <div><Label htmlFor="j">Configuration</Label><Textarea id="j" className="font-mono text-xs h-72" value={json} onChange={(e) => setJson(e.target.value)} /></div>
          <Button disabled={publish.isPending || name.length < 2 || !author} onClick={() => publish.mutate()}>Publier</Button>
        </section>
      </div>
    </main>
  );
}
