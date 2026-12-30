import { GoogleGenAI, Type } from '@google/genai';
import { roundCurrency } from '../types/splitmate.js';

export interface ScannedReceiptItem {
  itemName: string;
  itemPrice: number;
  quantity: number;
}

export interface ScannedReceiptResult {
  title: string;
  items: ScannedReceiptItem[];
  totalAmount: number;
  usedFallback: boolean;
}

/**
 * Parses a receipt image (JPEG/PNG up to 5 MB) using Gemini Vision (@google/genai)
 * to extract itemized food/expense rows for UC06.
 */
export async function parseReceiptImage(
  imageBuffer: Buffer,
  mimeType: string
): Promise<ScannedReceiptResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new Error(
      'GEMINI_API_KEY is not configured in server/.env. Add your Google AI Studio key to scan receipts.'
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const base64Image = imageBuffer.toString('base64');

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [
      {
        inlineData: {
          mimeType,
          data: base64Image,
        },
      },
      {
        text: [
          'Extract the store/bill title and every purchasable line item from this receipt image.',
          'Return item prices in MYR (or the receipt currency number) as positive numbers rounded to 2 decimal places.',
          'If a line item has quantity > 1 and shows a line total, set itemPrice to the line total so summing all itemPrice values matches the subtotal/total.',
          'Include service charge or tax as separate line items only if explicitly printed on the receipt.',
        ].join(' '),
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Short merchant or receipt title, e.g. "Foodcourt Sri Serdang"',
          },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                itemName: { type: Type.STRING },
                itemPrice: { type: Type.NUMBER },
                quantity: { type: Type.INTEGER },
              },
              required: ['itemName', 'itemPrice', 'quantity'],
            },
          },
        },
        required: ['title', 'items'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini did not return any receipt data. Please retry with a clearer photo.');
  }

  const parsed = JSON.parse(text) as {
    title?: string;
    items?: Array<{ itemName?: string; itemPrice?: number; quantity?: number }>;
  };

  const normalizedItems: ScannedReceiptItem[] = (parsed.items || [])
    .map((item) => ({
      itemName: String(item.itemName || '').trim(),
      itemPrice: roundCurrency(Number(item.itemPrice || 0)),
      quantity: Math.max(1, Math.round(Number(item.quantity || 1))),
    }))
    .filter((item) => item.itemName.length > 0 && item.itemPrice > 0);

  const totalAmount = roundCurrency(
    normalizedItems.reduce((sum, item) => sum + item.itemPrice, 0)
  );

  return {
    title: String(parsed.title || 'Scanned Receipt').trim() || 'Scanned Receipt',
    items: normalizedItems,
    totalAmount,
    usedFallback: false,
  };
}
