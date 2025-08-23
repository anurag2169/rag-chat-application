import OpenAI from "openai";
import "dotenv/config";

const client = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});

export async function validateChunks(originalQuery, rewrittenQuery, chunks) {
  const response = await client.chat.completions.create({
    model: "gemini-2.0-flash",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `
You are a relevance judge for a RAG pipeline.
Your job:
- For each retrieved chunk, decide if it is "relevant" or "irrelevant" to the ORIGINAL query.
- Count the number of relevant vs. irrelevant chunks.
- If at least 60% of the chunks are relevant, mark decision as "GOOD".
- Otherwise, mark decision as "BAD".

Return your answer as strict JSON in the following format:
{
  "relevant": number,
  "total": number,
  "decision": "GOOD" | "BAD",
  "chunkJudgments": [
    { "chunk": string, "judgment": "relevant" | "irrelevant" }
  ]
}
No explanations, no extra text.
        `,
      },
      {
        role: "user",
        content: `
Original Query: ${originalQuery}
Rewritten Query: ${rewrittenQuery}
Retrieved Chunks: ${JSON.stringify(chunks)}
        `,
      },
    ],
  });

  let content = response.choices[0].message.content.trim();

  try {
    return JSON.parse(content);
  } catch {
    console.error("Could not parse JSON from LLM:", content);
    return {
      relevant: 0,
      total: chunks.length,
      decision: "BAD",
      chunkJudgments: [],
    };
  }
}
