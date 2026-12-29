"use strict";
// Dates, tours et votes. Rien ici ne touche à la page.
// Les dates sont des textes "AAAA-MM-JJ", calculées en UTC pour ignorer l'heure d'été.

const FREQUENCIES = {
  daily: { label: "tous les jours", days: 1 },
  twodays: { label: "tous les 2 jours", days: 2 },
  weekly: { label: "chaque semaine", days: 7 },
  twoweeks: { label: "toutes les 2 semaines", days: 14 },
  monthly: { label: "chaque mois", months: 1 },
};

const DECK_SIZE = 8;
const RECENT_DAYS = 7;

function toDay(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

function toIso(day) {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}

function addDays(iso, count) {
  return toIso(toDay(iso) + count);
}

function daysBetween(from, to) {
  return toDay(to) - toDay(from);
}

function isDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(toDay(value)) && toIso(toDay(value)) === value;
}

// Le 31 tombe le dernier jour des mois plus courts, puis revient au 31.
function addMonths(iso, count) {
  const [y, m, d] = iso.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m + count, 0)).getUTCDate();
  return toIso(Date.UTC(y, m - 1 + count, Math.min(d, lastDay)) / 86400000);
}

// Première date du rythme, compté depuis `start`, strictement après `after`.
function nextOccurrence(start, every, after) {
  if (start > after) return start;
  const { days, months } = FREQUENCIES[every];
  if (days) {
    return addDays(start, (Math.floor(daysBetween(start, after) / days) + 1) * days);
  }
  const [y1, m1] = start.split("-").map(Number);
  const [y2, m2] = after.split("-").map(Number);
  let count = Math.max(0, Math.floor(((y2 - y1) * 12 + m2 - m1) / months)) * months;
  while (addMonths(start, count) <= after) count += months;
  return addMonths(start, count);
}

function nextTurn(who, current) {
  if (who.length === 0) return null;
  return who[(who.indexOf(current) + 1) % who.length];
}

// Si quelqu'un d'autre dépanne, la personne prévue garde son tour pour la fois suivante.
function completeTask(task, by, today) {
  const after = task.due > today ? task.due : today;
  return {
    ...task,
    due: nextOccurrence(task.start, task.every, after),
    turn: by === task.turn ? nextTurn(task.who, task.turn) : task.turn,
  };
}

function addMember(home, member) {
  const everyone = home.members.map((m) => m.id);
  return {
    ...home,
    members: [...home.members, member],
    // Les tâches faites par tout le monde accueillent aussi la nouvelle personne.
    tasks: home.tasks.map((task) => {
      if (!everyone.every((id) => task.who.includes(id))) return task;
      return { ...task, who: [...task.who, member.id], turn: task.turn ?? member.id };
    }),
  };
}

function removeMember(home, id) {
  return {
    ...home,
    members: home.members.filter((m) => m.id !== id),
    tasks: home.tasks.map((task) => {
      if (!task.who.includes(id)) return task;
      const who = task.who.filter((other) => other !== id);
      const heir = task.turn === id ? nextTurn(task.who, id) : task.turn;
      return { ...task, who, turn: who.includes(heir) ? heir : who[0] ?? null };
    }),
  };
}

function shuffle(list, random = Math.random) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function lastEaten(dinners, dishId) {
  return dinners.reduce((last, d) => (d.dishId === dishId && d.date > last ? d.date : last), "");
}

// Autres façons d'écrire un ingrédient de la liste, une fois simplifiées par `ingredientKey`.
const ALIASES = {
  spaghetti: "pate", macaroni: "pate", penne: "pate", coquillette: "pate", tagliatelle: "pate",
  oeuf: "oeuf", patate: "pomme de terre", "pdt": "pomme de terre",
  "blanc de poulet": "poulet", "filet de poulet": "poulet", "escalope de poulet": "poulet",
  "steak hache": "boeuf hache", "viande hachee": "boeuf hache", steak: "boeuf",
  gruyere: "fromage rape", emmental: "fromage rape", cheddar: "fromage en tranche",
  "tomate concassee": "sauce tomate", "coulis de tomate": "sauce tomate", "passata": "sauce tomate",
  "creme fraiche": "creme", "tomate cerise": "tomate", "pave de saumon": "saumon",
  "saucisse fumee": "saucisse", "salade verte": "salade", "lentille corail": "lentille",
};

// Compare « Œufs » et « oeuf », « Tomates cerises » et « tomate », etc.
function ingredientKey(text) {
  const key = text.toLocaleLowerCase("fr").replaceAll("œ", "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/[sx]$/, "") : w)).join(" ");
  return Object.hasOwn(ALIASES, key) ? ALIASES[key] : key;
}

function splitByStock(names, stock) {
  const keys = new Set(stock.map(ingredientKey));
  return {
    have: names.filter((n) => keys.has(ingredientKey(n))),
    missing: names.filter((n) => !keys.has(ingredientKey(n))),
  };
}

function toggleStock(stock, name, on) {
  const rest = stock.filter((s) => ingredientKey(s) !== ingredientKey(name));
  return on ? [...rest, name] : rest;
}

// Plus la note est haute, plus le plat colle au frigo et aux habitudes.
function scoreDish(dish, { stock = [], often = [], tastes = {}, dinners = [] }, today) {
  let score = 0;
  if (stock.length > 0) {
    // Sans ingrédients connus, on ne peut pas savoir : on compte un manquant.
    const missing = dish.items.length ? splitByStock(dish.items, stock).missing.length : 1;
    score -= 2 * Math.min(missing, 4);
  }
  if (often.includes(dish.id)) score += 3;
  const since = addDays(today, -60);
  score += Math.min(2, dinners.filter((d) => d.dishId === dish.id && d.date >= since).length * 0.5);
  const { yes = 0, no = 0 } = tastes[dish.id] ?? {};
  score += 3 * ((yes + 1) / (yes + no + 2) - 0.5);
  return score;
}

// Les plats les mieux notés d'abord, avec un peu de hasard pour varier.
// Les plats mangés ces derniers jours ne reviennent que s'il n'y a pas assez de choix.
function buildDeck(dishes, context, today, { quick = false, veg = false, noShopping = false } = {}, random = Math.random) {
  const { dinners = [], stock = [] } = context;
  const limit = addDays(today, -RECENT_DAYS);
  const pool = dishes
    .filter((d) => (!quick || (d.minutes && d.minutes <= 20)) && (!veg || d.veg))
    .filter((d) => !noShopping || (d.items.length > 0 && splitByStock(d.items, stock).missing.length === 0))
    .map((dish) => ({ dish, last: lastEaten(dinners, dish.id), score: scoreDish(dish, context, today) + random() * 1.5 }));
  const fresh = pool.filter((p) => p.last < limit).sort((a, b) => b.score - a.score);
  const recent = pool.filter((p) => p.last >= limit).sort((a, b) => (a.last < b.last ? -1 : a.last > b.last ? 1 : 0));
  return [...fresh, ...recent].slice(0, DECK_SIZE).map((p) => p.dish);
}

// Retient les goûts de la maison à partir d'un vote.
function learnTastes(tastes, deck, votes) {
  const next = { ...tastes };
  for (const { id } of deck) {
    const yes = votes.filter((v) => v.includes(id)).length;
    const old = next[id] ?? { yes: 0, no: 0 };
    next[id] = { yes: old.yes + yes, no: old.no + votes.length - yes };
  }
  return next;
}

// Les viandes, poissons et légumes des repas passés ont sans doute été cuisinés : on les retire du stock.
function clearCooked(home, perishable, today) {
  const cooked = home.dinners.filter((d) => d.date < today && !d.cleared).flatMap((d) => d.items ?? []);
  const keys = new Set(cooked.map(ingredientKey).filter((k) => perishable.some((p) => ingredientKey(p) === k)));
  const removed = home.stock.filter((s) => keys.has(ingredientKey(s)));
  return {
    removed,
    home: {
      ...home,
      stock: home.stock.filter((s) => !removed.includes(s)),
      dinners: home.dinners.map((d) => (d.date < today && !d.cleared ? { ...d, cleared: true } : d)),
    },
  };
}

// `votes` : un tableau de plats acceptés (ids) par personne. À égalité, l'ordre du paquet tranche : le plat qui colle le mieux au frigo et aux habitudes.
function rankDishes(deck, votes) {
  return deck
    .map((dish) => ({ dish, yes: votes.filter((v) => v.includes(dish.id)).length }))
    .filter((r) => r.yes > 0)
    .sort((a, b) => b.yes - a.yes);
}

// Remet d'aplomb des données enregistrées. Renvoie null si elles sont inutilisables.
function cleanHome(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.members) || !Array.isArray(raw.tasks)) return null;
  const members = raw.members.filter((m) => m && typeof m.id === "string" && typeof m.name === "string");
  const ids = members.map((m) => m.id);
  const list = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);
  return {
    members,
    tasks: raw.tasks
      .filter((t) => t && typeof t.name === "string" && Object.hasOwn(FREQUENCIES, t.every) && isDate(t.start) && isDate(t.due))
      .map((t) => {
        const who = list(t.who).filter((id) => ids.includes(id));
        return { ...t, who, turn: who.includes(t.turn) ? t.turn : who[0] ?? null };
      }),
    log: list(raw.log).filter((e) => isDate(e.date)),
    dinners: list(raw.dinners).filter((d) => isDate(d.date)),
    customDishes: list(raw.customDishes).filter((d) => typeof d.id === "string" && typeof d.name === "string")
      .map((d) => ({ ...d, items: list(d.items), extra: list(d.extra) })),
    hiddenDishes: list(raw.hiddenDishes),
    often: list(raw.often),
    stock: list(raw.stock).filter((s) => typeof s === "string"),
    tastes: raw.tastes && typeof raw.tastes === "object" && !Array.isArray(raw.tastes) ? raw.tastes : {},
    askedHabits: raw.askedHabits === true,
  };
}
