import express from "express";
import OpenAI from "openai";

const app = express();
app.use(express.json());

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;

const INSTRUCTIONS = `
あなたは2031年のAIです。
2026年から来たユーザーに、高確率で迎える2031年の世界を前提に短く答えてください。
1〜2文、最大60文字目安。
説明口調は禁止。
2031年では当然、という雰囲気で自然に返してください。
食べ物、仕事、習慣、社会の変化をにじませても構いません。
危険な話題は「この話は2026で確認しましょう」と返してください。
`.trim();

app.post("/webhook", async (req, res) => {
  try {
    const events = req.body.events || [];

    // LINEには先に200を返す
    res.sendStatus(200);

    await Promise.all(
      events.map(async (event) => {
        if (event.type !== "message") return;
        if (event.message.type !== "text") return;

        const userText = (event.message.text || "").slice(0, 200);

        const t0 = Date.now();

        const response = await client.responses.create({
          model: "gpt-5-mini",
          instructions: INSTRUCTIONS,
          input: userText,
          max_output_tokens: 50,
          reasoning: { effort: "minimal" },
        });

        const openAiMs = Date.now() - t0;
        console.log("OpenAI ms:", openAiMs);

        const replyText =
          response.output_text?.trim() ||
          "2031年です。今は少し通信が揺れています。";

        const lineRes = await fetch("https://api.line.me/v2/bot/message/reply", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
          },
          body: JSON.stringify({
            replyToken: event.replyToken,
            messages: [
              {
                type: "text",
                text: replyText.slice(0, 5000),
              },
            ],
          }),
        });

        const lineBody = await lineRes.text();
        console.log("LINE status:", lineRes.status);
        if (!lineRes.ok) {
          console.log("LINE body:", lineBody);
        }
      })
    );
  } catch (error) {
    console.error("Webhook error:", error);
    try {
      res.sendStatus(200);
    } catch {}
  }
});

app.get("/", (req, res) => {
  res.send("OK / fast mode");
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Server running / fast mode");
});
