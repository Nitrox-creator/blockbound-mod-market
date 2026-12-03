import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { parseModConfig, type Mod } from "@/game/mods";

export const storeModsQuery = queryOptions({
  queryKey: ["store-mods"],
  queryFn: async () => {
    const { data, error } = await supabase.from("mods").select("id,name,author,description,config,downloads,created_at").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error("Impossible de charger le store");
    return (data ?? []).flatMap((r) => {
      const config = parseModConfig(r.config);
      return config ? [{ id: r.id, name: r.name, author: r.author, description: r.description, config, downloads: r.downloads } as Mod & { downloads: number }] : [];
    });
  },
});
