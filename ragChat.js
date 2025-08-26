import "dotenv/config";
import OpenAI from "openai";
import { processQuery } from "./processQuery.js";
import { subQueries } from "./subQuery.js";
import { hydeRetriever } from "./hyde.js";
import { getRelevantChunks } from "./relevantChunks.js";

const client = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});

function rankChunksByFrequency(chunksList) {
  const frequencyMap = new Map();

  for (const chunk of chunksList) {
    const key = JSON.stringify(chunk); // use serialized chunk as a key
    frequencyMap.set(key, (frequencyMap.get(key) || 0) + 1);
  }

  // Sort by frequency (descending)
  return Array.from(frequencyMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([chunk]) => JSON.parse(chunk));
}

export async function chat(originalQuery) {
  // const { rewritten, chunks } = await processQuery(originalQuery);

  // const subqueries = await subQueries(originalQuery);
  // console.log("Generated Sub-Queries:", subqueries);

  // // Step 3: Collect chunks from each subquery
  // let allSubChunks = [];
  // for (const sq of subqueries) {
  //   const { chunks: sqChunks } = await processQuery(sq, 1, 1);
  //   allSubChunks.push(...sqChunks);
  // }

  // // Step 4: Rank subquery chunks by repetition
  // const rankedSubChunks = rankChunksByFrequency(allSubChunks);

  // // Step 5: Merge main query chunks + top-ranked subquery chunks
  // const finalChunks = [...chunks, ...rankedSubChunks.slice(0, 10)]; // take top 5 repeated

  console.log(originalQuery);

  const hydeDoc = await hydeRetriever(originalQuery);
  console.log(hydeDoc);

  const relevantChunks = await getRelevantChunks(hydeDoc);

  const SYSTEM_PROMPT = `You are an AI assistant that answers questions based on the provided context from a vtt file with the content.

Guidelines:
- Always ground your answer in the provided context.
- Provide detailed, structured, and clear answers with examples where possible.
- If relevant, connect to broader knowledge (tools, best practices, challenges).
- If the context is too short, expand with general knowledge but clearly indicate which part comes from the vtt file.
  
Context:
${JSON.stringify(relevantChunks)}
`;

  const response = await client.chat.completions.create({
    model: "gemini-2.0-flash",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: originalQuery },
    ],
  });
  console.log(response);
  return response.choices[0].message.content;
}

// console.log(await chat("What is debugging in nodejs?"));
