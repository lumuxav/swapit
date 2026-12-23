const places: Record<string, string[]> = {
  ntinda: ["Ntinda Shopping Centre main entrance"],
  nakawa: ["Nakawa Market main entrance"],
  wandegeya: [
    "Wandegeya Market main entrance",
    "Makerere University main gate",
  ],
  makerere: ["Makerere University main gate"],
  kansanga: ["KIU main gate"],
  kololo: ["Acacia Mall main entrance"],
  kamwokya: ["Acacia Mall main entrance"],
  bugolobi: ["Village Mall main entrance"],
  entebbe: ["Victoria Mall main entrance"],
  kampala: ["Garden City main entrance", "Oasis Mall main entrance"],
};
export function meetups(area: string | null) {
  const key = (area || "").trim().toLowerCase();
  return [
    ...(places[key] || []),
    "Main entrance of a busy shopping centre",
    "Staffed entrance of a public market",
  ];
}
