"use client";
/**
 * Espacio de consultoría · encargo.
 * Con la migración 0032 y un identificador real: el encargo en vivo. Sin ella (o con un encargo de ejemplo): la demostración de P0.
 */
import { useParams } from "next/navigation";
import { ConsultingGate, useConsulting } from "@/components/consulting/Gate";
import { DemoEngagement } from "@/components/consulting/DemoEngagement";
import { LiveEngagement } from "@/components/consulting/live/LiveEngagement";
import { isUuid } from "@/lib/consulting/api";

export default function Encargo() {
  const { id } = useParams<{ id: string }>();
  return (
    <ConsultingGate back={{ href: "/consola/consultoria", label: "Volver a la cartera" }}>
      <Switch id={id} />
    </ConsultingGate>
  );
}

function Switch({ id }: { id: string }) {
  const { mode } = useConsulting();
  return mode === "live" && isUuid(id) ? <LiveEngagement id={id} /> : <DemoEngagement id={id} />;
}
