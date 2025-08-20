import "dotenv/config";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { CSVLoader } from "@langchain/community/document_loaders/fs/csv";
import { TextLoader } from "langchain/document_loaders/fs/text";
import { CheerioWebBaseLoader } from "@langchain/community/document_loaders/web/cheerio";
import { QdrantVectorStore } from "@langchain/qdrant";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Document } from "langchain/document";

export async function indexing(inputPathOrUrlOrText, isRawText = false) {
  let loader;
  let docs;

  if (isRawText) {
    // Handle plain text input
    docs = [new Document({ pageContent: inputPathOrUrlOrText })];
  } else if (inputPathOrUrlOrText.endsWith(".pdf")) {
    loader = new PDFLoader(inputPathOrUrlOrText);
    docs = await loader.load();
  } else if (inputPathOrUrlOrText.endsWith(".csv")) {
    loader = new CSVLoader(inputPathOrUrlOrText);
    docs = await loader.load();
  } else if (inputPathOrUrlOrText.endsWith(".txt")) {
    loader = new TextLoader(inputPathOrUrlOrText);
    docs = await loader.load();
  } else if (
    inputPathOrUrlOrText.startsWith("http://") ||
    inputPathOrUrlOrText.startsWith("https://")
  ) {
    loader = new CheerioWebBaseLoader(inputPathOrUrlOrText);
    docs = await loader.load();
  } else {
    throw new Error(
      "Unsupported input type. Please provide PDF, CSV, TXT, website URL, or raw text."
    );
  }

  // Generate embeddings
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: "models/embedding-001",
  });

  // Store into Qdrant
  await QdrantVectorStore.fromDocuments(docs, embeddings, {
    url: process.env.QDRANT_CLIENT_URL || "http://localhost:6333",
    collectionName: process.env.QDRANT_COLLECTION_NAME || "notebookllm",
  });

  return "Indexing completed, Now you can query the documents.";
}
