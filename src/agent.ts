import { ActivityTypes } from "@microsoft/agents-activity";
import { AgentApplication, MemoryStorage, TurnContext } from "@microsoft/agents-hosting";
import { AzureOpenAI } from "openai";
import config from "./config";
import { saveGeneratedImage } from "./imageStore";

const client = new AzureOpenAI({
  apiVersion: config.azureOpenAIApiVersion,
  apiKey: config.azureOpenAIKey,
  endpoint: config.azureOpenAIEndpoint,
});
const systemPrompt = "You are an AI agent that can chat with users.";
const imageIntentPattern =
  /(^\s*\/image\b)|((generate|create|draw|design|illustrate|make)\b[\s\S]*\b(image|picture|photo|art|logo|poster|icon|banner)\b)|(\b(image|picture|photo)\b[\s\S]*\b(of|for)\b)/i;

const isImageRequest = (text: string) => imageIntentPattern.test(text);
const helpIntentPattern = /^\s*(help|\/help|commands)\s*$/i;

const getHelpMessage = () =>
  [
    "I can help with chat and image generation.",
    "",
    "Commands:",
    "- /image <prompt> : Generate an image",
    "- help : Show this help",
    "",
    "Examples:",
    "- /image A modern office workspace in watercolor style",
    "- Summarize the latest team updates",
  ].join("\n");

const getImagePrompt = (text: string) => {
  const trimmed = text.trim();
  if (/^\/image\b/i.test(trimmed)) {
    return trimmed.replace(/^\/image\b\s*/i, "");
  }
  return trimmed;
};

// Define storage and application
const storage = new MemoryStorage();
export const agentApp = new AgentApplication({
  storage,
});

agentApp.onConversationUpdate("membersAdded", async (context: TurnContext) => {
  await context.sendActivity(`Hi there! I'm an agent to chat with you.`);
});

// Listen for ANY message to be received. MUST BE AFTER ANY OTHER MESSAGE HANDLERS
agentApp.onActivity(ActivityTypes.Message, async (context: TurnContext) => {
  const userPrompt = context.activity.text?.trim() ?? "";
  if (!userPrompt) {
    await context.sendActivity("Please send a prompt.");
    return;
  }

  if (helpIntentPattern.test(userPrompt)) {
    await context.sendActivity(getHelpMessage());
    return;
  }

  const imageRequest = isImageRequest(userPrompt);

  if (imageRequest) {
    if (!config.azureOpenAIImageDeploymentName) {
      await context.sendActivity("Configuration error: AZURE_OPENAI_IMAGE_DEPLOYMENT_NAME is not set.");
      return;
    }

    const imagePrompt = getImagePrompt(userPrompt);
    if (!imagePrompt) {
      await context.sendActivity("Please provide an image prompt after /image.");
      return;
    }

    try {
      const imageResult = await client.images.generate({
        model: config.azureOpenAIImageDeploymentName,
        prompt: imagePrompt,
        size: "1024x1024",
      });

      const firstImage = imageResult.data?.[0] as { url?: string; b64_json?: string } | undefined;
      const imageUrl = firstImage?.url;
      const imageBase64 = firstImage?.b64_json;

      if (imageUrl) {
        await context.sendActivity(`Here is your generated image:\n\n![Generated image](${imageUrl})`);
        return;
      }

      if (imageBase64) {
        const imageId = saveGeneratedImage(imageBase64);
        const imageUrl = `${config.publicBaseUrl}/generated-images/${imageId}.png`;
        await context.sendActivity(`Here is your generated image:\n\n![Generated image](${imageUrl})`);
        return;
      }

      await context.sendActivity("I couldn't generate an image for that prompt.");
      return;
    } catch (error) {
      console.error("Azure OpenAI image generation failed", error);
      const details = error instanceof Error ? error.message : "Unknown error";
      await context.sendActivity(
        `I hit an error while generating the image: ${details}. Please check your image deployment name and Azure OpenAI settings.`,
      );
      return;
    }
  }

  if (!config.azureOpenAIDeploymentName) {
    await context.sendActivity("Configuration error: AZURE_OPENAI_DEPLOYMENT_NAME is not set.");
    return;
  }

  try {
    const result = await client.chat.completions.create({
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: userPrompt,
        },
      ],
      model: config.azureOpenAIDeploymentName,
    });

    const answer = result.choices.map((choice) => choice.message.content ?? "").join("");
    await context.sendActivity(answer || "I couldn't generate a response for that prompt.");
  } catch (error) {
    console.error("Azure OpenAI request failed", error);
    const details = error instanceof Error ? error.message : "Unknown error";
    await context.sendActivity(
      `I hit an error while generating a response: ${details}. Please check your Azure OpenAI endpoint, key, deployment name, and API version settings.`,
    );
  }
});
