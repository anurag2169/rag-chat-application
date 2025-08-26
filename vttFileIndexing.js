import "dotenv/config";
import { SRTLoader } from "@langchain/community/document_loaders/fs/srt";
import { QdrantVectorStore } from "@langchain/qdrant";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { TaskType } from "@google/generative-ai";
import path from "path";
import fs from "fs";

export async function indexing(filePath) {
  const fileName = path.basename(filePath);
  let loader = new SRTLoader(filePath);
  let documents = await loader.load();

  documents = documents
    .map((doc) => {
      let cleanedContent = doc.pageContent
        .replace(/\[.*?\]/g, "") // Remove speaker annotations like [Music], [Applause]
        .replace(/\s+/g, " ") // Normalize whitespace
        .replace(/--+/g, "-") // Normalize dashes
        .trim();

      return {
        ...doc,
        pageContent: cleanedContent,
        metadata: {
          ...doc.metadata,
          source: fileName,
          isQuestion: cleanedContent.includes("?"),
          isShort: cleanedContent.length < 50,
          wordCount: cleanedContent.split(" ").length,
        },
      };
    })
    .filter((doc) => doc.pageContent.length > 10);

  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500, // Optimal for most embedding models
    chunkOverlap: 100, // 20% overlap for context preservation
    separators: [". ", "! ", "? ", "\n\n", "\n", " ", ""], // Semantic separators
    lengthFunction: (text) => text.length,
  });

  // Merge short consecutive segments before splitting
  const mergedDocuments = mergeShortSegments(documents, 200);

  // Apply semantic chunking
  const chunkedDocuments = await textSplitter.splitDocuments(mergedDocuments);

  // 3. ENHANCED METADATA FOR BETTER RETRIEVAL
  const enrichedDocuments = chunkedDocuments.map((doc, index) => ({
    ...doc,
    metadata: {
      ...doc.metadata,
      chunkId: `${fileName}_chunk_${index}`,
      chunkIndex: index,
      totalChunks: chunkedDocuments.length,
      // Add contextual information
      hasCode: /```|`|\bfunction\b|\bclass\b|\bconst\b|\blet\b/.test(
        doc.pageContent
      ),
      hasNumbers: /\d+/.test(doc.pageContent),
    },
  }));

  // Generate embeddings
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: "text-embedding-004",
    taskType: TaskType.RETRIEVAL_DOCUMENT,
  });

  await QdrantVectorStore.fromDocuments(enrichedDocuments, embeddings, {
    url: process.env.QDRANT_CLIENT_URL,
    apiKey: process.env.QDRANT_COLLECTION_APIKEY,
    collectionName: "coursesChaiCode",
  });
  console.log("Indexing complete");
  return "Indexing complete";
}

// indexing("./genai-cohort/nodejs/01 Subtitles(01-26)/06-node-third-party-modules.vtt");

// Helper function to merge short segments
function mergeShortSegments(documents, minLength) {
  const merged = [];
  let currentMerged = null;

  for (const doc of documents) {
    if (doc.pageContent.length < minLength && currentMerged) {
      // Merge with previous segment
      currentMerged.pageContent += " " + doc.pageContent;
      currentMerged.metadata.endTime = doc.metadata.endTime;
      currentMerged.metadata.duration += doc.metadata.duration;
    } else {
      if (currentMerged) merged.push(currentMerged);
      currentMerged = { ...doc };
    }
  }

  if (currentMerged) merged.push(currentMerged);
  return merged;
}

function processAllFilesInFolder(folderPath) {
  fs.readdir(folderPath, (err, files) => {
    if (err) {
      console.error("Error reading folder:", err);
      return;
    }

    files.forEach((file) => {
      const fullPath = path.join(folderPath, file);
      console.log(fullPath);

      // Check if it's a file (not a subfolder)
      if (fs.statSync(fullPath).isFile()) {
        indexing(fullPath);
      }
    });
  });
}

// Usage:
// const folderPath1 = "./genai-cohort/nodejs/01 Subtitles(01-26)";
// processAllFilesInFolder(folderPath1);

// const folderPath2 = "./genai-cohort/nodejs/02 Subtitles - Auth&Sec";
// processAllFilesInFolder(folderPath2);

const folderPath3 = "./genai-cohort/nodejs/03 Subtitles BoSysDes";
processAllFilesInFolder(folderPath3);
