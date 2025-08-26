import "dotenv/config";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { QdrantVectorStore } from "@langchain/qdrant";
import { TaskType } from "@google/generative-ai";

export async function getRelevantChunks(userQuery) {
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: "text-embedding-004",
    taskType: TaskType.RETRIEVAL_DOCUMENT,
  });

  const vectorStore = await QdrantVectorStore.fromExistingCollection(
    embeddings,
    {
      url: process.env.QDRANT_CLIENT_URL,
      apiKey: process.env.QDRANT_COLLECTION_APIKEY,
      collectionName: process.env.QDRANT_COLLECTION_NAME,
    }
  );

  const vectorRetriever = vectorStore.asRetriever({
    k: 3,
  });

  const relevantChunks = await vectorRetriever.invoke(userQuery);
  return relevantChunks;
}
