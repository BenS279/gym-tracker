import "dotenv/config";
import { searchLocalFoodRegister } from "../src/services/local-food-register.js";

async function main() {
  const results = await searchLocalFoodRegister("chicken breast", 5);
  console.log("Best match:", results[0]?.name ?? "(none)");
  console.log("Top 5:");
  results.forEach((r, i) => console.log(i + 1, r.name));
}

main();
