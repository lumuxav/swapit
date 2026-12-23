"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
const words: Record<string, string> = {
  Administrator: "Omuddukanya",
  "Admin dashboard": "Olupapula lw’omuddukanya",
  "Back to marketplace": "Ddayo ku katale",
  "Review reports about listings, members and swaps.":
    "Kebera lipoota ku bintu, bammemba n’okuwanyisiganya.",
  "Filter open reports": "Londa ekika kya lipoota",
  "All reports": "Lipoota zonna",
  Listings: "Ebintu",
  Members: "Bammemba",
  Disputes: "Enkaayana",
  Member: "Mmemba",
  Listing: "Ekintu",
  "Open reports": "Lipoota ezitannakolebwako",
  "No open reports": "Tewali lipoota zitannakolebwako",
  "New reports will appear here for review.":
    "Lipoota empya zijja kulabikira wano ozikebere.",
  "No reports in this category": "Tewali lipoota mu kika kino",
  "Show all reports": "Laga lipoota zonna",
  "Showing the first 100 open reports.":
    "Tukwoleka lipoota 100 ezisooka ezitannakolebwako.",
  "Loading reports…": "Lipoota zireetebwa…",
  "Moderator access required.": "Olupapula luno lwa baddukanya bokka.",
  Dismiss: "Ggala lipoota",
  Frozen: "Eyimiriziddwa",
  "Freeze account": "Yimiriza akawunti",
  "Dismiss this report after review?":
    "Omalirizza okukebera lipoota eno era oyagala okugiggala?",
  "Freeze this account and hide their listings?":
    "Oyagala okuyimiriza akawunti eno n’okukweka ebintu byayo?",
  Explore: "Noonya",
  Matches: "Ebituukana",
  Saved: "By'otaddewo",
  "My swaps": "Bye mpanyisiganya",
  "Log in": "Yingira",
  "Log out": "Fuluma",
  "Post item": "Teekako ekintu",
  "Post an item": "Teekako ekintu",
  "Explore listings": "Noonya ebintu",
  "Saved items": "Ebintu by'otaddewo",
  Has: "Alina",
  Wants: "Ayagala",
  "All items": "Byonna",
  Phones: "Amasimu",
  Computers: "Kompyuta",
  Electronics: "Eby'amasannyalaze",
  Fashion: "Engoye",
  Home: "Eby'awaka",
  Sports: "Emizannyo",
  Other: "Ebirala",
  Search: "Noonya",
  "All areas": "Ebifo byonna",
  "Search items or wants": "Noonya ekintu",
  "Search results": "Ebizuuliddwa",
  "Latest listings": "Ebyakateekebwako",
  "Newest first": "Ebyakateekebwako okusooka",
  "Lowest value": "Eby'omuwendo omutono",
  "Highest value": "Eby'omuwendo omunene",
  Reset: "Ddamu",
  Previous: "Ebiyise",
  Next: "Ebiddako",
  "No open listings yet": "Tewannabaawo bintu",
  "No matching listings": "Tewali bituukana",
  "Show all items": "Laga byonna",
  "Try again": "Ddamu ogezeeko",
  Retry: "Ddamu ogezeeko",
  Refresh: "Ddamu okulaba",
  "UGANDA’S SWAP MARKET": "AKATALE K'OKUWANYISIGANYA MU UGANDA",
  "Swap more.": "Wanyisiganya.",
  "Spend less.": "Kekkereza.",
  "Trade what you have for what you want, close to home.":
    "Wanyisiganya ky’olina ofune ky’oyagala okumpi naawe.",
  "My profile": "Ebinkwatako",
  "Public name": "Erinnya erirabibwa bonna",
  "View public profile": "Laba ebinkwatako ebirabibwa bonna",
  "Save profile": "Tereka ebinkwatako",
  "Profile saved.": "Ebinkwatako biterekeddwa.",
  Area: "Ekifo",
  Name: "Erinnya",
  "Display name": "Erinnya",
  Email: "Emmeeri",
  Password: "Ekigambo eky’ekyama",
  "Welcome back": "Tukwanirizza nate",
  "Join SwapIt": "Weegatte ku SwapIt",
  "Create account": "Ggulawo akawunti",
  "Go to login": "Yingira ku akawunti",
  "Log in to continue": "Yingira okweyongerayo",
  "Set up profile": "Jjuza ebikukwatako",
  "Finish your profile": "Maliriza ebikukwatako",
  "Private Ugandan phone": "Essimu yo ey'e Uganda",
  "Private phone (optional)": "Essimu yo (si kya buwaze)",
  "I am at least 18 years old.": "Nnina emyaka 18 oba okusingawo.",
  "Check your email": "Kebera emmeeri yo",
  "What do you have?": "Olina ki?",
  "What do you want in return?": "Oyagala ki okukiddiza?",
  "What you have": "Ky’olina",
  "Looking for": "Ky’onoonya",
  "What can you offer?": "Oyinza okuwaayo ki?",
  "Direct swap": "Okuwanyisiganya kwa babiri",
  "3-way swap": "Okuwanyisiganya kwa basatu",
  "Propose swap": "Saba okuwanyisiganya",
  "Propose 3-way swap": "Saba okuwanyisiganya kwa basatu",
  Category: "Ekika",
  "Choose category": "Londa ekika",
  Condition: "Embeera",
  "Estimated value (UGX)": "Omuwendo ogubalirirwamu (UGX)",
  Description: "Ennyonnyola",
  "Publish listing": "Teeka ku katale",
  "Add a photo": "Teekako ekifaananyi",
  "Replace photo": "Kyusa ekifaananyi",
  "Remove photo": "Ggyako ekifaananyi",
  "Edit listing": "Kyusa ebikwata ku kintu",
  "Save changes": "Tereka enkyukakyuka",
  "Saving…": "Kiterekebwa…",
  New: "Kipya",
  "Like new": "Kiringa ekipya",
  Good: "Kirungi",
  Fair: "Si kibi",
  "Needs repair": "Kyetaaga okuddaabiriza",
  "Describe what you have and what you’d like in return.":
    "Nnyonnyola ky’olina ne ky’oyagala okukiddiza.",
  Groups: "Ebibiina",
  "Swap groups": "Ebibiina by’okuwanyisiganya",
  Alerts: "Obubaka",
  "Mark all read": "Byonna bisomeddwa",
  "Browse groups": "Noonya ebibiina",
  "Request to join": "Saba okwegatta",
  "Leave group": "Va mu kibiina",
  "Create group": "Tondawo ekibiina",
  "Group name": "Erinnya ly'ekibiina",
  Approve: "Kiriza",
  "My listings": "Ebintu byange",
  Current: "Ebiriwo",
  History: "Ebyayita",
  "Manage offers": "Laba okusaba",
  "Propose a swap": "Saba okuwanyisiganya",
  "Your item": "Ekintu kyo",
  "Suggested public meeting spot": "Ekifo aw’okugaanira mu lujjudde",
  "Message (optional)": "Obubaka (si bwa buwaze)",
  "Send proposal": "Weereza okusaba",
  Decline: "Gaana",
  Accept: "Kkiriza",
  "Cancel swap": "Sazaamu",
  Withdraw: "Ggyayo okusaba",
  "Awaiting a reply": "Tulindirira okuddibwamu",
  "Private messages": "Obubaka obw’ekyama",
  "Write a message": "Wandiika obubaka",
  "Find a swap": "Noonya eky’okuwanyisiganya",
  "Confirm handover": "Kakasa nti ofunye ekintu",
  "Shared swap code": "Ennamba y’okuwanyisiganya",
  "Enter the six-digit swap code": "Yingiza ennamba ey’ennukuta mukaaga",
  "Report listing": "Loopa ekintu",
  Reason: "Ensonga",
  "Send report": "Weereza lipoota",
  View: "Laba",
  Edit: "Kyusa",
  Close: "Ggalawo",
  "Open listings": "Ebintu ebiriwo",
  "Recent reviews": "Endowooza ezisembyeyo",
  "Completed swaps": "Ebyawanyisiganyizibwa",
  Verification: "Okukakasa",
  "Privacy & safety": "Eby’ekyama n’obukuumi",
  "Privacy and safety": "Eby’ekyama n’obukuumi",
  "Safety guide": "Obukuumi",
  "Inspect both items in a busy public place. Never send a deposit.":
    "Kebera ebintu byombi awali abantu abangi. Tosindika nsimbi nga tonnasisinkana.",
  "SwapIt Uganda · Meet in public and inspect both items before trading.":
    "SwapIt Uganda · Musisinkane mu lujjudde era mukebera ebintu byombi nga temunnawanyisiganya.",
};
const Language = createContext({
  lg: false,
  t: (s: string) => s,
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
        t: (s) => (lg ? words[s] || s : s),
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
export { words };
