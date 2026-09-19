require("dotenv").config();

const OpenAI = require("openai");

// Check environment variable before creating client
if (!process.env.GROQ_API_KEY) {
  throw new Error(
    "GROQ_API_KEY is missing. Check D:\\projects\\AI-Podcast\\backend\\.env"
  );
}

// Groq uses an OpenAI-compatible API
const client = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL:
    process.env.GROQ_BASE_URL ||
    "https://api.groq.com/openai/v1",
});

async function generatePodcastOutline(data, language = "English") {
  const {
    topic,
    tone,
    podcastName,
    hosts,
    includeGuest,
    guestName,
  } = data;

  if (!topic) {
    throw new Error("Podcast topic is required.");
  }

  const prompt = `
You are an expert podcast producer.

Create a detailed podcast episode outline.

Podcast Name: ${podcastName || "Untitled Podcast"}
Topic: ${topic}
Tone: ${tone || "Conversational"}
Number of Hosts: ${hosts || 1}
Guest: ${
    includeGuest
      ? guestName || "Guest"
      : "No guest"
  }
Language: ${language}

Create exactly 5 to 8 podcast segments.

Each segment must contain:
1. A title
2. 3 to 5 talking points
3. Estimated duration
4. Transition notes

Return ONLY valid JSON using this structure:

{
  "episodeTitle": "Episode title",
  "estimatedTotalDuration": "30 minutes",
  "segments": [
    {
      "title": "Segment title",
      "talkingPoints": [
        "Talking point 1",
        "Talking point 2",
        "Talking point 3"
      ],
      "duration": "5 minutes",
      "transition": "Transition to next segment"
    }
  ],
  "guestQuestions": []
}
`;

  try {
    const response =
      await client.chat.completions.create({
        model: "llama-3.3-70b-versatile",

        messages: [
          {
            role: "system",
            content:
              "You are an expert podcast producer. Return valid JSON only.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],

        temperature: 0.7,

        response_format: {
          type: "json_object",
        },
      });

    const content =
      response.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error(
        "Groq returned an empty response."
      );
    }

    return JSON.parse(content);
  } catch (error) {
    console.error(
      "Groq API Error:",
      error.message
    );

    throw new Error(
      `Failed to generate podcast outline: ${error.message}`
    );
  }
}

module.exports = {
  generatePodcastOutline,
};