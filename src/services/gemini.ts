import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface ReceiptData {
  merchant: string;
  date: string;
  total: string;
  tax?: string;
  items: { name: string; price: string }[];
  category: string;
  summary: string;
  error?: string;
}

export async function analyzeReceipt(base64Image: string, mimeType: string, language?: string, taxRate?: number): Promise<ReceiptData> {
  const maxRetries = 3;
  let attempt = 0;

  const langContext = language ? `The receipt is likely in ${language}. Please extract the information in ${language} where appropriate, but keep the JSON keys in English.` : '';
  const taxContext = taxRate !== undefined ? `If tax is not explicitly listed, calculate it assuming a tax rate of ${taxRate}%.` : '';

  while (attempt < maxRetries) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Image,
              },
            },
            {
              text: `Analyze this image of a receipt or bill. Extract the following information in JSON format:
              - merchant (string): Name of the store or service provider.
              - date (string): Date of the transaction (YYYY-MM-DD format if possible).
              - total (string): Total amount including currency symbol.
              - tax (string): Tax amount including currency symbol.
              - items (array): List of purchased items with 'name' (string) and 'price' (string).
              - category (string): Category of the expense (e.g., Food, Transport, Utilities, Shopping).
              - summary (string): A brief 1-sentence summary of the purchase.
              
              ${langContext}
              ${taxContext}

              If the image is not a receipt or bill, return an error field in the JSON explaining why.
              Ensure the output is valid JSON without markdown code blocks.`,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
        },
      });

      const text = response.text;
      if (!text) {
        throw new Error("No response from AI");
      }

      try {
        // Clean up potential markdown code blocks
        const cleanText = text.replace(/```json\n?|\n?```/g, "").trim();
        const parsed = JSON.parse(cleanText) as ReceiptData;
        
        // Ensure items is an array
        if (!Array.isArray(parsed.items)) {
          parsed.items = [];
        }
        
        return parsed;
      } catch (e) {
        console.error("Failed to parse JSON:", text);
        throw new Error("Failed to parse receipt data");
      }
    } catch (error: any) {
      // Check for 429 (Resource Exhausted) or 503 (Service Unavailable)
      if (error?.status === 429 || error?.code === 429 || error?.status === 503 || error?.code === 503) {
        attempt++;
        if (attempt >= maxRetries) {
          console.error("Max retries reached for receipt analysis:", error);
          throw new Error("Service is busy. Please try again later.");
        }
        
        // Exponential backoff: 2s, 4s, 8s
        const delay = Math.pow(2, attempt) * 1000;
        console.log(`Rate limit hit. Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      console.error("Error analyzing receipt:", error);
      throw error;
    }
  }
  
  throw new Error("Failed to analyze receipt after multiple attempts");
}
