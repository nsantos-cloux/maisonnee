"use strict";
// Affichage, formulaires et sauvegarde.

const STORE = "maisonnee.v1";
const TONES = ["#1d6f8c", "#a8481f", "#6a4a9c", "#2f7a45", "#a5316a", "#5a6472", "#8a6410", "#3a58ad"];
const $ = (id) => document.getElementById(id);

let home = load();
let tab = "today";
let shownDay = today();
let undoTimer = 0;

function today() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function load() {
  const text = localStorage.getItem(STORE);
  if (!text) return null;
  try {
    const cleaned = cleanHome(JSON.parse(text));
    if (cleaned) return cleaned;
  } catch { /* données illisibles : copie gardée ci-dessous */ }
  localStorage.setItem(`${STORE}.illisible`, text);
  return null;
}

function commit(next, undoText) {
  const before = home;
  home = next;
  save();
  render();
  if (undoText) showUndo(undoText, before);
  else hideToast();
}

function save() {
  try {
    if (home) localStorage.setItem(STORE, JSON.stringify(home));
    else localStorage.removeItem(STORE);
  } catch {
    alert("Impossible d'enregistrer sur cet appareil. Tes derniers changements seront perdus en fermant la page.");
  }
}

function showUndo(text, before) {
  clearTimeout(undoTimer);
  $("toast-text").textContent = text;
  $("toast-undo").hidden = !before;
  $("toast-undo").onclick = () => commit(before);
  $("toast").hidden = false;
  undoTimer = setTimeout(hideToast, 10000);
}

function hideToast() {
  clearTimeout(undoTimer);
  $("toast").hidden = true;
}

// Construit un élément. Les textes passent toujours par des nœuds de texte, jamais par du HTML.
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "class") node.className = value;
    else if (key in node && key !== "list") node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

const button = (text, onclick, className = "", props = {}) =>
  el("button", { type: "button", class: className, onclick, ...props }, text);

const member = (id) => home.members.find((m) => m.id === id);
const memberName = (id) => member(id)?.name ?? "Quelqu'un";
const allDishes = () => [...DISHES, ...home.customDishes];
const activeDishes = () => allDishes().filter((d) => !home.hiddenDishes.includes(d.id));
const tonight = () => home.dinners.find((d) => d.date === today());

function avatar(person) {
  const node = el("span", { class: "avatar", "aria-hidden": "true" }, person ? [...person.name][0].toUpperCase() : "?");
  if (person) node.style.setProperty("--tone", TONES[person.tone % TONES.length]);
  return node;
}

function formatDate(iso, options) {
  return new Date(toDay(iso) * 86400000).toLocaleDateString("fr-FR", { ...options, timeZone: "UTC" });
}

function dayLabel(iso) {
  const gap = daysBetween(today(), iso);
  if (gap === 0) return "aujourd'hui";
  if (gap === 1) return "demain";
  if (gap === -1) return "hier";
  if (gap > 1 && gap < 7) return formatDate(iso, { weekday: "long" });
  return formatDate(iso, { weekday: "short", day: "numeric", month: "short" });
}

function render() {
  shownDay = today();
  $("tabs").hidden = !home;
  for (const item of $("tabs").children) {
    if (item.dataset.tab === tab) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  }
  const views = { today: todayView, tasks: tasksView, house: houseView };
  $("view").replaceChildren(...(home ? views[tab]() : welcomeView()).filter(Boolean));
}

/* Première ouverture */

function welcomeView() {
  const names = el("div");
  const addName = (focus) => {
    const n = names.children.length + 1;
    const input = el("input", { type: "text", maxLength: 30, autocomplete: "off", "aria-label": `Prénom ${n}`, placeholder: `Prénom ${n}` });
    names.append(el("div", { class: "inline" }, input));
    if (focus) input.focus();
  };
  addName();
  addName();
  const boxes = STARTER_TASKS.map((t) => el("input", { type: "checkbox", checked: t.on }));
  const error = el("p", { class: "error", role: "alert", hidden: true });

  const start = (event) => {
    event.preventDefault();
    const list = [...names.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
    const problem = list.length === 0 ? "Ajoute au moins un prénom." : hasDuplicate(list) ? "Deux personnes ont le même prénom. Ajoute une initiale." : "";
    if (problem) {
      error.textContent = problem;
      error.hidden = false;
      return;
    }
    const members = list.map((name, i) => ({ id: newId(), name, tone: i }));
    const who = members.map((m) => m.id);
    const tasks = STARTER_TASKS.filter((_, i) => boxes[i].checked).map((t, i) => {
      // Les premières dates sont étalées pour ne pas tout avoir le même jour.
      const date = addDays(today(), i % 7);
      return { id: newId(), name: t.name, every: t.every, start: date, due: date, who, turn: who[i % who.length] };
    });
    tab = "today";
    commit({ members, tasks, log: [], dinners: [], customDishes: [], hiddenDishes: [], often: [], stock: [], tastes: {}, askedHabits: false });
    scrollTo(0, 0);
  };

  return [
    el("h1", {}, "Qui vit à la maison ?"),
    el("p", { class: "soft" }, "Maisonnée répartit les tâches à tour de rôle et vous aide à choisir le repas du soir."),
    el("form", { onsubmit: start },
      names,
      button("Ajouter une personne", () => addName(true), "link"),
      el("fieldset", {},
        el("legend", {}, "Les tâches à se partager"),
        STARTER_TASKS.map((t, i) => el("label", { class: "check" }, boxes[i], el("span", {}, t.name), el("span", { class: "soft" }, FREQUENCIES[t.every].label)))),
      el("p", { class: "soft" }, "Tu pourras tout changer ensuite. Tout reste sur cet appareil."),
      error,
      el("div", { class: "actions" }, el("button", { type: "submit", class: "primary wide" }, "Commencer"))),
  ];
}

function hasDuplicate(names) {
  const lower = names.map((n) => n.toLocaleLowerCase("fr"));
  return new Set(lower).size !== lower.length;
}

/* Aujourd'hui */

function todayView() {
  const now = today();
  const byDate = [...home.tasks].sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  const due = byDate.filter((t) => t.due <= now);
  const soon = byDate.filter((t) => t.due > now && daysBetween(now, t.due) <= 7);
  const done = home.log.filter((e) => e.date === now);
  const title = formatDate(now, { weekday: "long", day: "numeric", month: "long" });

  return [
    el("h1", {}, title[0].toUpperCase() + title.slice(1)),
    mealCard(),
    el("h2", {}, "À faire"),
    due.length
      ? el("ul", { class: "list" }, due.map(dueRow))
      : el("p", { class: "empty" }, home.tasks.length ? "Rien à faire aujourd'hui." : "Aucune tâche. Ajoute la première dans l'onglet Tâches."),
    soon.length > 0 && el("h2", {}, "Dans les 7 jours"),
    soon.length > 0 && el("ul", { class: "list" }, soon.map((t) =>
      el("li", {}, avatar(member(t.turn)),
        el("div", { class: "grow" },
          el("p", { class: "name" }, t.name),
          el("p", { class: "soft" }, `${dayLabel(t.due)}, ${t.turn ? memberName(t.turn) : "personne de prévu"}`)),
        button("Déjà fait", () => finish(t, t.turn), "", { "aria-label": `${t.name} : déjà fait en avance` })))),
    done.length > 0 && el("h2", {}, "Fait aujourd'hui"),
    done.length > 0 && el("ul", { class: "list" }, done.map((e) =>
      el("li", {}, avatar(member(e.by)), el("div", { class: "grow" }, el("p", {}, e.by ? `${e.name}, par ${memberName(e.by)}` : e.name))))),
  ];
}

function dueRow(task) {
  const late = -daysBetween(today(), task.due);
  const others = home.members.filter((m) => m.id !== task.turn);
  return el("li", {},
    avatar(member(task.turn)),
    el("div", { class: "grow" },
      el("p", { class: "name" }, task.name),
      el("p", { class: "soft" }, task.turn ? `Tour de ${memberName(task.turn)}` : "Personne de prévu"),
      late > 0 && el("p", { class: "late" }, `En retard de ${late} jour${late > 1 ? "s" : ""}`),
      others.length > 0 && button(task.turn ? "Quelqu'un d'autre l'a fait" : "Dire qui l'a fait", () => openWho(task, others), "link soft")),
    button("Fait", () => finish(task, task.turn), "primary", { "aria-label": `${task.name} : fait` }));
}

function finish(task, by) {
  const entry = { id: newId(), name: task.name, by, date: today() };
  const updated = completeTask(task, by, today());
  const next = updated.turn ? ` Prochain tour : ${memberName(updated.turn)}, ${dayLabel(updated.due)}.` : "";
  commit({
    ...home,
    tasks: home.tasks.map((t) => (t.id === task.id ? updated : t)),
    log: [entry, ...home.log].slice(0, 200),
  }, `${task.name} : fait.${next}`);
  $("view").focus({ preventScroll: true });
}

function openWho(task, others) {
  openSheet(
    el("h2", {}, `Qui a fait « ${task.name} » ?`),
    task.turn && el("p", { class: "soft" }, `${memberName(task.turn)} garde son tour pour la prochaine fois.`),
    el("div", { class: "actions" }, others.map((m) => button(m.name, () => { $("sheet").close(); finish(task, m.id); }, "wide"))),
    el("div", { class: "actions" }, button("Annuler", () => $("sheet").close())));
}

function mealCard() {
  const dinner = tonight();
  if (!dinner) {
    return el("section", { class: "meal" },
      el("h2", {}, "On mange quoi ce soir ?"),
      el("p", {}, "8 idées selon votre frigo et vos habitudes. Celle qui plaît le plus gagne."),
      el("div", { class: "actions" }, button("Choisir ensemble", () => startMeal(), "primary"), button("On a déjà une idée", openKnownDinner)));
  }
  const missing = () => dinner.items.filter((i) => !dinner.have.includes(i));
  const optional = (i) => (dinner.extra ?? []).includes(i);
  const count = el("summary", {});
  const recount = () => {
    const needed = missing().filter((i) => !optional(i)).length;
    count.textContent = needed ? `Ingrédients (${needed} à acheter)` : "Ingrédients (vous avez l'essentiel)";
  };
  recount();
  const toggle = (item, checked) => {
    // Pas de nouvel affichage complet : la liste doit rester ouverte.
    dinner.have = checked ? [...dinner.have, item] : dinner.have.filter((i) => i !== item);
    home.stock = toggleStock(home.stock, item, checked);
    save();
    hideToast();
    recount();
  };
  const copy = async () => {
    const text = missing().map((i) => `- ${i}${optional(i) ? " (facultatif)" : ""}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showUndo("Liste copiée.");
    } catch {
      showUndo("La copie est bloquée par le navigateur.");
    }
  };
  return el("section", { class: "meal" },
    el("div", { class: "top" },
      el("span", { class: "emoji", "aria-hidden": "true" }, dinner.emoji),
      el("div", {}, el("p", {}, "Ce soir"), el("h2", {}, dinner.name))),
    el("p", {}, [dinner.minutes && `${dinner.minutes} min.`, dinner.voters > 1 && `${dinner.yes} oui sur ${dinner.voters}.`].filter(Boolean).join(" ")),
    dinner.items.length > 0 && el("details", {}, count,
      el("p", {}, "Coche ce que vous avez déjà."),
      dinner.items.map((item) => el("label", { class: "check" },
        el("input", { type: "checkbox", checked: dinner.have.includes(item), onchange: (e) => toggle(item, e.target.checked) }),
        el("span", {}, item), optional(item) && el("span", {}, "facultatif"))),
      button("Copier la liste de courses", copy)),
    el("div", { class: "actions" }, button("Changer de plat", () => startMeal())));
}

function setDinner(dish, vote = {}) {
  const items = [...dish.items, ...dish.extra];
  const dinner = {
    date: today(), dishId: dish.id, name: dish.name, emoji: dish.emoji, minutes: dish.minutes,
    items, extra: dish.extra, have: splitByStock(items, home.stock).have, yes: vote.yes ?? 0, voters: vote.voters ?? 0,
  };
  commit({ ...home, dinners: [dinner, ...home.dinners.filter((d) => d.date !== dinner.date)].slice(0, 100) });
  scrollTo(0, 0);
}

const parseItems = (text) => {
  const seen = new Set();
  return text.split(",").map((i) => i.trim()).filter((i) => {
    const key = ingredientKey(i);
    return key && !seen.has(key) && seen.add(key);
  });
};
const newDish = (name, extra = {}) =>
  ({ id: newId(), emoji: "🍽️", name, minutes: null, veg: false, items: [], extra: [], custom: true, ...extra });

// Noter un repas sans voter : c'est aussi comme ça que l'app apprend les plats de la maison.
function openKnownDinner() {
  const name = el("input", { type: "text", maxLength: 60, autocomplete: "off", list: "dish-names", placeholder: "Ex. : restes, pizza, plat de mamie" });
  const items = el("input", { type: "text", maxLength: 300, autocomplete: "off", placeholder: "riz, tomates, œufs" });
  const more = el("label", { class: "field", hidden: true }, "Nouveau plat : ses ingrédients (facultatif)", items);
  const find = () => allDishes().find((d) => ingredientKey(d.name) === ingredientKey(name.value));
  name.addEventListener("input", () => { more.hidden = !name.value.trim() || Boolean(find()); });
  const submit = (event) => {
    event.preventDefault();
    const label = name.value.trim();
    if (!label) return name.focus();
    let dish = find();
    if (!dish) {
      dish = newDish(label, { items: parseItems(items.value) });
      home = { ...home, customDishes: [...home.customDishes, dish], often: [...home.often, dish.id] };
    }
    $("sheet").close();
    setDinner(dish);
  };
  openSheet(el("form", { onsubmit: submit },
    el("h2", {}, "Vous mangez quoi ?"),
    el("p", { class: "soft" }, "Un nouveau plat rejoint vos habitudes et sera proposé les prochaines fois."),
    el("label", { class: "field" }, "Plat", name),
    el("datalist", { id: "dish-names" }, allDishes().map((d) => el("option", { value: d.name }))),
    more,
    el("div", { class: "actions" }, button("Annuler", () => $("sheet").close()), el("button", { type: "submit", class: "primary" }, "C'est noté"))));
}

/* Tâches */

function tasksView() {
  const list = [...home.tasks].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return [
    el("h1", {}, "Tâches"),
    el("div", { class: "actions" }, button("Ajouter une tâche", () => openTask(), "primary")),
    el("h2", {}, "Qui fait quoi"),
    list.length
      ? el("ul", { class: "list" }, list.map((t) => el("li", {},
          avatar(member(t.turn)),
          el("div", { class: "grow" },
            el("p", { class: "name" }, t.name),
            el("p", { class: "soft" }, `${FREQUENCIES[t.every].label}, prochaine fois : ${dayLabel(t.due)}`),
            el("p", { class: "soft" }, t.who.length ? t.who.map(memberName).join(", ") : "personne de prévu")),
          button("Modifier", () => openTask(t), "", { "aria-label": `Modifier ${t.name}` }))))
      : el("p", { class: "empty" }, "Aucune tâche pour l'instant."),
  ];
}

function openSheet(...content) {
  $("sheet").replaceChildren(...content.filter(Boolean));
  if (!$("sheet").open) $("sheet").showModal();
  $("sheet").scrollTop = 0;
}

function openTask(task) {
  const name = el("input", { type: "text", value: task?.name ?? "", maxLength: 60, autocomplete: "off" });
  const every = el("select", {}, Object.entries(FREQUENCIES).map(([key, f]) => el("option", { value: key }, f.label)));
  every.value = task?.every ?? "weekly";
  const due = el("input", { type: "date", value: task?.due ?? today() });
  const boxes = home.members.map((m) => el("input", { type: "checkbox", value: m.id, checked: task ? task.who.includes(m.id) : true }));
  const turn = el("select", {});
  const checked = () => boxes.filter((b) => b.checked).map((b) => b.value);
  const fillTurn = (wanted) => {
    turn.replaceChildren(...checked().map((id) => el("option", { value: id }, memberName(id))));
    if (checked().includes(wanted)) turn.value = wanted;
    turn.disabled = checked().length === 0;
  };
  fillTurn(task?.turn);
  boxes.forEach((b) => b.addEventListener("change", () => fillTurn(turn.value)));
  const error = el("p", { class: "error", role: "alert", hidden: true });

  const submit = (event) => {
    event.preventDefault();
    const label = name.value.trim();
    const problem = !label ? "Donne un nom à la tâche." : !isDate(due.value) ? "Choisis une date." : checked().length === 0 ? "Choisis au moins une personne." : "";
    if (problem) {
      error.textContent = problem;
      error.hidden = false;
      return;
    }
    // Sans changement de date ni de rythme, on garde le jour de départ (utile pour le 31 du mois).
    const same = task && task.due === due.value && task.every === every.value;
    const saved = {
      id: task?.id ?? newId(), name: label, every: every.value, due: due.value,
      start: same ? task.start : due.value, who: checked(), turn: turn.value,
    };
    $("sheet").close();
    commit({ ...home, tasks: task ? home.tasks.map((t) => (t.id === task.id ? saved : t)) : [...home.tasks, saved] });
  };
  const remove = () => {
    $("sheet").close();
    commit({ ...home, tasks: home.tasks.filter((t) => t.id !== task.id) }, `${task.name} : supprimée.`);
  };

  openSheet(el("form", { onsubmit: submit, noValidate: true },
    el("h2", {}, task ? "Modifier la tâche" : "Nouvelle tâche"),
    el("label", { class: "field" }, "Nom", name),
    el("label", { class: "field" }, "Rythme", every),
    el("label", { class: "field" }, "Prochaine fois", due),
    el("fieldset", {}, el("legend", {}, "Qui participe ?"),
      home.members.map((m, i) => el("label", { class: "check" }, boxes[i], el("span", {}, m.name)))),
    el("label", { class: "field" }, "C'est le tour de", turn),
    error,
    el("div", { class: "actions" },
      button("Annuler", () => $("sheet").close()),
      el("button", { type: "submit", class: "primary" }, "Enregistrer")),
    task && button("Supprimer cette tâche", remove, "link danger")));
}

/* Maison */

function houseView() {
  const input = el("input", { type: "text", maxLength: 30, autocomplete: "off", placeholder: "Prénom", "aria-label": "Prénom de la nouvelle personne" });
  const error = el("p", { class: "error", role: "alert", hidden: true });
  const add = (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    if (hasDuplicate([...home.members.map((m) => m.name), name])) {
      error.textContent = "Ce prénom est déjà pris. Ajoute une initiale.";
      error.hidden = false;
      return;
    }
    const used = home.members.map((m) => m.tone);
    const free = TONES.findIndex((_, i) => !used.includes(i));
    commit(addMember(home, { id: newId(), name, tone: free < 0 ? home.members.length : free }), `${name} rejoint la maison.`);
  };
  const remove = (m) => commit(removeMember(home, m.id), `${m.name} ne fait plus partie de la maison.`);
  const wipe = () => {
    if (confirm("Effacer la maison, les tâches et les repas de cet appareil ? C'est définitif.")) commit(null);
  };
  const dishes = [...allDishes()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const setHabit = (id, level) => {
    home.often = [...home.often.filter((d) => d !== id), ...(level === "often" ? [id] : [])];
    home.hiddenDishes = [...home.hiddenDishes.filter((d) => d !== id), ...(level === "never" ? [id] : [])];
    save();
    hideToast(); // une annulation plus ancienne effacerait ce réglage
    summary.textContent = dishCount();
  };
  const habit = (d) => {
    const select = el("select", { class: "short", "aria-label": `${d.name} : à quelle fréquence`, onchange: (e) => setHabit(d.id, e.target.value) },
      el("option", { value: "often" }, "Souvent"), el("option", { value: "some" }, "Parfois"), el("option", { value: "never" }, "Jamais"));
    select.value = home.hiddenDishes.includes(d.id) ? "never" : home.often.includes(d.id) ? "often" : "some";
    return select;
  };
  const dishCount = () => `${allDishes().length} plats, dont ${allDishes().filter((d) => home.often.includes(d.id)).length} souvent`;
  const summary = el("summary", {}, dishCount());

  return [
    el("h1", {}, "Maison"),
    el("h2", {}, "Les habitants"),
    el("ul", { class: "list" }, home.members.map((m) => el("li", {},
      avatar(m), el("p", { class: "grow name" }, m.name),
      home.members.length > 1 && button("Retirer", () => remove(m), "", { "aria-label": `Retirer ${m.name}` })))),
    el("form", { class: "inline", onsubmit: add }, input, el("button", { type: "submit" }, "Ajouter")),
    error,
    el("h2", {}, "Le frigo et le placard"),
    el("p", { class: "soft" }, home.stock.length ? `Vous avez : ${home.stock.join(", ")}.` : "Rien de coché pour l'instant."),
    el("div", { class: "actions" }, button("Mettre à jour", () => openStock(() => { $("vote").close(); render(); }, "Terminé"))),
    el("h2", {}, "Vos plats"),
    el("p", { class: "soft" }, "Ceux que vous mangez souvent sont proposés en premier. « Jamais » les retire."),
    el("div", { class: "actions" }, button("Ajouter un plat", () => openDish())),
    el("details", { class: "empty", style: "margin-top: .9rem" }, summary,
      dishes.map((d) => el("div", { class: "check" },
        el("span", {}, `${d.emoji} ${d.name}`),
        d.custom && button("Modifier", () => openDish(d), "link", { "aria-label": `Modifier ${d.name}` }),
        habit(d)))),
    el("h2", {}, "Cet appareil"),
    el("p", { class: "soft" }, "Tout est enregistré ici, dans ce navigateur. Rien n'est partagé avec un autre téléphone."),
    el("div", { class: "actions" }, button("Tout effacer", wipe, "danger")),
  ];
}

function openDish(dish) {
  const name = el("input", { type: "text", maxLength: 60, autocomplete: "off", value: dish?.name ?? "" });
  const minutes = el("input", { type: "number", min: 1, max: 600, value: dish ? dish.minutes ?? "" : 30, inputMode: "numeric" });
  const items = el("input", { type: "text", maxLength: 300, autocomplete: "off", placeholder: "riz, tomates, œufs", value: dish?.items.join(", ") ?? "" });
  const veg = el("input", { type: "checkbox", checked: dish?.veg ?? false });
  const error = el("p", { class: "error", role: "alert", hidden: true });
  const submit = (event) => {
    event.preventDefault();
    const label = name.value.trim();
    const time = minutes.value === "" ? null : Number(minutes.value);
    const taken = label && hasDuplicate([...allDishes().filter((d) => d.id !== dish?.id).map((d) => d.name), label]);
    const problem = !label ? "Donne un nom au plat." : taken ? "Ce plat est déjà dans la liste."
      : time !== null && !(Number.isInteger(time) && time >= 1 && time <= 600) ? "Indique une durée entre 1 et 600 minutes." : "";
    if (problem) {
      error.textContent = problem;
      error.hidden = false;
      return;
    }
    const saved = newDish(label, { minutes: time, veg: veg.checked, items: parseItems(items.value), ...(dish && { id: dish.id }) });
    $("sheet").close();
    commit(dish
      ? { ...home, customDishes: home.customDishes.map((d) => (d.id === dish.id ? saved : d)) }
      : { ...home, customDishes: [...home.customDishes, saved], often: [...home.often, saved.id] },
    dish ? "" : `${label} : ajouté à vos plats.`);
  };
  const remove = () => {
    $("sheet").close();
    commit({ ...home, customDishes: home.customDishes.filter((d) => d.id !== dish.id), often: home.often.filter((d) => d !== dish.id) }, `${dish.name} : supprimé.`);
  };
  openSheet(el("form", { onsubmit: submit, noValidate: true },
    el("h2", {}, dish ? "Modifier le plat" : "Nouveau plat"),
    el("label", { class: "field" }, "Nom", name),
    el("label", { class: "field" }, "Durée en minutes (facultatif)", minutes),
    el("label", { class: "field" }, "Ingrédients indispensables, séparés par des virgules", items),
    el("label", { class: "check" }, veg, el("span", {}, "Végétarien")),
    error,
    el("div", { class: "actions" }, button("Annuler", () => $("sheet").close()), el("button", { type: "submit", class: "primary" }, dish ? "Enregistrer" : "Ajouter")),
    dish && button("Supprimer ce plat", remove, "link danger")));
}

$("tabs").addEventListener("click", (event) => {
  const target = event.target.closest("[data-tab]");
  if (!target) return;
  tab = target.dataset.tab;
  render();
  scrollTo(0, 0);
});

// Page laissée ouverte la nuit, ou modifiée dans un autre onglet.
function refreshDay() {
  if (!document.hidden && home && shownDay !== today()) render();
}
document.addEventListener("visibilitychange", refreshDay);
setInterval(refreshDay, 60000);
window.addEventListener("storage", (event) => {
  if (event.key !== STORE && event.key !== null) return;
  home = load();
  hideToast();
  render();
});

render();
