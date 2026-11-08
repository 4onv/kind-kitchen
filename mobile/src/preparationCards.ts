import type { Recipe, Term } from "./types";

export type PreparationCard = {
  id: string;
  kind: "cover" | "ingredient" | "tool" | "review";
  title: string;
  text: string;
};

/** Group preparation into four pages without shortening food requirements or amounts. */
export function preparationCards(recipe: Recipe, skills: readonly Term[] = []): PreparationCard[] {
  const allergyText = recipe.allergens.length
    ? `Contains: ${recipe.allergens.join(", ")}.`
    : "No allergens are listed for this recipe.";
  return [
    { id: "cover", kind: "cover", title: recipe.title, text: recipe.title },
    {
      id: "ingredients", kind: "ingredient", title: "Your ingredients",
      text: ["Your ingredients.", allergyText, "Check every ingredient label with your helper. If an ingredient is unsafe for you, choose another recipe.", ...recipe.ingredients.map(item => `${item.amount} of ${item.name}.`)].join(" "),
    },
    {
      id: "skills-tools", kind: "tool", title: "Skills and tools",
      text: ["Skills and tools.", ...(skills.length ? [`Skills to practise: ${skills.map(skill => skill.title).join(". ")}.`] : []), "You can open Learn for help.", `Find these tools: ${recipe.tools.join(". ")}.`].join(" "),
    },
    { id: "review", kind: "review", title: "Ready to cook?", text: "Check this recipe with your helper. Review every cooking step and safety note before you start." },
  ];
}
