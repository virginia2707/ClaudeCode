import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const TRAINER = { email: "formateur@missionia.dev", password: "Formateur1234!" };

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(TRAINER.email);
  await page.getByLabel("Mot de passe").fill(TRAINER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/app\//);
}

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  const serious = r.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} → ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`);
  expect(serious).toEqual([]);
}

async function createMission(page: Page, title: string) {
  await page.goto("/app/trainer/missions/new");
  const form = page.getByRole("form", { name: "Créer une mission" });
  await form.getByRole("textbox", { name: "Titre de la mission" }).fill(title);
  await form.getByRole("button", { name: "Créer la mission" }).click();
  await expect(page.getByRole("heading", { name: "Publication", exact: true })).toBeVisible();
  return page.url();
}

async function addStep(page: Page, title: string, type?: string) {
  const form = page.getByRole("form", { name: "Ajouter une étape" });
  await form.getByRole("textbox", { name: "Titre de l'étape" }).fill(title);
  if (type) await form.getByRole("combobox", { name: "Type d'action" }).selectOption(type);
  await form.getByRole("button", { name: "Ajouter l'étape" }).click();
  await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
}

/** Titres des étapes, dans l'ordre affiché. */
async function stepTitles(page: Page) {
  return page.locator("#section-etapes ol > li a").allInnerTexts();
}

async function deleteMission(page: Page, title: string) {
  await page.goto(`/app/trainer/missions?q=${encodeURIComponent(title)}`);
  const row = page.locator("li").filter({ has: page.getByRole("link", { name: title, exact: true }) });
  await row.getByRole("button", { name: "Supprimer" }).click();
  await row.getByRole("button", { name: "Supprimer définitivement" }).click();
  await expect(row).toHaveCount(0);
}

test.describe("Mission Builder", () => {
  test("ajoute, réordonne au clavier, duplique, verrouille et supprime des étapes", async ({ page }, testInfo) => {
    const title = `Builder ${testInfo.project.name} ${Date.now()}`;
    await login(page);
    await createMission(page, title);

    await addStep(page, "Analyser les données", "ANALYSIS");
    await addStep(page, "Choisir une stratégie", "DECISION");
    await addStep(page, "Produire la recommandation", "DOCUMENT");
    expect(await stepTitles(page)).toEqual(["Analyser les données", "Choisir une stratégie", "Produire la recommandation"]);

    // Équivalent clavier du glisser-déposer.
    const third = page.locator("#section-etapes ol > li").filter({ hasText: "Produire la recommandation" });
    await third.getByRole("button", { name: "Monter" }).click();
    await expect(page.locator("#section-etapes ol > li").nth(1)).toContainText("Produire la recommandation");
    expect(await stepTitles(page)).toEqual(["Analyser les données", "Produire la recommandation", "Choisir une stratégie"]);

    // La première étape ne peut pas monter.
    const first = page.locator("#section-etapes ol > li").first();
    await expect(first.getByRole("button", { name: "Monter" })).toBeDisabled();

    // Duplication : la copie se place juste après l'originale.
    await first.getByRole("button", { name: "Dupliquer" }).click();
    await expect(page.getByRole("link", { name: "Analyser les données (copie)", exact: true })).toBeVisible();
    expect(await stepTitles(page)).toEqual([
      "Analyser les données",
      "Analyser les données (copie)",
      "Produire la recommandation",
      "Choisir une stratégie",
    ]);

    // Verrouillage.
    const copyRow = page.locator("#section-etapes ol > li").filter({ hasText: "Analyser les données (copie)" });
    await copyRow.getByRole("button", { name: "Verrouiller" }).click();
    await expect(page.locator("#section-etapes ol > li").filter({ hasText: "Analyser les données (copie)" })).toContainText("verrouillée");

    // Suppression de la copie.
    const toDelete = page.locator("#section-etapes ol > li").filter({ hasText: "Analyser les données (copie)" });
    await toDelete.getByRole("button", { name: "Supprimer" }).click();
    await toDelete.getByRole("button", { name: "Supprimer", exact: true }).last().click();
    await expect(page.getByRole("link", { name: "Analyser les données (copie)", exact: true })).toHaveCount(0);

    await noSeriousA11y(page);
    await deleteMission(page, title);
  });

  test("édite une étape en détail et la persiste", async ({ page }, testInfo) => {
    const title = `Étape détaillée ${testInfo.project.name} ${Date.now()}`;
    await login(page);
    await createMission(page, title);
    await addStep(page, "Analyser le marché", "ANALYSIS");

    await page.getByRole("link", { name: "Analyser le marché", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Analyser le marché");

    const form = page.getByRole("form", { name: "Étape" });
    await form.getByRole("textbox", { name: "Objectif de l'étape" }).fill("Identifier le segment prioritaire.");
    await form.getByRole("textbox", { name: "Consigne" }).fill("Analysez le tableau et désignez le segment à cibler.");
    await form.getByRole("textbox", { name: "Critères de réussite" }).fill("Cite les PME industrielles comme segment majoritaire.");
    await form.getByRole("textbox", { name: "Feedback en cas d'échec" }).fill("Vous visez un segment marginal : relisez la colonne des opportunités.");
    await form.getByRole("spinbutton", { name: "Durée estimée (minutes)" }).fill("15");
    await form.getByRole("button", { name: "Enregistrer l'étape" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Étape enregistrée" })).toBeVisible();

    await page.reload();
    await expect(form.getByRole("textbox", { name: "Objectif de l'étape" })).toHaveValue("Identifier le segment prioritaire.");
    await expect(form.getByRole("textbox", { name: "Critères de réussite" })).toHaveValue("Cite les PME industrielles comme segment majoritaire.");
    await expect(form.getByRole("spinbutton", { name: "Durée estimée (minutes)" })).toHaveValue("15");
    await noSeriousA11y(page);

    await deleteMission(page, title);
  });

  test("refuse une étape au titre trop court", async ({ page }, testInfo) => {
    const title = `Étape invalide ${testInfo.project.name} ${Date.now()}`;
    await login(page);
    await createMission(page, title);
    const form = page.getByRole("form", { name: "Ajouter une étape" });
    await form.getByRole("textbox", { name: "Titre de l'étape" }).fill("ab");
    await form.getByRole("button", { name: "Ajouter l'étape" }).click();
    await expect(page.getByText("3 caractères minimum.")).toBeVisible();
    await deleteMission(page, title);
  });
});

test.describe("publication", () => {
  test("liste ce qui bloque, puis publie une fois la mission complète", async ({ page }, testInfo) => {
    const title = `Publication ${testInfo.project.name} ${Date.now()}`;
    await login(page);
    await createMission(page, title);

    // Au départ, tout manque.
    await expect(page.getByText("points à régler avant publication")).toBeVisible();
    await expect(page.getByText("Le briefing présenté à l'apprenant est vide.")).toBeVisible();
    await expect(page.getByText("La mission ne contient aucune étape.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Publier la mission" })).toHaveCount(0);

    // Compléter briefing, rôle, compétence, étape.
    const briefing = page.getByRole("form", { name: "Briefing immersif" });
    await briefing.getByRole("textbox", { name: "Briefing présenté à l'apprenant" }).fill("Vous êtes responsable marketing de NovaTech.");
    await briefing.getByRole("button", { name: "Enregistrer le briefing" }).click();
    await expect(page.getByText("Le briefing présenté à l'apprenant est vide.")).toHaveCount(0);

    const role = page.getByRole("form", { name: "Rôle de l'apprenant" });
    await role.getByRole("textbox", { name: "Rôle attribué" }).fill("Responsable marketing");
    await role.getByRole("button", { name: "Enregistrer le rôle" }).click();
    await expect(page.getByText("Aucun rôle n'est attribué")).toHaveCount(0);

    const skills = page.getByRole("form", { name: "Compétences mobilisées" });
    await skills.getByRole("checkbox", { name: /Analyse de données/ }).check();
    await skills.getByRole("button", { name: "Enregistrer les compétences" }).click();
    await expect(page.getByText("Aucune compétence n'est déclarée")).toHaveCount(0);

    await addStep(page, "Analyser les données", "ANALYSIS");

    // Tout est prêt : la publication s'ouvre.
    await expect(page.getByText("Tout est prêt")).toBeVisible();
    await page.getByRole("button", { name: "Publier la mission" }).click();
    await expect(page.getByText("Mission publiée", { exact: false }).first()).toBeVisible();

    // Publiée : contenu figé, étapes incluses.
    await expect(page.getByRole("form", { name: "Ajouter une étape" }).getByRole("button", { name: "Ajouter l'étape" })).toBeDisabled();
    await expect(page.locator("#section-etapes").getByRole("button", { name: "Supprimer" })).toHaveCount(0);

    // Repasser en brouillon rouvre l'édition.
    await page.getByRole("button", { name: "Repasser en brouillon" }).click();
    await expect(page.getByText("Tout est prêt")).toBeVisible();
    await expect(page.getByRole("form", { name: "Ajouter une étape" }).getByRole("button", { name: "Ajouter l'étape" })).toBeEnabled();

    await deleteMission(page, title);
  });

  test("une mission dont toutes les étapes sont verrouillées ne peut pas être publiée", async ({ page }, testInfo) => {
    const title = `Verrou total ${testInfo.project.name} ${Date.now()}`;
    await login(page);
    await createMission(page, title);

    const briefing = page.getByRole("form", { name: "Briefing immersif" });
    await briefing.getByRole("textbox", { name: "Briefing présenté à l'apprenant" }).fill("Briefing.");
    await briefing.getByRole("button", { name: "Enregistrer le briefing" }).click();
    const role = page.getByRole("form", { name: "Rôle de l'apprenant" });
    await role.getByRole("textbox", { name: "Rôle attribué" }).fill("Analyste");
    await role.getByRole("button", { name: "Enregistrer le rôle" }).click();
    const skills = page.getByRole("form", { name: "Compétences mobilisées" });
    await skills.getByRole("checkbox", { name: /Analyse de données/ }).check();
    await skills.getByRole("button", { name: "Enregistrer les compétences" }).click();
    await addStep(page, "Étape unique", "ANALYSIS");

    const row = page.locator("#section-etapes ol > li").filter({ hasText: "Étape unique" });
    await row.getByRole("button", { name: "Verrouiller" }).click();
    await expect(page.getByText("Toutes les étapes sont facultatives ou verrouillées")).toBeVisible();
    await expect(page.getByRole("button", { name: "Publier la mission" })).toHaveCount(0);

    await deleteMission(page, title);
  });
});
