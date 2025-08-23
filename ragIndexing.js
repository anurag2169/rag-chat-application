import "dotenv/config";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { CSVLoader } from "@langchain/community/document_loaders/fs/csv";
import { TextLoader } from "langchain/document_loaders/fs/text";
import { QdrantVectorStore } from "@langchain/qdrant";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Document } from "langchain/document";
import { PuppeteerWebBaseLoader } from "@langchain/community/document_loaders/web/puppeteer";
import { TaskType } from "@google/generative-ai";
import path from "path";

export async function indexing(inputPathOrUrlOrText, isRawText = false) {
  let loader;
  let docs;

  if (isRawText) {
    // Handle plain text input
    docs = [
      new Document({
        pageContent: inputPathOrUrlOrText,
        metadata: { source: "raw-text" },
      }),
    ];
  } else if (inputPathOrUrlOrText.endsWith(".pdf")) {
    const fileName = path.basename(inputPathOrUrlOrText);
    loader = new PDFLoader(inputPathOrUrlOrText);
    docs = await loader.load();
    docs = docs.map((doc) => ({
      ...doc,
      metadata: { ...doc.metadata, source: fileName },
    }));
  } else if (inputPathOrUrlOrText.endsWith(".csv")) {
    const fileName = path.basename(inputPathOrUrlOrText);
    loader = new CSVLoader(inputPathOrUrlOrText);
    docs = await loader.load();
    docs = docs.map((doc) => ({
      ...doc,
      metadata: { ...doc.metadata, source: fileName },
    }));
  } else if (inputPathOrUrlOrText.endsWith(".txt")) {
    const fileName = path.basename(inputPathOrUrlOrText);
    loader = new TextLoader(inputPathOrUrlOrText);
    docs = await loader.load();
    docs = docs.map((doc) => ({
      ...doc,
      metadata: { ...doc.metadata, source: fileName },
    }));
  } else if (
    inputPathOrUrlOrText.startsWith("http://") ||
    inputPathOrUrlOrText.startsWith("https://")
  ) {
    loader = new PuppeteerWebBaseLoader(inputPathOrUrlOrText);
    docs = await loader.load();
    docs = docs.map((doc) => ({
      ...doc,
      metadata: { ...doc.metadata, source: inputPathOrUrlOrText },
    }));
  } else {
    throw new Error(
      "Unsupported input type. Please provide PDF, CSV, TXT, website URL, or raw text."
    );
  }

  // Generate embeddings
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: "models/embedding-001",
    taskType: TaskType.RETRIEVAL_DOCUMENT,
  });

  // Store into Qdrant
  await QdrantVectorStore.fromDocuments(docs, embeddings, {
    url: process.env.QDRANT_CLIENT_URL || "http://localhost:6333",
    collectionName: process.env.QDRANT_COLLECTION_NAME || "notebookllm",
  });

  return "Indexing completed, Now you can query the documents.";
}

// Delete all vectors belonging to a file
export async function deleteFileFromQdrant(fileName) {
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: "models/embedding-001",
    taskType: TaskType.RETRIEVAL_DOCUMENT,
  });

  const vectorStore = await QdrantVectorStore.fromExistingCollection(
    embeddings,
    {
      url: process.env.QDRANT_CLIENT_URL || "http://localhost:6333",
      collectionName: process.env.QDRANT_COLLECTION_NAME || "notebookllm",
    }
  );
  const search = await vectorStore.similaritySearch("test", 2);
  console.log(search.map((d) => d.metadata));
  await vectorStore.delete({
    filter: {
      must: [
        {
          key: "metadata.source",
          match: { any: [fileName] },
        },
      ],
    },
  });
  console.log(`Deleted all entries from file: ${fileName}`);

  const results = await vectorStore.similaritySearch("anything", 5);
  console.log(
    "Remaining docs:",
    results.map((r) => r.metadata)
  );
  return "Deletion completed.";
}
