"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { translator } from "@/lib/luganda";
const Language = createContext({
  lg: false,
  t: translator(false),
  toggle: () => {},
});
export const useLanguage = () => useContext(Language);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lg, setLg] = useState(false);
  useEffect(() => {
    try {
      setLg(localStorage.getItem("swapit.language") === "lg");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = lg ? "lg" : "en";
  }, [lg]);
  return (
    <Language.Provider
      value={{
        lg,
        t: translator(lg),
        toggle() {
          try {
            localStorage.setItem("swapit.language", lg ? "en" : "lg");
          } catch {}
          setLg(!lg);
        },
      }}
    >
      {children}
    </Language.Provider>
  );
}
export function T({ children }: { children: string }) {
  return <>{useLanguage().t(children)}</>;
}
export function Switch() {
  const { lg, toggle } = useLanguage();
  return (
    <button
      type="button"
      className="langToggle"
      onClick={toggle}
      lang={lg ? "en" : "lg"}
    >
      {lg ? "English" : "Luganda"}
    </button>
  );
}
