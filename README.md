# Advanced Neural Heuristic Scanner

A comprehensive security scanning application designed to detect both legacy and modern threats (up to 2026) using deep heuristic analysis and web-grounded threat intelligence.

## Features

- **Deep Heuristic Analysis:** Scans file content for malicious patterns, obfuscation, and evasion techniques.
- **Large File Support:** Efficiently analyzes large files (up to 5GB) by sampling key segments (Start, Middle, End).
- **URL Scanning:** Safely inspects files from download links before they reach your device.
- **Multilingual Support:** Available in 10 languages (Arabic, English, French, Spanish, German, Chinese, Japanese, Russian, Portuguese, Italian).
- **Modern & Legacy Detection:** Cross-references with historical and the latest threat databases.
- **Privacy Focused:** No file content is stored; analysis is performed in real-time.

## Security & Privacy

- **API Key Management:** Uses environment variables to keep your API keys secure.
- **SSRF Protection:** Built-in safeguards for the URL proxy to prevent internal network scanning.
- **Rate Limiting:** Protects the API from abuse and brute-force attempts.
- **Secure Headers:** Implements security headers via Helmet.

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/advanced-heuristic-scanner.git
   cd advanced-heuristic-scanner
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Open `.env` and add your `GEMINI_API_KEY`. You can get one from [Google AI Studio](https://aistudio.google.com/app/apikey).

### Development

Run the development server:
```bash
npm run dev
```

### Production

Build the project:
```bash
npm run build
```

Start the production server:
```bash
npm start
```

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

*This tool is for educational and preliminary analysis purposes. While it uses advanced heuristic techniques, no scanner can guarantee 100% detection of all threats. Always use multiple layers of security.*
