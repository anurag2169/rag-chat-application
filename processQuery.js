import { getRelevantChunks } from "./relevantChunks.js";
import { reWriteUserQuery } from "./rewriteQuery.js";
import { validateChunks } from "./validateChunks.js";

const rewriteStrategies = [
  "",
  " (be more specific)",
  " (focus on details from the document, like topics, sections, or examples)",
  " (rephrase clearly to match document terminology)",
];

export async function processQuery(userQuery, attempt = 1, maxAttempts = 3) {
  // Pick rewriting strategy
  const strategy =
    rewriteStrategies[attempt - 1] ||
    rewriteStrategies[rewriteStrategies.length - 1];

  // Step 1: Rewrite query with strategy
  let rewritten = await reWriteUserQuery(userQuery + strategy);

  // Step 2: Fetch chunks
  let chunks = await getRelevantChunks(rewritten);

  // Step 3: Validate
  let judgment = await validateChunks(userQuery, rewritten, chunks);

  if (judgment.decision === "BAD" && attempt < maxAttempts) {
    console.log("Chunks not relevant. Trying again...");
    return processQuery(userQuery, attempt + 1, maxAttempts);
  }

  if (judgment.decision === "BAD" && attempt >= maxAttempts) {
    return { rewritten, chunks, judgment, error: "No relevant chunks found" };
  }

  return { rewritten, chunks, judgment };
}
