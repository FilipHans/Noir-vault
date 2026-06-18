import { createFileRoute, Link } from "@tanstack/react-router";
import { Shield, Lock, Key, EyeOff, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Noir Vault — Zero-Knowledge lösenordshanterare" },
      { name: "description", content: "Web Crypto API + AES-GCM. Master-lösenordet lämnar aldrig din webbläsare." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Header */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          <span className="font-display text-sm tracking-widest text-foreground">NOIR&nbsp;VAULT</span>
        </div>
        <nav className="flex items-center gap-3 text-sm">
          <Link to="/auth" className="text-muted-foreground hover:text-foreground">Logga in</Link>
          <Link
            to="/auth"
            search={{ mode: "signup" }}
            className="rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-primary transition-colors hover:bg-primary/20"
          >
            Skapa konto
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 pt-20 pb-32">
        <div className="max-w-3xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border hairline bg-card/50 px-3 py-1 text-xs uppercase tracking-widest text-muted-foreground">
            <Sparkles className="h-3 w-3 text-primary" />
            Zero-Knowledge · Web Crypto API
          </div>
          <h1 className="font-display text-5xl leading-[1.05] text-foreground md:text-7xl">
            Dina hemligheter,<br />
            <span className="text-gold-gradient">krypterade före</span><br />
            de lämnar webbläsaren.
          </h1>
          <p className="mt-8 max-w-xl text-lg text-muted-foreground">
            Noir Vault använder PBKDF2 + AES-GCM via Web Crypto API. Servern lagrar bara
            chiffertext &mdash; inte ens vi kan läsa dina lösenord.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              to="/auth"
              search={{ mode: "signup" }}
              className="group inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 font-medium text-primary-foreground shadow-[var(--shadow-gold)] transition-all hover:translate-y-[-1px]"
            >
              Skapa ditt valv
              <span className="transition-transform group-hover:translate-x-0.5">→</span>
            </Link>
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 rounded-md border hairline px-6 py-3 text-foreground transition-colors hover:bg-card"
            >
              Lås upp befintligt
            </Link>
          </div>
        </div>

        {/* Feature grid */}
        <div className="mt-32 grid gap-px overflow-hidden rounded-xl border hairline bg-border/30 md:grid-cols-3">
          {[
            { icon: EyeOff, title: "Zero-Knowledge", body: "Master-lösenordet skickas aldrig till servern. Nyckeln finns enbart i din webbläsare." },
            { icon: Key, title: "AES-256-GCM", body: "Autentiserad kryptering med 96-bit slumpmässig IV per post." },
            { icon: Lock, title: "PBKDF2 × 600k", body: "600 000 iterationer med SHA-256 gör brute-force ekonomiskt omöjligt." },
          ].map((f) => (
            <div key={f.title} className="bg-card p-8">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-6 font-display text-lg text-foreground">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="relative z-10 border-t hairline">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-xs text-muted-foreground">
          <span className="font-mono">noir-vault · v1.0</span>
          <span>Byggd för att verifieras, inte litas på.</span>
        </div>
      </footer>
    </div>
  );
}
