import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useVault } from "@/contexts/VaultContext";
import { decryptJSON, encryptJSON, generatePassword, type VaultItemPlain } from "@/lib/crypto";
import { toast } from "sonner";
import {
  Shield, Plus, Search, Lock, LogOut, Key, Copy, Eye, EyeOff, Trash2, RefreshCw, Globe, X,
} from "lucide-react";

export const Route = createFileRoute("/vault")({
  head: () => ({ meta: [{ title: "Valv \u2014 Noir Vault" }] }),
  component: VaultPage,
});

type DbRow = { id: string; ciphertext: string; iv: string; updated_at: string };
type Item = { id: string; updated_at: string; data: VaultItemPlain };

function VaultPage() {
  const { session, loading } = useAuth();
  const { key, lock } = useVault();
  const navigate = useNavigate();

  const [items, setItems] = useState<Item[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth" });
    else if (session && !key) navigate({ to: "/auth" });
  }, [session, key, loading, navigate]);

  useEffect(() => {
    if (!key || !session) return;
    (async () => {
      setLoadingItems(true);
      const { data, error } = await supabase
        .from("vault_items")
        .select("id, ciphertext, iv, updated_at")
        .order("updated_at", { ascending: false });
      if (error) { toast.error(error.message); setLoadingItems(false); return; }
      const decrypted: Item[] = [];
      for (const row of (data as DbRow[]) ?? []) {
        try {
          const plain = await decryptJSON<VaultItemPlain>(key, row.ciphertext, row.iv);
          decrypted.push({ id: row.id, updated_at: row.updated_at, data: plain });
        } catch {
          // Skip undecryptable rows
        }
      }
      setItems(decrypted);
      setLoadingItems(false);
    })();
  }, [key, session]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return items;
    return items.filter((i) =>
      i.data.name.toLowerCase().includes(q) ||
      i.data.username.toLowerCase().includes(q) ||
      (i.data.url ?? "").toLowerCase().includes(q),
    );
  }, [items, query]);

  const selected = items.find((i) => i.id === selectedId) ?? null;

  async function handleSave(plain: VaultItemPlain, id?: string) {
    if (!key) return;
    const { ciphertext, iv } = await encryptJSON(key, plain);
    if (id) {
      const { error } = await supabase.from("vault_items").update({ ciphertext, iv }).eq("id", id);
      if (error) return toast.error(error.message);
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, data: plain, updated_at: new Date().toISOString() } : i)));
    } else {
      const { data, error } = await supabase
        .from("vault_items")
        .insert({ ciphertext, iv, user_id: session!.user.id })
        .select("id, updated_at")
        .single();
      if (error) return toast.error(error.message);
      setItems((prev) => [{ id: data.id, updated_at: data.updated_at, data: plain }, ...prev]);
      setSelectedId(data.id);
    }
    toast.success("Sparat krypterat");
  }

  async function handleDelete(id: string) {
    const { error } = await supabase.from("vault_items").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setItems((prev) => prev.filter((i) => i.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  async function handleLogout() {
    lock();
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  if (loading || !session || !key) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Laddar\u2026</div>;
  }

  return (
    <div className="grid min-h-screen grid-cols-[260px_360px_1fr]">
      {/* Sidebar */}
      <aside className="flex flex-col justify-between border-r hairline bg-sidebar p-5">
        <div>
          <Link to="/" className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <span className="font-display text-sm tracking-widest">NOIR&nbsp;VAULT</span>
          </Link>
          <nav className="mt-10 space-y-1 text-sm">
            <NavItem icon={Key} label="Alla poster" count={items.length} active />
          </nav>
          <div className="mt-8 rounded-lg border hairline bg-card/40 p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Lock className="h-3 w-3 text-primary" />
              Krypterat lokalt
            </div>
            <p className="mt-2 font-mono text-[11px] leading-relaxed text-muted-foreground">
              AES-256-GCM<br />PBKDF2 \u00b7 600 000 iter.
            </p>
          </div>
        </div>
        <div className="space-y-2 text-xs">
          <div className="truncate text-muted-foreground">{session.user.email}</div>
          <div className="flex gap-2">
            <button onClick={lock} className="flex flex-1 items-center justify-center gap-1.5 rounded border hairline px-3 py-2 transition-colors hover:bg-card">
              <Lock className="h-3 w-3" /> L\u00e5s
            </button>
            <button onClick={handleLogout} className="flex flex-1 items-center justify-center gap-1.5 rounded border hairline px-3 py-2 transition-colors hover:bg-card">
              <LogOut className="h-3 w-3" /> Logga ut
            </button>
          </div>
        </div>
      </aside>

      {/* List */}
      <section className="flex flex-col border-r hairline bg-background/60">
        <div className="border-b hairline p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="S\u00f6k i valvet\u2026"
              className="w-full rounded-md border hairline bg-input/40 py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>
          <button
            onClick={() => { setShowAdd(true); setSelectedId(null); }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> Ny post
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loadingItems ? (
            <div className="p-6 text-sm text-muted-foreground">Dekrypterar\u2026</div>
          ) : filtered.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              {items.length === 0 ? "Ditt valv \u00e4r tomt. Skapa din f\u00f6rsta post." : "Inga tr\u00e4ffar."}
            </div>
          ) : (
            filtered.map((i) => (
              <button
                key={i.id}
                onClick={() => { setSelectedId(i.id); setShowAdd(false); }}
                className={`flex w-full flex-col items-start border-b hairline px-5 py-4 text-left transition-colors hover:bg-card/40 ${selectedId === i.id ? "bg-card/60" : ""}`}
              >
                <div className="flex w-full items-center gap-2">
                  <div className="grid h-8 w-8 place-items-center rounded bg-primary/15 font-display text-xs text-primary">
                    {i.data.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-foreground">{i.data.name}</div>
                    <div className="truncate font-mono text-xs text-muted-foreground">{i.data.username}</div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </section>

      {/* Detail */}
      <section className="overflow-y-auto p-10">
        {showAdd ? (
          <ItemEditor onCancel={() => setShowAdd(false)} onSave={(p) => { handleSave(p); setShowAdd(false); }} />
        ) : selected ? (
          <ItemDetail
            key={selected.id}
            item={selected}
            onSave={(p) => handleSave(p, selected.id)}
            onDelete={() => handleDelete(selected.id)}
          />
        ) : (
          <EmptyState />
        )}
      </section>
    </div>
  );
}

function NavItem({ icon: Icon, label, count, active }: { icon: typeof Key; label: string; count?: number; active?: boolean }) {
  return (
    <div className={`flex items-center justify-between rounded-md px-3 py-2 text-sm ${active ? "bg-primary/15 text-primary" : "text-sidebar-foreground hover:bg-sidebar-accent"}`}>
      <span className="flex items-center gap-2"><Icon className="h-4 w-4" />{label}</span>
      {count !== undefined && <span className="font-mono text-xs">{count}</span>}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <div className="grid h-16 w-16 place-items-center rounded-full border hairline bg-card">
        <Lock className="h-7 w-7 text-primary" />
      </div>
      <h2 className="mt-6 font-display text-2xl">V\u00e4lj eller skapa en post</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Ingenting du skriver h\u00e4r l\u00e4mnar din webbl\u00e4sare i klartext.
      </p>
    </div>
  );
}

function ItemDetail({ item, onSave, onDelete }: { item: Item; onSave: (p: VaultItemPlain) => void; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  const [showPw, setShowPw] = useState(false);

  if (editing) {
    return <ItemEditor initial={item.data} onCancel={() => setEditing(false)} onSave={(p) => { onSave(p); setEditing(false); }} />;
  }

  const copy = (label: string, val: string) => {
    navigator.clipboard.writeText(val);
    toast.success(`${label} kopierat`);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-lg bg-primary/15 font-display text-lg text-primary">
            {item.data.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="font-display text-3xl text-foreground">{item.data.name}</h1>
            {item.data.url && (
              <a href={item.data.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
                <Globe className="h-3 w-3" /> {item.data.url}
              </a>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setEditing(true)} className="rounded-md border hairline px-3 py-2 text-sm transition-colors hover:bg-card">Redigera</button>
          <button onClick={onDelete} className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/20">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-10 space-y-4">
        <DetailRow label="Anv\u00e4ndarnamn" value={item.data.username} onCopy={() => copy("Anv\u00e4ndarnamn", item.data.username)} />
        <DetailRow
          label="L\u00f6senord"
          value={showPw ? item.data.password : "\u2022".repeat(Math.min(item.data.password.length, 20))}
          mono
          onCopy={() => copy("L\u00f6senord", item.data.password)}
          right={
            <button onClick={() => setShowPw((v) => !v)} className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-card hover:text-foreground">
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />
        {item.data.notes && (
          <div className="rounded-lg border hairline bg-card/40 p-4">
            <div className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">Anteckningar</div>
            <p className="whitespace-pre-wrap text-sm text-foreground">{item.data.notes}</p>
          </div>
        )}
      </div>

      <div className="mt-10 rounded-lg border hairline bg-card/30 p-4 font-mono text-[11px] text-muted-foreground">
        Senast \u00e4ndrad {new Date(item.updated_at).toLocaleString("sv-SE")} \u00b7 lagras som AES-GCM-chiffertext
      </div>
    </div>
  );
}

function DetailRow({ label, value, onCopy, right, mono }: { label: string; value: string; onCopy: () => void; right?: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border hairline bg-card/40 p-4">
      <div className="flex-1 min-w-0">
        <div className="mb-1 text-[11px] uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className={`truncate text-sm text-foreground ${mono ? "font-mono" : ""}`}>{value}</div>
      </div>
      {right}
      <button onClick={onCopy} className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-primary">
        <Copy className="h-4 w-4" />
      </button>
    </div>
  );
}

function ItemEditor({ initial, onSave, onCancel }: { initial?: VaultItemPlain; onSave: (p: VaultItemPlain) => void; onCancel: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [username, setUsername] = useState(initial?.username ?? "");
  const [password, setPassword] = useState(initial?.password ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [length, setLength] = useState(20);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="font-display text-3xl">{initial ? "Redigera post" : "Ny post"}</h1>
        <button onClick={onCancel} className="rounded p-2 text-muted-foreground hover:bg-card hover:text-foreground">
          <X className="h-5 w-5" />
        </button>
      </div>

      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name || !password) { toast.error("Namn och l\u00f6senord kr\u00e4vs"); return; }
          onSave({ name, username, password, url: url || undefined, notes: notes || undefined });
        }}
      >
        <EditField label="Namn" value={name} onChange={setName} placeholder="Github, Gmail\u2026" />
        <EditField label="Anv\u00e4ndarnamn / E-post" value={username} onChange={setUsername} mono />

        <div>
          <div className="mb-1.5 text-xs uppercase tracking-widest text-muted-foreground">L\u00f6senord</div>
          <div className="flex gap-2">
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="flex-1 rounded-md border hairline bg-input/40 px-3 py-2.5 font-mono text-sm outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={() => setPassword(generatePassword(length))}
              className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-3 text-sm text-primary transition-colors hover:bg-primary/20"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Generera
            </button>
          </div>
          <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
            <span>L\u00e4ngd</span>
            <input
              type="range" min={12} max={48} value={length}
              onChange={(e) => setLength(Number(e.target.value))}
              className="flex-1 accent-[var(--gold)]"
            />
            <span className="font-mono text-foreground">{length}</span>
          </div>
        </div>

        <EditField label="URL" value={url} onChange={setUrl} placeholder="https://\u2026" mono />

        <div>
          <div className="mb-1.5 text-xs uppercase tracking-widest text-muted-foreground">Anteckningar</div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            className="w-full rounded-md border hairline bg-input/40 px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <button type="submit" className="rounded-md bg-primary px-5 py-2.5 font-medium text-primary-foreground hover:opacity-90">
            Kryptera & spara
          </button>
          <button type="button" onClick={onCancel} className="rounded-md border hairline px-5 py-2.5 hover:bg-card">
            Avbryt
          </button>
        </div>
      </form>
    </div>
  );
}

function EditField({ label, value, onChange, placeholder, mono }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-md border hairline bg-input/40 px-3 py-2.5 text-sm outline-none focus:border-primary ${mono ? "font-mono" : ""}`}
      />
    </label>
  );
}
