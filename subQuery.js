import OpenAI from "openai";
import "dotenv/config";

const client = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});

const SYSTEM_PROMPT = `
You are an AI assistant that helps users generate complementary sub-queries for Retrieval-Augmented Generation (RAG).

Your task:
- Given the original user query, generate 3 sub-queries that explore additional or related aspects of the topic.
- Do NOT just rephrase the original query.
- The sub-queries must expand the knowledge for the user by covering:
  1. Tools, methods, or techniques related to the query.
  2. Best practices, challenges, or use cases.
  3. Comparisons or advanced concepts connected to the query.
- Always return the sub-queries as an array of strings.
`;

export async function subQueries(userQuery) {
  const response = await client.chat.completions.create({
    model: "gemini-2.0-flash-lite",
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: userQuery,
      },
    ],
  });

  let content = response.choices[0].message.content;
  try {
    return JSON.parse(content);
  } catch {
    return content
      .split("\n")
      .map((s) => s.replace(/^[-*\d.]+\s*/, "").trim())
      .filter(Boolean);
  }
}

// const queries = await subQueries("what is nodesj?");
// console.log(queries);
