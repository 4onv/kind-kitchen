import { z } from "zod";
export const recipeSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(100),
  description: z.string().min(1).max(400),
  minutes: z.number().int().min(1).max(480),
  servings: z.number().int().min(1).max(30),
  ingredients: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        amount: z.string().min(1).max(100),
      }),
    )
    .min(1)
    .max(30),
  tools: z.array(z.string().min(1).max(100)).min(1).max(20),
  steps: z
    .array(
      z.object({
        title: z.string().min(1).max(100),
        instruction: z.string().min(1).max(600),
        tip: z.string().max(400),
        icon: z.string().min(1).max(20),
        terms: z.array(z.string().max(50)).max(10),
        timerSeconds: z.number().int().min(1).max(14400).optional(),
      }),
    )
    .min(1)
    .max(20),
});
