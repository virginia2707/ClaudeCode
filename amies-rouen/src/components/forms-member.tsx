"use client";
import { ActionForm } from "@/components/action-form";
import { proposeEvent, setWhatsappLink, startMembershipPayment, submitReport, updateProfile } from "@/actions/member-actions";
import { createOfficialEvent } from "@/actions/admin-actions";
import { EVENT_CATEGORIES } from "@/lib/constants";

export function MembershipForm({ label }: { label: string }) {
  return <ActionForm action={startMembershipPayment} submitLabel={label} buttonClassName="btn btn-primary w-full" />;
}

export function ProfileForm({ city, bio, interests }: { city: string; bio: string; interests: string }) {
  return (
    <ActionForm action={updateProfile} submitLabel="Enregistrer">
      <div><label className="label" htmlFor="city">Ville</label><input id="city" name="city" defaultValue={city} required className="field" /></div>
      <div><label className="label" htmlFor="bio">Présentation</label><textarea id="bio" name="bio" defaultValue={bio} rows={4} maxLength={500} className="field" placeholder="Quelques mots sur vous…" /></div>
      <div><label className="label" htmlFor="interests">Centres d&apos;intérêt (séparés par des virgules)</label><input id="interests" name="interests" defaultValue={interests} className="field" placeholder="randonnée, cinéma, jeux de société" /></div>
    </ActionForm>
  );
}

function EventFields({ official }: { official: boolean }) {
  return (
    <>
      <div><label className="label" htmlFor="title">Titre</label><input id="title" name="title" required maxLength={80} className="field" placeholder="Café-croissants place du Vieux-Marché" /></div>
      <div><label className="label" htmlFor="category">Catégorie</label>
        <select id="category" name="category" className="field">{EVENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></div>
      <div><label className="label" htmlFor="description">Description</label><textarea id="description" name="description" rows={5} required maxLength={1500} className="field" placeholder="Programme, ambiance, ce qu'il faut prévoir…" /></div>
      <div><label className="label" htmlFor="location">Lieu</label><input id="location" name="location" required maxLength={120} className="field" placeholder="Adresse ou point de rendez-vous" /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="startsAt">Date et heure (heure de Paris)</label><input id="startsAt" name="startsAt" type="datetime-local" required className="field" /></div>
        <div><label className="label" htmlFor="capacity">Nombre de places</label><input id="capacity" name="capacity" type="number" min={2} max={official ? 200 : 100} defaultValue={8} required className="field" /></div>
      </div>
      {official && <div><label className="label" htmlFor="priceEuros">Prix par personne (€, 0 = gratuit)</label><input id="priceEuros" name="priceEuros" type="number" min={0} step="0.5" defaultValue={0} className="field" /></div>}
      <div><label className="label" htmlFor="whatsappLink">Lien du groupe WhatsApp (facultatif, ajoutable plus tard)</label><input id="whatsappLink" name="whatsappLink" type="url" className="field" placeholder="https://chat.whatsapp.com/…" /></div>
    </>
  );
}

export function ProposeEventForm() {
  return <ActionForm action={proposeEvent} submitLabel="Envoyer pour validation"><EventFields official={false} /></ActionForm>;
}

export function OfficialEventForm() {
  return <ActionForm action={createOfficialEvent} submitLabel="Publier la sortie"><EventFields official /></ActionForm>;
}

export function WhatsappForm({ eventId, current }: { eventId: string; current: string }) {
  return (
    <ActionForm action={setWhatsappLink.bind(null, eventId)} submitLabel="Enregistrer le lien" className="space-y-3">
      <input name="whatsappLink" type="url" defaultValue={current} className="field" placeholder="https://chat.whatsapp.com/…" aria-label="Lien WhatsApp" />
    </ActionForm>
  );
}

export function ReportForm({ eventId, targets }: { eventId: string; targets: { id: string; name: string }[] }) {
  return (
    <ActionForm action={submitReport} submitLabel="Envoyer le signalement" buttonClassName="btn btn-danger btn-sm">
      <input type="hidden" name="eventId" value={eventId} />
      <div><label className="label" htmlFor="targetUserId">Concerne</label>
        <select id="targetUserId" name="targetUserId" className="field"><option value="">La sortie elle-même</option>{targets.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
      <div><label className="label" htmlFor="reason">Que s&apos;est-il passé ?</label><textarea id="reason" name="reason" rows={3} required minLength={10} maxLength={1000} className="field" /></div>
    </ActionForm>
  );
}
