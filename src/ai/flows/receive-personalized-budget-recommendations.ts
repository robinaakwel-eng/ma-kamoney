'use server';
/**
 * @fileOverview An AI-powered budgeting advisor that analyzes spending and income
 * to provide personalized budget recommendations and financial insights.
 *
 * - receivePersonalizedBudgetRecommendations - A function that handles the budget recommendation process.
 * - ReceivePersonalizedBudgetRecommendationsInput - The input type for the function.
 * - ReceivePersonalizedBudgetRecommendationsOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ReceivePersonalizedBudgetRecommendationsInputSchema = z.object({
  income: z.array(
    z.object({
      amount: z.number().describe('The amount of income.'),
      source: z.string().describe('The source of income (e.g., Salary, Freelance).'),
      date: z.string().datetime().describe('The date the income was received (ISO 8601 format).'),
    })
  ).describe('A list of user\'s income entries.'),
  expenses: z.array(
    z.object({
      amount: z.number().describe('The amount of the expense.'),
      category: z.string().describe('The category of the expense (e.g., Food, Rent, Transportation).'),
      date: z.string().datetime().describe('The date the expense occurred (ISO 8601 format).'),
      description: z.string().optional().describe('A brief description of the expense.'),
    })
  ).describe('A list of user\'s expense entries.'),
  financialGoals: z.array(z.string()).optional().describe('A list of the user\'s financial goals (e.g., Save for down payment, Pay off debt).'),
});
export type ReceivePersonalizedBudgetRecommendationsInput = z.infer<typeof ReceivePersonalizedBudgetRecommendationsInputSchema>;

const ReceivePersonalizedBudgetRecommendationsOutputSchema = z.object({
  summary: z.string().describe('A concise overview of the user\'s current financial situation.'),
  keyInsights: z.array(z.string()).describe('Key observations and patterns identified from the income and expenses data.'),
  personalizedRecommendations: z.array(z.string()).describe('Actionable, personalized budget recommendations to improve financial health.'),
  potentialSavingsAreas: z.array(z.string()).describe('Specific categories or areas where the user could potentially save money.'),
  riskFactors: z.array(z.string()).describe('Any identified financial risk factors or concerns.'),
});
export type ReceivePersonalizedBudgetRecommendationsOutput = z.infer<typeof ReceivePersonalizedBudgetRecommendationsOutputSchema>;

export async function receivePersonalizedBudgetRecommendations(
  input: ReceivePersonalizedBudgetRecommendationsInput
): Promise<ReceivePersonalizedBudgetRecommendationsOutput> {
  return budgetAdvisorFlow(input);
}

const budgetAdvisorPrompt = ai.definePrompt({
  name: 'budgetAdvisorPrompt',
  input: { schema: ReceivePersonalizedBudgetRecommendationsInputSchema },
  output: { schema: ReceivePersonalizedBudgetRecommendationsOutputSchema },
  prompt: `You are an expert financial advisor specializing in personalized budgeting and financial health improvement.

Analyze the provided income, expenses, and financial goals to offer a comprehensive financial overview, key insights, and actionable recommendations.

### User's Financial Data:

Income:
{{#if income}}
{{#each income}}
- Amount: {{{amount}}}, Source: {{{source}}}, Date: {{{date}}}
{{/each}}
{{else}}
No income data provided.
{{/if}}

Expenses:
{{#if expenses}}
{{#each expenses}}
- Amount: {{{amount}}}, Category: {{{category}}}, Date: {{{date}}}, Description: {{{description}}}
{{/each}}
{{else}}
No expense data provided.
{{/if}}

Financial Goals:
{{#if financialGoals}}
{{#each financialGoals}}
- {{{this}}}
{{/each}}
{{else}}
No financial goals provided.
{{/if}}

### Task:
Based on the data above, provide the following:
1. A concise 'summary' of the user's current financial situation.
2. 'keyInsights' regarding their spending habits, income patterns, and overall financial trends.
3. 'personalizedRecommendations' for budgeting, saving, and improving financial health, specifically tailored to their data and goals.
4. 'potentialSavingsAreas' where they could cut down expenses.
5. 'riskFactors' such as high debt-to-income ratio, inconsistent income, or overspending in certain categories.`,
});

const budgetAdvisorFlow = ai.defineFlow(
  {
    name: 'budgetAdvisorFlow',
    inputSchema: ReceivePersonalizedBudgetRecommendationsInputSchema,
    outputSchema: ReceivePersonalizedBudgetRecommendationsOutputSchema,
  },
  async (input) => {
    const { output } = await budgetAdvisorPrompt(input);
    if (!output) {
      throw new Error('Failed to generate budget recommendations.');
    }
    return output;
  }
);
