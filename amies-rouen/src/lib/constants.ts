export const APP_NAME = "Amies de Rouen"; // nom provisoire : à remplacer ici
export const APP_TAGLINE = "Sorties et amitiés entre femmes, à Rouen";
export const MEMBERSHIP_PRICE_CENTS = 1500;
export const MINIMUM_AGE = 18;
export const TIMEZONE = "Europe/Paris";
export const SESSION_COOKIE = "amies_session";

export const EVENT_CATEGORIES = [
  { value: "cafe", label: "Café & discussion" },
  { value: "balade", label: "Balade & nature" },
  { value: "sport", label: "Sport & bien-être" },
  { value: "culture", label: "Culture & sorties" },
  { value: "jeux", label: "Jeux & soirées" },
  { value: "atelier", label: "Atelier / workshop" },
  { value: "autre", label: "Autre" },
] as const;

export function categoryLabel(value: string) {
  return EVENT_CATEGORIES.find((c) => c.value === value)?.label ?? "Autre";
}

export const WHATSAPP_PREFIX = "https://chat.whatsapp.com/";

export const EVENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "En attente de validation",
  APPROVED: "Validée",
  REJECTED: "Refusée",
  CANCELLED: "Annulée",
};
