import { GoogleGenAI, Type } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey: apiKey! });

export interface ScanResult {
  safetyScore: number;
  riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
  threats: string[];
  recommendations: string[];
  summary: string;
  fileTypeInfo: string;
}

export async function analyzeFile(
  fileName: string, 
  fileType: string, 
  fileSize: number, 
  content: string | ArrayBuffer | { start: string | ArrayBuffer, middle: string | ArrayBuffer, end: string | ArrayBuffer }
): Promise<ScanResult> {
  const model = process.env.SCANNER_MODEL || "gemini-3-flash-preview";
  
  let contentPart;
  const isSampled = typeof content === 'object' && 'start' in content;

  const formatContent = (data: string | ArrayBuffer, label: string) => {
    if (typeof data === 'string') {
      return `${label} (Text): ${data.slice(0, 10000)}`;
    } else {
      const bytes = new Uint8Array(data.slice(0, 4096));
      const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join(' ');
      return `${label} (Hex Dump): ${hex}`;
    }
  };

  if (isSampled) {
    const sampled = content as { start: string | ArrayBuffer, middle: string | ArrayBuffer, end: string | ArrayBuffer };
    contentPart = { 
      text: `This is a LARGE file (${fileSize} bytes). Performing Advanced Heuristic Analysis on samples:
      ${formatContent(sampled.start, "START OF FILE")}
      ---
      ${formatContent(sampled.middle, "MIDDLE OF FILE")}
      ---
      ${formatContent(sampled.end, "END OF FILE")}`
    };
  } else {
    contentPart = { text: formatContent(content as string | ArrayBuffer, "File Content") };
  }

  const prompt = `
    You are a Senior Malware Researcher and Advanced Cybersecurity Analyst specializing in COMPREHENSIVE THREAT DETECTION (Legacy to 2026). 
    Perform a DEEP HEURISTIC ANALYSIS and WEB-GROUNDED THREAT INTELLIGENCE check on the following file metadata and content samples.
    
    Search for and identify both MODERN and LEGACY malware patterns including:
    - Modern: Recent Ransomware (2024-2026), Zero-day exploits, Supply Chain attacks, Fileless malware, and Cryptojacking.
    - Legacy: Classic viruses (Trojans, Worms, Spyware, Adware), Macro viruses (Office/PDF), Boot sector viruses, and historical malware signatures.
    - Advanced Evasion: Obfuscated code, packed binaries, polymorphic/metamorphic code, and steganography.
    - APK Specific: Modern banking trojans and legacy spy-apps/adware.
    
    File Name: ${fileName}
    File Type: ${fileType}
    File Size: ${fileSize} bytes
    
    ${contentPart.text}
    
    Use Google Search to cross-reference the file name, type, or any suspicious strings/hashes found in the content with both historical and the latest threat databases.
    
    Provide a detailed security report in JSON format.
    The report should include:
    - safetyScore (0-100, where 100 is perfectly safe)
    - riskLevel (Low, Medium, High, Critical)
    - threats (list of specific suspicious patterns, obfuscation techniques, or known malware families - both old and new)
    - recommendations (specific actions based on comprehensive security best practices)
    - summary (a brief overview of the findings in Arabic, mentioning if any modern or legacy threats were cross-referenced)
    - fileTypeInfo (technical details about this file type and the evolution of evasion techniques used by attackers)
    
    Respond ONLY with the JSON object.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          safetyScore: { type: Type.NUMBER },
          riskLevel: { type: Type.STRING, enum: ['Low', 'Medium', 'High', 'Critical'] },
          threats: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          summary: { type: Type.STRING },
          fileTypeInfo: { type: Type.STRING },
        },
        required: ['safetyScore', 'riskLevel', 'threats', 'recommendations', 'summary', 'fileTypeInfo'],
      },
    },
  });

  return JSON.parse(response.text || "{}") as ScanResult;
}
