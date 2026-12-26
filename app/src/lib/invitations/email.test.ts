import { describe, it, expect } from "vitest";
import { invitationEmail } from "./email";

describe("invitationEmail", () => {
  it("arma asunto, enlace con token y escapa HTML", () => {
    const m = invitationEmail({ tenantName: "Earth <A>", inviterName: "Oziel Leal", role: "CEO", appUrl: "https://www.metisalign.mx/", token: "abc123", key: "k_1", email: "o@x.mx" });
    expect(m.subject).toBe("Oziel Leal te invitó a Earth <A> en mêtis");
    expect(m.link).toBe("https://www.metisalign.mx/login?inv=abc123&k=k_1");
    expect(m.html).toContain("Crear mi contraseña");
    expect(m.html).toContain("inv=abc123&" + "amp;k=k_1");
    expect(m.html).not.toContain("Earth <A>");
    expect(m.text).toContain(m.link);
  });
  it("si ya tiene cuenta, le pide iniciar sesión", () => {
    const m = invitationEmail({ tenantName: "Earth", appUrl: "https://x.mx", token: "t", key: "k", email: "o@x.mx", hasAccount: true });
    expect(m.html).toContain("Aceptar invitación");
    expect(m.text).toContain("¿Olvidaste tu contraseña?");
  });
  it("si ya es miembro, manda directo a entrar", () => {
    const m = invitationEmail({ tenantName: "Earth", appUrl: "https://x.mx", token: "t", email: "o@x.mx", alreadyMember: true });
    expect(m.subject).toBe("Te invitaron a Earth en mêtis");
    expect(m.link).toBe("https://x.mx/login?next=%2Finicio");
    expect(m.html).toContain("Entrar a mêtis");
  });
});
