/** Ícono de Estrategia: una caja arriba conectada a tres nodos (mapa conectado). Mismo estilo de trazo que lucide. */
export function StrategyMapIcon({ size = 24, strokeWidth = 2, className, ...rest }: React.SVGProps<SVGSVGElement> & { size?: number | string; strokeWidth?: number | string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden="true" {...rest}
    >
      <rect x="6" y="2.5" width="12" height="5" rx="1.5" />
      <path d="M12 7.5v5M6 16v-3.5h12V16M12 12.5V16" />
      <circle cx="6" cy="18.5" r="2.5" />
      <circle cx="12" cy="18.5" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
    </svg>
  );
}
