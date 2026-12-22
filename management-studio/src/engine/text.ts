import type { Profile, SectorId } from './types';

export interface SectorDef {
  id: SectorId; label: string; tagline: string; free: boolean;
  vocab: { client: string; produit: string; lieu: string; projet: string; equipe: string };
}

export const SECTORS: SectorDef[] = [
  { id: 'commerce', label: 'Commerce et distribution', tagline: 'Magasins, stocks, clients en rayon', free: true,
    vocab: { client: 'client', produit: 'collection', lieu: 'magasin', projet: 'opération commerciale', equipe: "l'équipe magasin" } },
  { id: 'hotel', label: 'Hôtellerie et restauration', tagline: 'Service, planning, avis clients', free: false,
    vocab: { client: 'client', produit: 'service', lieu: 'établissement', projet: 'ouverture de saison', equipe: "l'équipe de salle" } },
  { id: 'tech', label: 'Start-up technologique', tagline: 'Produit, sprints, levées de fonds', free: false,
    vocab: { client: 'client', produit: 'produit', lieu: 'plateau', projet: 'prochaine version', equipe: "l'équipe produit" } },
  { id: 'services', label: 'Entreprise de services', tagline: 'Contrats, délais, satisfaction', free: false,
    vocab: { client: 'client', produit: 'prestation', lieu: 'agence', projet: 'dossier client', equipe: "l'équipe projet" } },
  { id: 'industry', label: 'Industrie', tagline: 'Production, qualité, sécurité', free: false,
    vocab: { client: 'donneur d’ordre', produit: 'série', lieu: 'atelier', projet: 'lancement de série', equipe: "l'équipe de production" } },
  { id: 'training', label: 'Organisme de formation', tagline: 'Sessions, apprenants, certifications', free: false,
    vocab: { client: 'financeur', produit: 'session', lieu: 'centre', projet: 'nouvelle session', equipe: "l'équipe pédagogique" } },
  { id: 'agency', label: 'Agence de communication', tagline: 'Campagnes, créas, budgets annonceurs', free: false,
    vocab: { client: 'annonceur', produit: 'campagne', lieu: 'agence', projet: 'campagne', equipe: "l'équipe créative" } },
  { id: 'international', label: 'Entreprise internationale', tagline: 'Filiales, fuseaux horaires, reporting', free: false,
    vocab: { client: 'client grand compte', produit: 'offre', lieu: 'site', projet: 'programme', equipe: "l'équipe projet" } },
];

export function sectorDef(id: SectorId): SectorDef {
  return SECTORS.find((s) => s.id === id) ?? SECTORS[0];
}

/** Remplace les jetons {{client}}, {{produit}}, {{lieu}}, {{projet}}, {{equipe}}, {{joueur}}. */
export function renderText(text: string, profile: Pick<Profile, 'name' | 'sector'>): string {
  const v = sectorDef(profile.sector).vocab;
  return text.replace(/\{\{(\w+)\}\}/g, (m, key: string) => {
    if (key === 'joueur') return profile.name || 'Vous';
    return (v as Record<string, string>)[key] ?? m;
  });
}
