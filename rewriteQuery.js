import OpenAI from "openai";
import "dotenv/config";

const client = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});

const SYSTEM_PROMPT = `
You are an AI assistant that helps users rephrase their queries for Retrieval-Augmented Generation (RAG).
Your task:
- Rewrite the user’s query into a clearer, more explicit, and context-rich single-line string.
- Keep the intent intact, without changing the meaning.
- Expand vague terms into explicit ones if reasonably inferable.
- Avoid inventing or assuming details not present in the query.
- Always return the rewritten query as a single plain string (no lists, no paragraphs, no formatting).
`;

export async function reWriteUserQuery(userQuery) {
  const response = await client.chat.completions.create({
    model: "gemini-2.0-flash-lite",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: userQuery,
      },
    ],
  });

  return response.choices[0].message.content;
}

// let output = await reWriteUserQuery("what is nodesj?");
// console.log(output);
