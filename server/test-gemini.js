
import "dotenv/config";

const apiKey = process.env.GEMINI_API_KEY?.trim();

if (!apiKey) {
  console.error("Gemini API key is missing.");
  process.exit(1);
}

try {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models",
    {
      headers: {
        "x-goog-api-key": apiKey,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("HTTP Status:", response.status);
    console.error("API Error:", data.error?.message);
    process.exit(1);
  }

  console.log("Gemini API connection successful!");

  console.log("\nAvailable generation models:");

  for (const model of data.models || []) {
    if (
      model.supportedGenerationMethods?.includes(
        "generateContent"
      )
    ) {
      console.log(model.name);
    }
  }
} catch (error) {
  console.error("Connection failed:", error.message);
}
