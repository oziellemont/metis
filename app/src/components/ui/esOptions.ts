import { FolderKanban, Target } from "lucide-react";
import type { DropOption } from "@/components/ui/motion";
import type { ElementScope, Element, Scope } from "@/lib/domain/types";

type Lookup = { elementOf: (id: string) => Element; scopeOf: (id: string) => Scope };

/**
 * Opciones de «indicador o proyecto» para una lista desplegable: agrupadas (Indicadores, Proyectos),
 * con su ícono y el alcance como detalle.
 */
export function esOptions(s: Lookup, list: ElementScope[], empty?: string): DropOption<string>[] {
  const rows = list.map((es) => ({ es, el: s.elementOf(es.elementId), sc: s.scopeOf(es.scopeId) })).filter((r) => r.el?.id);
  rows.sort((a, b) => Number(a.el.type === "project") - Number(b.el.type === "project") || a.el.name.localeCompare(b.el.name, "es"));
  const opts: DropOption<string>[] = rows.map((r) => ({
    value: r.es.id, label: r.el.num ? `#${r.el.num} ${r.el.name}` : r.el.name, hint: r.sc?.name, icon: r.el.type === "project" ? FolderKanban : Target,
    group: r.el.type === "project" ? "Proyectos" : "Indicadores",
  }));
  return empty !== undefined ? [{ value: "", label: empty }, ...opts] : opts;
}
