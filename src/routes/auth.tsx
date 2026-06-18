import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useVault } from "@/contexts/VaultContext";
import { createCryptoProfile, unlockWithMasterPassword } from "@/lib/crypto";
import { Shield, ArrowLeft } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

const searchSchema = z.object({ mode: z.enum(["login", "signup"]).optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Logga in — Noir Vault" }] }),
  component: AuthPage,
});

const credSchema = z.object({
  email: z.string().email("Ogiltig e-post"),
  accountPassword: z.string().min(8, "Minst 8 tecken"),
  masterPassword: z.string().min(10, "Master-lösenord måste vara minst 10 tecken"),
});

function AuthPage() {
  const { mode: initialMode } = Route.useSearch();
  const [mode, setMode] = useState<"login" | "signup">(initialMode ?? "login");
  const { session } = useAuth();
  const { key, setKey } = useVault();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [masterPassword, setMasterPassword] = useState("");
  const [busy, setBusy] = useState(false);

  // After login + unlock, send to vault
  useEffect(() => {
    if (session && key) navigate({ to: "/vault" });
  }, [session, key, navigate]);

  async function handleSignup() {
    const parsed = credSchema.safeParse({ email, accountPassword, masterPassword });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    try {
      const { data: signUpData, error } = await supabase.auth.signUp({
        email,
        password: accountPassword,
        options: { emailRedirectTo: window.location.origin + "/auth" },
      });
      if (error) throw error;
      const userId = signUpData.user?.id;
      if (!userId) throw new Error("Inget user-id returnerades");

      const profile = await createCryptoProfile(masterPassword);
      const { error: insErr } = await supabase.from("profiles").insert({
        user_id: userId,
        kdf_salt: profile.kdf_salt,
        verifier_ciphertext: profile.verifier_ciphertext,
        verifier_iv: profile.verifier_iv,
        kdf_iterations: profile.kdf_iterations,
      });
      if (insErr) throw insErr;

      setKey(profile.key);
      toast.success("Valvet skapat. Kom ihåg ditt master-lösenord — det kan inte återskapas.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte skapa konto");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password: accountPassword });
      if (error) throw error;

      // Fetch profile + derive key
      const { data: prof, error: profErr } = await supabase
        .from("profiles")
        .select("kdf_salt, verifier_ciphertext, verifier_iv, kdf_iterations")
        .maybeSingle();
      if (profErr) throw profErr;
      if (!prof) throw new Error("Ingen krypto-profil hittades för kontot");

      const derivedKey = await unlockWithMasterPassword(masterPassword, prof);
      setKey(derivedKey);
      toast.success("Valvet uppl\u00e5st");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Inloggning misslyckades");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-md px-6 py-10">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Tillbaka
        </Link>

        <div className="mt-10 rounded-xl border hairline bg-card/80 p-8 shadow-[var(--shadow-noir)] backdrop-blur">
          <div className="mb-6 flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <span className="font-display tracking-widest">NOIR VAULT</span>
          </div>

          <div className="mb-6 flex gap-1 rounded-md border hairline p-1">
            {(["login", "signup"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 rounded px-3 py-1.5 text-sm transition-colors ${
                  mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "login" ? "Logga in" : "Skapa konto"}
              </button>
            ))}
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); mode === "login" ? handleLogin() : handleSignup(); }}
          >
            <Field label="E-post" type="email" value={email} onChange={setEmail} autoComplete="email" />
            <Field
              label="Konto-lösenord"
              hint="Används för att autentisera mot servern."
              type="password"
              value={accountPassword}
              onChange={setAccountPassword}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
            <Field
              label="Master-lösenord"
              hint="Lämnar aldrig din webbläsare. Krypterar och dekrypterar valvet."
              type="password"
              value={masterPassword}
              onChange={setMasterPassword}
              autoComplete="off"
            />

            <button
              type="submit"
              disabled={busy}
              className="mt-2 w-full rounded-md bg-primary px-4 py-3 font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Arbetar…" : mode === "login" ? "Lås upp valvet" : "Skapa valv"}
            </button>
          </form>

          {mode === "signup" && (
            <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
              <span className="text-primary">Viktigt:</span> ditt master-lösenord kan inte
              återskapas. Om du glömmer det är ditt valv permanent oläsligt — det är priset
              för Zero-Knowledge.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label, hint, ...props
}: {
  label: string;
  hint?: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
      <input
        type={props.type}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        autoComplete={props.autoComplete}
        className="w-full rounded-md border hairline bg-input/50 px-3 py-2.5 font-mono text-sm text-foreground outline-none ring-0 transition-colors focus:border-primary"
      />
      {hint && <span className="mt-1 block text-[11px] text-muted-foreground">{hint}</span>}
    </label>
  );
}
