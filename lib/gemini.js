import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;

let genAI = null;
if (apiKey) {
  genAI = new GoogleGenerativeAI(apiKey);
} else {
  console.warn("Gemini API Key is missing");
}

export async function summarizeNote(content) {
  if (!genAI) {
    throw new Error("Gemini API Key is missing. Please check your .env file.");
  }

  if (!content || content.trim().length < 50) {
    return {
      executiveSummary: "Note is too short to summarize.",
      keyTakeaways: ["Add more content to get AI insights."]
    };
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    const prompt = `
    You are an intelligent scheduling assistant and note summarizer.
    Please analyze the following note content and provide:
    1. An "Executive Summary" (a concise paragraph).
    2. "Key Takeaways" (a bulleted list of 3-5 most important points).

    IMPORTANT: You must respond with ONLY a valid JSON object. Do not include markdown formatting (like \`\`\`json).
    Structure:
    {
      "executiveSummary": "string",
      "keyTakeaways": ["string", "string"]
    }
    
    Note Content:
    "${content}"
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Clean up if Gemini still adds markdown code fences
    const jsonString = text.replace(/```json|```/g, '').trim();

    return JSON.parse(jsonString);
  } catch (error) {
    console.error("Gemini Error:", error);
    throw new Error(`Failed to generate summary: ${error.message || 'Unknown error'}`);
  }
}
