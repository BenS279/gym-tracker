import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface UkCofidFood {
  food_code: string;
  name: string;
  group: string;
  protein: number | null;
  fat: number | null;
  carbs: number | null;
  cals: number | null;
  fibre?: number | null;
  description?: string | null;
  g?: string | null;
  g2?: string | null;
}

export interface UkCofidSearchResult {
  foodCode: string;
  name: string;
  category: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

let cachedFoods: UkCofidFood[] | null = null;

function dataFilePath(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.join(here, "../../data/uk-cofid-foods.json");
}

function num(value: number | null | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function loadUkCofidFoods(): UkCofidFood[] {
  if (cachedFoods) return cachedFoods;
  const raw = readFileSync(dataFilePath(), "utf8");
  const parsed = JSON.parse(raw) as UkCofidFood[];
  if (!Array.isArray(parsed)) {
    throw new Error("UK CoFID dataset is invalid.");
  }
  cachedFoods = parsed.filter((row) => row?.food_code && row?.name);
  return cachedFoods;
}

function normalizeSearchQuery(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

function searchScore(food: UkCofidFood, tokens: string[]): number {
  const name = food.name.toLowerCase();
  if (tokens.length === 0) return 0;

  if (name === tokens.join(" ")) return 1000;
  if (name.startsWith(tokens[0])) return 800;
  if (tokens.every((t) => name.includes(t))) return 600;
  if (tokens.some((t) => name.includes(t))) return 300;

  const category = `${food.g2 || ""} ${food.g || ""}`.toLowerCase();
  if (tokens.every((t) => category.includes(t))) return 200;

  return 0;
}

export function toSearchResult(food: UkCofidFood): UkCofidSearchResult {
  return {
    foodCode: food.food_code,
    name: food.name,
    category: food.g2 || food.g || food.group || "Food",
    kcalPer100g: num(food.cals),
    proteinPer100g: num(food.protein),
    carbsPer100g: num(food.carbs),
    fatPer100g: num(food.fat),
  };
}

export function searchUkCofidFoods(query: string, limit = 25): UkCofidSearchResult[] {
  const foods = loadUkCofidFoods();
  const tokens = normalizeSearchQuery(query);
  if (tokens.length === 0) return [];

  const scored = foods
    .map((food) => ({ food, score: searchScore(food, tokens) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.food.name.localeCompare(b.food.name, undefined, { sensitivity: "base" });
    })
    .slice(0, Math.min(Math.max(limit, 1), 50));

  return scored.map((entry) => toSearchResult(entry.food));
}

export function getUkCofidFoodByCode(foodCode: string): UkCofidSearchResult | null {
  const code = String(foodCode || "").trim();
  if (!code) return null;
  const food = loadUkCofidFoods().find((row) => row.food_code === code);
  return food ? toSearchResult(food) : null;
}

export function ukCofidRegisterMeta() {
  const foods = loadUkCofidFoods();
  return {
    source: "McCance & Widdowson Composition of Foods Integrated Dataset (CoFID)",
    licence: "Open Government Licence",
    foodCount: foods.length,
  };
}
