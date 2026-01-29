
import { GoogleGenAI, Type } from "@google/genai";

// Use process.env.API_KEY directly in the named parameter.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const extractPrescriptionText = async (base64Image: string): Promise<string> => {
  try {
    // Correct content structure and property access for .text
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { data: base64Image.split(',')[1], mimeType: 'image/jpeg' } },
          { text: "Act as a medical pharmacist. Extract and transcribe the handwritten text from this prescription accurately. Format it as a structured list of medications, dosages, and instructions. If text is illegible, mark it as [Illegible]. Only return the transcribed text." }
        ]
      }
    });
    return response.text || "Failed to extract text.";
  } catch (error) {
    console.error("OCR Error:", error);
    return "Error processing image with AI. Please enter text manually.";
  }
};

export const getEmergencyAdvice = async (sosEvent: any): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `A patient has triggered an SOS alert. Patient ID: ${sosEvent.patientId}. Location: ${sosEvent.location.lat}, ${sosEvent.location.lng}. Method: ${sosEvent.triggerMethod}. Provide a short, urgent action checklist for the responding medical team.`
    });
    return response.text || "Prepare emergency equipment and contact nearby hospitals.";
  } catch (error) {
    return "Proceed with standard emergency protocols.";
  }
};
