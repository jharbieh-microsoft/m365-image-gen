import { startServer } from "@microsoft/agents-hosting-express";
import { agentApp } from "./agent";
import { getGeneratedImage } from "./imageStore";

const server = startServer(agentApp);

server.get("/generated-images/:id.png", (req, res) => {
	const image = getGeneratedImage(req.params.id);
	if (!image) {
		res.status(404).send("Image not found or expired.");
		return;
	}

	res.setHeader("Content-Type", "image/png");
	res.setHeader("Cache-Control", "public, max-age=1800");
	res.send(image);
});
