import "dotenv/config";
import OpenAI from "openai";
import { reWriteUserQuery } from "./rewriteQuery.js";
import { getRelevantChunks } from "./relevantChunks.js";

const client = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});

export async function hydeRetriever(query) {
  const chunkSize = 500;
  const newQuery = await reWriteUserQuery(query);

  const SYSTEM_PROMPT = `Given the question '${newQuery}', generate a hypothetical document that directly answers this question. The document should be detailed and in-depth.
            the document size has be exactly ${chunkSize} characters.`;

  const response = await client.chat.completions.create({
    model: "gemini-2.0-flash",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: newQuery,
      },
    ],
  });

  return response.choices[0].message.content;
}

// const result = await hydeRetriever("what is nodejs");
// console.log(result);

// const chunks = await getRelevantChunks(result);

// console.log(chunks);
