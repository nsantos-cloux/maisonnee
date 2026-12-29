"use strict";
// Les ingrédients à cocher, par rayon. Les plats plus bas utilisent exactement ces noms.

const INGREDIENTS = [
  { name: "Viandes et poissons", perishable: true, items: ["poulet", "bœuf haché", "bœuf", "lardons", "jambon", "saucisses", "charcuterie", "saumon", "poisson pané", "nuggets"] },
  { name: "Légumes", perishable: true, items: ["pommes de terre", "oignon", "ail", "tomates", "carottes", "poivron", "courgettes", "aubergine", "brocoli", "épinards", "champignons", "haricots verts", "salade", "concombre", "avocat", "courge", "chou kale", "citron"] },
  { name: "Œufs, lait et fromages", items: ["œufs", "lait", "beurre", "crème", "yaourt", "fromage râpé", "fromage en tranches", "parmesan", "mozzarella", "feta", "fromage à raclette"] },
  { name: "Placard et congélateur", items: ["pâtes", "riz", "nouilles", "gnocchis", "semoule", "lentilles", "pois chiches", "haricots rouges", "maïs", "petits pois", "thon", "sauce tomate", "lait de coco", "pesto", "sauce soja", "curry", "farine", "bouillon", "olives", "frites"] },
  { name: "Pains et pâtes à garnir", items: ["pain", "pain de mie", "pains à burger", "pains pita", "tortillas", "pâte à pizza", "pâte brisée", "plaques de lasagnes", "falafels", "houmous"] },
];

// id, emoji, nom, minutes, végétarien, ingrédients. Un « ? » marque un ingrédient dont on peut se passer.
const DISHES = [
  ["pesto", "🍝", "Pâtes au pesto", 15, true, "pâtes, pesto, parmesan?, tomates?"],
  ["tomate", "🍝", "Pâtes à la sauce tomate", 15, true, "pâtes, sauce tomate, fromage râpé?, ail?"],
  ["thonpates", "🐟", "Pâtes au thon", 15, false, "pâtes, thon, sauce tomate, oignon?"],
  ["carbonara", "🥓", "Pâtes carbonara", 20, false, "pâtes, lardons, œufs, parmesan?"],
  ["bolognaise", "🍝", "Pâtes bolognaise", 40, false, "pâtes, bœuf haché, sauce tomate, oignon?, carottes?"],
  ["patessaumon", "🐟", "Pâtes au saumon", 20, false, "pâtes, saumon, crème, citron?"],
  ["patescourgettes", "🥒", "Pâtes aux courgettes", 25, true, "pâtes, courgettes, crème, parmesan?, ail?"],
  ["patesjambon", "🧀", "Gratin de pâtes au jambon", 35, false, "pâtes, jambon, crème, fromage râpé"],
  ["lasagnes", "🧀", "Lasagnes", 75, false, "plaques de lasagnes, bœuf haché, sauce tomate, lait, farine, beurre, fromage râpé?"],
  ["gnocchis", "🥔", "Gnocchis aux épinards", 15, true, "gnocchis, épinards, crème, parmesan?"],
  ["risotto", "🍄", "Risotto aux champignons", 40, true, "riz, champignons, parmesan, bouillon, oignon?"],
  ["pizza", "🍕", "Pizza maison", 35, true, "pâte à pizza, sauce tomate, mozzarella, champignons?, olives?"],
  ["quiche", "🥧", "Quiche lorraine", 50, false, "pâte brisée, lardons, œufs, crème"],
  ["tartelegumes", "🥧", "Tarte aux légumes", 50, true, "pâte brisée, œufs, crème, courgettes, fromage râpé?"],
  ["omelette", "🍳", "Omelette", 15, true, "œufs, fromage râpé?, champignons?, salade?"],
  ["oeufspatates", "🍳", "Œufs au plat et pommes de terre", 30, true, "œufs, pommes de terre, salade?"],
  ["shakshuka", "🍅", "Shakshuka", 30, true, "œufs, sauce tomate, poivron, oignon?, pain?"],
  ["croque", "🥪", "Croque-monsieur", 15, false, "pain de mie, jambon, fromage en tranches, salade?"],
  ["painperdu", "🥪", "Tartines gratinées", 15, true, "pain, tomates, mozzarella, salade?"],
  ["burger", "🍔", "Burgers maison", 25, false, "pains à burger, bœuf haché, fromage en tranches, salade?, tomates?, frites?"],
  ["hachefrites", "🍟", "Steak haché et frites", 25, false, "bœuf haché, frites, salade?"],
  ["nuggets", "🍗", "Nuggets et frites", 25, false, "nuggets, frites, salade?"],
  ["hachis", "🥔", "Hachis parmentier", 60, false, "bœuf haché, pommes de terre, lait, oignon?, fromage râpé?"],
  ["jambonpuree", "🥔", "Jambon et purée", 30, false, "jambon, pommes de terre, lait, beurre?"],
  ["gratin", "🥔", "Gratin dauphinois", 75, true, "pommes de terre, crème, lait, ail?, salade?"],
  ["poelee", "🥓", "Poêlée de pommes de terre aux lardons", 30, false, "pommes de terre, lardons, oignon?"],
  ["wraps", "🌯", "Wraps au poulet", 20, false, "tortillas, poulet, salade, tomates?, yaourt?"],
  ["tacos", "🌮", "Tacos aux haricots rouges", 20, true, "tortillas, haricots rouges, maïs, avocat?, tomates?"],
  ["quesadillas", "🫓", "Quesadillas", 15, true, "tortillas, fromage râpé, poivron?, maïs?"],
  ["chili", "🌶️", "Chili sin carne", 40, true, "haricots rouges, sauce tomate, riz, poivron?, maïs?"],
  ["chilicarne", "🌶️", "Chili con carne", 45, false, "bœuf haché, haricots rouges, sauce tomate, riz, poivron?"],
  ["curry", "🍛", "Curry de pois chiches", 30, true, "pois chiches, lait de coco, curry, riz, épinards?"],
  ["dal", "🥣", "Dal de lentilles", 35, true, "lentilles, lait de coco, curry, riz, oignon?"],
  ["pouletcurry", "🍛", "Poulet au curry", 35, false, "poulet, curry, crème, riz, oignon?"],
  ["pouletriz", "🍗", "Poulet, riz et haricots verts", 30, false, "poulet, riz, haricots verts, citron?"],
  ["rizsaute", "🍚", "Riz sauté aux œufs", 20, true, "riz, œufs, sauce soja, petits pois?, carottes?"],
  ["nouilles", "🍜", "Nouilles sautées au poulet", 20, false, "nouilles, poulet, sauce soja, carottes?, poivron?"],
  ["wokboeuf", "🥡", "Bœuf sauté au brocoli", 25, false, "bœuf, brocoli, sauce soja, riz"],
  ["bibimbap", "🥢", "Bol de riz, œuf et légumes", 30, true, "riz, œufs, carottes, concombre?, épinards?, sauce soja?"],
  ["saladeriz", "🥗", "Salade de riz au thon", 25, false, "riz, thon, tomates, maïs?, olives?"],
  ["saumon", "🐟", "Saumon et brocoli", 25, false, "saumon, brocoli, riz?, citron?"],
  ["poisson", "🐠", "Poisson pané et purée", 30, false, "poisson pané, pommes de terre, lait, citron?"],
  ["pouletroti", "🍗", "Poulet au four et pommes de terre", 60, false, "poulet, pommes de terre, ail?"],
  ["saucisses", "🌭", "Saucisses et lentilles", 40, false, "saucisses, lentilles, carottes?, oignon?"],
  ["saucissespuree", "🌭", "Saucisses et purée", 30, false, "saucisses, pommes de terre, lait, beurre?"],
  ["couscous", "🥘", "Couscous de légumes", 45, true, "semoule, pois chiches, carottes, courgettes, bouillon?"],
  ["ratatouille", "🍆", "Ratatouille", 50, true, "aubergine, courgettes, tomates, poivron?, oignon?, riz?"],
  ["stamppot", "🥬", "Stamppot", 35, false, "pommes de terre, chou kale, saucisses, beurre?"],
  ["soupe", "🎃", "Soupe de courge", 40, true, "courge, oignon, crème?, pain?"],
  ["soupelegumes", "🥣", "Soupe de légumes", 40, true, "carottes, pommes de terre, oignon, bouillon?, pain?"],
  ["cesar", "🥗", "Salade au poulet", 20, false, "salade, poulet, parmesan?, pain?, tomates?"],
  ["grecque", "🫒", "Salade grecque", 15, true, "concombre, tomates, feta, olives?, pains pita?"],
  ["falafels", "🧆", "Falafels et houmous", 20, true, "falafels, houmous, pains pita, salade?, tomates?"],
  ["crepes", "🥞", "Crêpes salées", 35, false, "farine, œufs, lait, jambon, fromage râpé?"],
  ["raclette", "🫕", "Raclette", 35, false, "fromage à raclette, pommes de terre, charcuterie"],
].map(([id, emoji, name, minutes, veg, text]) => {
  const all = text.split(", ");
  return {
    id, emoji, name, minutes, veg,
    items: all.filter((i) => !i.endsWith("?")),
    extra: all.filter((i) => i.endsWith("?")).map((i) => i.slice(0, -1)),
  };
});

// Les tâches proposées à la création de la maison. `on` : cochée au départ.
const STARTER_TASKS = [
  { name: "Vaisselle", every: "daily", on: true },
  { name: "Sortir les poubelles", every: "weekly", on: true },
  { name: "Passer l'aspirateur", every: "weekly", on: true },
  { name: "Nettoyer la salle de bain", every: "weekly", on: true },
  { name: "Faire les courses", every: "weekly", on: false },
  { name: "Lancer une lessive", every: "weekly", on: false },
  { name: "Changer les draps", every: "twoweeks", on: false },
  { name: "Nettoyer le frigo", every: "monthly", on: false },
];
