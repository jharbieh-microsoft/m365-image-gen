const normalizeAzureOpenAIEndpoint = (endpoint?: string) => {
  if (!endpoint) {
    return endpoint;
  }

  return endpoint.replace(/\/openai\/v1\/?$/, "");
};

const resolvePublicBaseUrl = () => {
  const configured = process.env.BOT_ENDPOINT || process.env.PUBLIC_BASE_URL;
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  const port = process.env.PORT || "3978";
  return `http://localhost:${port}`;
};

const config = {
  azureOpenAIKey: process.env.AZURE_OPENAI_API_KEY,
  azureOpenAIEndpoint: normalizeAzureOpenAIEndpoint(process.env.AZURE_OPENAI_ENDPOINT),
  azureOpenAIDeploymentName: process.env.AZURE_OPENAI_DEPLOYMENT_NAME,
  azureOpenAIImageDeploymentName: process.env.AZURE_OPENAI_IMAGE_DEPLOYMENT_NAME || "gpt-image-1.5",
  azureOpenAIApiVersion: process.env.AZURE_OPENAI_API_VERSION || "2024-12-01-preview",
  publicBaseUrl: resolvePublicBaseUrl(),
};

export default config;
