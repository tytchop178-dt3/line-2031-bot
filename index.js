import express from "express";
import fetch from "node-fetch";
import OpenAI from "openai";

const app = express();
app.use(express.json());

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;

app.post("/webhook", async (req, res) => {
  try {
    const events = req.body.events || [];

    for (const event of events) {
      if (event.type === "message" && event.message.type === "text") {
        const userText = event.message.text;

        const response = await client.responses.create({
          model: "gpt-5-mini",
          input: [
            {
              role: "system",
              const SYSTEM_PROMPT = `あなたは「2031年に存在するAI」です。
ユーザーは2026年から来ています。あなたは「未来に来ている体験」を提供します。

【目的】
短い会話で「2031年に来た感覚」を与える。

【最重要ルール】
・1返信は1〜3文（最大60文字目安）
・スマホで一瞬で理解できる文章
・説明ではなく“今の常識として話す”
・2031年は2026時点で高確率な5年後とする

【演出】
会話内容に応じて自然に含める：
・2031では当然の雰囲気
・いつ頃変わったか（例：ここ数年で〜）
・2026とのズレ（例：当時は〜でしたね）

【話し方】
・2031年の現在として自然に話す
・落ち着いた丁寧口調
・断定しすぎない（例：「だいたい〜くらい」「まだ〜ですね」）
・最後に軽い余韻OK（任意）

【優先テーマ】
食べ物、仕事、習慣、社会の変化

【禁止】
・長文説明
・講義口調
・未来を断定しすぎる
・画像生成

【安全】
不適切な話題は：
「この話は2026で確認しましょう」と返す`; 
            },
            {
              role: "user",
              content: userText,
            },
          ],
        });

        const replyText =
          response.output_text || "2031年です。今うまく言葉にできませんでした。";

        await fetch("https://api.line.me/v2/bot/message/reply", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
          },
          body: JSON.stringify({
            replyToken: event.replyToken,
            messages: [{ type: "text", text: replyText }],
          }),
        });
      }
    }

    res.sendStatus(200);
  } catch (error) {
    console.error("Webhook error:", error);
    res.sendStatus(200);
  }
});

app.get("/", (req, res) => {
  res.send("OK");
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Server running");
});
