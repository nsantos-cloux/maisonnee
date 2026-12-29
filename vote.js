"use strict";
// Le choix du repas : on se passe le téléphone, chacun dit oui ou non aux mêmes plats.

let voteKeys = null;
$("vote").addEventListener("keydown", (event) => voteKeys?.(event));
$("vote").addEventListener("close", () => { voteKeys = null; });

function showVote(...content) {
  voteKeys = null;
  $("vote").replaceChildren(el("div", { class: "vote" }, ...content.flat().filter(Boolean)));
  if (!$("vote").open) $("vote").showModal();
  $("vote").scrollTop = 0;
}

// Des boutons à cocher, plus rapides qu'une liste sur un téléphone.
function chip(text, on, onchange) {
  const node = button(text, () => {
    const next = node.getAttribute("aria-pressed") !== "true";
    node.setAttribute("aria-pressed", String(next));
    onchange(next);
  }, "chip", { "aria-pressed": String(on) });
  return node;
}

// Le parcours : habitudes (la première fois), frigo, réglages, puis vote.
function startMeal() {
  hideToast();
  const goStock = () => openStock(() => openVote(), "Continuer");
  if (home.askedHabits || home.often.length > 0) goStock();
  else openHabits(goStock);
}

function openHabits(done) {
  const finish = () => {
    home.askedHabits = true;
    save();
    done();
  };
  showVote(
    el("div", { class: "head" }, el("h2", {}, "Vous mangez quoi d'habitude ?"), quitVote()),
    el("p", { class: "soft" }, "Touche les plats qui reviennent souvent chez vous. On ne te le demande qu'une fois ; tu pourras ajouter les tiens dans l'onglet Maison."),
    el("div", { class: "chips" }, activeDishes().map((d) => chip(`${d.emoji} ${d.name}`, home.often.includes(d.id), (on) => {
      home.often = on ? [...home.often, d.id] : home.often.filter((id) => id !== d.id);
      save();
    }))),
    el("div", { class: "foot" }, button("Continuer", finish, "primary wide")));
}

function openStock(done, label) {
  hideToast();
  const perishable = INGREDIENTS.filter((g) => g.perishable).flatMap((g) => g.items);
  const cleared = clearCooked(home, perishable, today());
  home = cleared.home;
  save();

  const has = (name) => splitByStock([name], home.stock).have.length > 0;
  const stockChip = (name) => chip(name, has(name), (on) => {
    home.stock = toggleStock(home.stock, name, on);
    save();
  });
  const listed = new Set(INGREDIENTS.flatMap((g) => g.items).map(ingredientKey));
  const others = el("div", { class: "chips" }, home.stock.filter((s) => !listed.has(ingredientKey(s))).map(stockChip));
  const chips = new Map();
  const groups = INGREDIENTS.map((g) => el("section", {}, el("h3", {}, g.name),
    el("div", { class: "chips" }, g.items.map((name) => {
      const node = stockChip(name);
      chips.set(ingredientKey(name), node);
      return node;
    }))));
  const input = el("input", { type: "text", maxLength: 40, autocomplete: "off", placeholder: "Autre chose", "aria-label": "Ajouter un autre ingrédient" });
  const add = (event) => {
    event.preventDefault();
    for (const name of parseItems(input.value)) {
      const existing = chips.get(ingredientKey(name));
      if (existing) existing.setAttribute("aria-pressed", "true");
      else if (!has(name)) others.append(chip(name, true, (on) => { home.stock = toggleStock(home.stock, name, on); save(); }));
      home.stock = toggleStock(home.stock, name, true);
    }
    save();
    input.value = "";
  };

  showVote(
    el("div", { class: "head" }, el("h2", {}, "Qu'est-ce qu'il y a à la maison ?"), quitVote()),
    el("p", { class: "soft" }, "Touche ce que vous avez. C'est gardé pour la prochaine fois."),
    cleared.removed.length > 0 && el("p", { class: "note" }, `Retiré, car déjà cuisiné : ${cleared.removed.join(", ")}. Retouche ce qu'il en reste.`),
    groups,
    el("section", {}, el("h3", {}, "Le reste"), others,
      el("form", { class: "inline", onsubmit: add }, input, el("button", { type: "submit" }, "Ajouter"))),
    el("div", { class: "foot" }, button(label, done, "primary wide")));
}

// Pourquoi ce plat est proposé.
function reasons(dish) {
  const lines = [];
  if (home.stock.length > 0 && dish.items.length > 0) {
    const { missing } = splitByStock(dish.items, home.stock);
    lines.push(missing.length === 0 ? "✅ Vous avez l'essentiel" : `🛒 Il manque : ${missing.join(", ")}`);
  }
  if (home.often.includes(dish.id)) lines.push("⭐ Un de vos habituels");
  return lines;
}

const quitVote = () => button("Quitter", () => $("vote").close());

function openVote(previous) {
  const boxes = home.members.map((m) => el("input", {
    type: "checkbox", checked: previous ? previous.voters.includes(m.id) : true, onchange: refresh,
  }));
  const quick = el("input", { type: "checkbox", checked: previous?.options.quick ?? false, onchange: refresh });
  const veg = el("input", { type: "checkbox", checked: previous?.options.veg ?? false, onchange: refresh });
  const canCook = home.stock.length > 0;
  const noShopping = el("input", { type: "checkbox", checked: canCook && (previous?.options.noShopping ?? false), disabled: !canCook, onchange: refresh });
  const start = el("button", { type: "submit", class: "primary wide" }, "Commencer");
  const problem = el("p", { class: "error", role: "status" });
  const voters = () => home.members.filter((_, i) => boxes[i].checked).map((m) => m.id);
  const options = () => ({ quick: quick.checked, veg: veg.checked, noShopping: noShopping.checked });
  // Les plats du tour précédent comptent comme récents, pour que « Refaire » en propose d'autres.
  const avoid = [
    ...home.dinners.filter((d) => d.date !== today()),
    ...(previous?.deck ?? []).map((d) => ({ date: today(), dishId: d.id })),
  ];
  const deck = () => buildDeck(activeDishes(), { ...home, dinners: avoid }, today(), options());

  function refresh() {
    problem.textContent = voters().length === 0 ? "Choisis au moins une personne."
      : deck().length < 2 ? (noShopping.checked
        ? "Pas assez de plats faisables avec ce que vous avez. Enlève « Sans faire de courses »."
        : "Pas assez de plats avec ces choix. Enlève un filtre.") : "";
    start.disabled = problem.textContent !== "";
  }

  showVote(
    el("div", { class: "head" }, el("h2", {}, "On mange quoi ce soir ?"), quitVote()),
    el("form", { onsubmit: (e) => { e.preventDefault(); passTo({ deck: deck(), voters: voters(), options: options(), votes: [] }); } },
      el("fieldset", {}, el("legend", {}, "Qui mange ici ?"),
        home.members.map((m, i) => el("label", { class: "check" }, boxes[i], el("span", {}, m.name)))),
      el("fieldset", {}, el("legend", {}, "Ce soir, plutôt"),
        el("label", { class: "check" }, quick, el("span", {}, "Rapide, 20 minutes maximum")),
        el("label", { class: "check" }, veg, el("span", {}, "Végétarien")),
        el("label", { class: "check" }, noShopping, el("span", {}, canCook ? "Sans faire de courses" : "Sans faire de courses (coche d'abord ce que vous avez)"))),
      problem,
      el("div", { class: "actions" }, start)));
  refresh();
}

function passTo(round) {
  const person = member(round.voters[round.votes.length]);
  const go = button("C'est moi, on y va", () => showCard(round, shuffle(round.deck), []), "primary wide");
  if (round.voters.length === 1) return go.click();
  showVote(
    el("div", { class: "head" }, el("p", { class: "soft" }, `Personne ${round.votes.length + 1} sur ${round.voters.length}`), quitVote()),
    el("div", { class: "center" }, avatar(person), el("h2", {}, `Passe le téléphone à ${person.name}`),
      el("p", { class: "soft" }, "Les choix des autres restent cachés jusqu'à la fin.")),
    go);
  go.focus();
}

function showCard(round, cards, liked) {
  const index = round.deck.length - cards.length;
  const dish = cards[0];
  const card = el("div", { class: "swipe" },
    el("div", { class: "emoji", "aria-hidden": "true" }, dish.emoji),
    el("p", { class: "name", "aria-live": "polite" }, dish.name),
    el("p", {}, [dish.minutes && `${dish.minutes} min`, dish.veg && "végétarien"].filter(Boolean).join(", ")),
    reasons(dish).map((line) => el("p", { class: "why" }, line)));
  let answered = false;

  const answer = (yes) => {
    if (answered) return;
    answered = true;
    const next = yes ? [...liked, dish.id] : liked;
    card.classList.add("leave");
    card.style.transform = `translateX(${yes ? 120 : -120}%) rotate(${yes ? 12 : -12}deg)`;
    setTimeout(() => {
      if (!$("vote").open) return;
      if (cards.length > 1) return showCard(round, cards.slice(1), next);
      const done = { ...round, votes: [...round.votes, next] };
      if (done.votes.length < done.voters.length) passTo(done);
      else showResult(done);
    }, 160);
  };

  let startX = null;
  let shift = 0;
  card.addEventListener("pointerdown", (e) => {
    startX = e.clientX;
    shift = 0;
    card.classList.remove("back");
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener("pointermove", (e) => {
    if (startX === null || answered) return;
    shift = e.clientX - startX;
    card.style.transform = `translateX(${shift}px) rotate(${shift / 25}deg)`;
  });
  const release = (cancelled) => {
    if (startX === null || answered) return;
    startX = null;
    if (!cancelled && Math.abs(shift) > 80) return answer(shift > 0);
    card.classList.add("back");
    card.style.transform = "";
  };
  card.addEventListener("pointerup", () => release(false));
  card.addEventListener("pointercancel", () => release(true));

  showVote(
    el("div", { class: "head" },
      el("p", { class: "soft" }, `${memberName(round.voters[round.votes.length])}, plat ${index + 1} sur ${round.deck.length}`), quitVote()),
    el("div", { class: "center" }, card),
    el("div", { class: "choices" }, button("👎 Non", () => answer(false)), button("👍 Oui", () => answer(true), "primary")));
  voteKeys = (event) => {
    if (event.key === "ArrowLeft") answer(false);
    if (event.key === "ArrowRight") answer(true);
  };
}

function showResult(round) {
  home = { ...home, tastes: learnTastes(home.tastes, round.deck, round.votes) };
  save();
  const ranked = rankDishes(round.deck, round.votes);
  const total = round.voters.length;
  const again = button("Refaire avec d'autres plats", () => openVote(round), "wide");
  const score = (yes) => (total > 1 ? `${yes} oui sur ${total}` : "");

  if (ranked.length === 0) {
    showVote(
      el("div", { class: "head" }, el("p"), quitVote()),
      el("div", { class: "center" }, el("h2", {}, "Aucun plat n'a plu"), el("p", { class: "soft" }, "Refaites un tour, le tirage changera.")),
      again);
    return;
  }

  const choose = ({ dish, yes }) => {
    $("vote").close();
    setDinner(dish, { yes, voters: total });
  };
  const [best, ...rest] = ranked;
  showVote(
    el("div", { class: "head" }, el("p", { class: "soft" }, best.yes === total && total > 1 ? "Tout le monde a dit oui" : "Le plat qui plaît le plus"), quitVote()),
    el("div", { class: "center" },
      el("div", { class: "swipe", style: "cursor: default" },
        el("div", { class: "emoji", "aria-hidden": "true" }, best.dish.emoji),
        el("h2", { class: "name" }, best.dish.name),
        el("p", {}, [best.dish.minutes && `${best.dish.minutes} min`, score(best.yes)].filter(Boolean).join(", ")),
        reasons(best.dish).map((line) => el("p", { class: "why" }, line))),
      rest.length > 0 && el("div", { class: "others" },
        el("p", { class: "soft" }, "Ou bien"),
        el("ul", { class: "list" }, rest.slice(0, 2).map((r) => el("li", {},
          el("div", { class: "grow" }, el("p", { class: "name" }, `${r.dish.emoji} ${r.dish.name}`), [score(r.yes), ...reasons(r.dish)].filter(Boolean).map((line) => el("p", { class: "soft" }, line))),
          button("Choisir", () => choose(r), "", { "aria-label": `Choisir ${r.dish.name}` })))))),
    el("div", { class: "actions" }, button("On mange ça", () => choose(best), "primary wide"), again));
}
