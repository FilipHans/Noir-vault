import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "./AuthContext";

type VaultCtx = {
  key: CryptoKey | null;
  setKey: (k: CryptoKey | null) => void;
  lock: () => void;
};

const Ctx = createContext<VaultCtx>({ key: null, setKey: () => {}, lock: () => {} });

export function VaultProvider({ children }: { children: ReactNode }) {
  const [key, setKey] = useState<CryptoKey | null>(null);
  const { session } = useAuth();

  // Clear key on logout
  useEffect(() => {
    if (!session) setKey(null);
  }, [session]);

  const lock = useCallback(() => setKey(null), []);

  return <Ctx.Provider value={{ key, setKey, lock }}>{children}</Ctx.Provider>;
}

export const useVault = () => useContext(Ctx);
