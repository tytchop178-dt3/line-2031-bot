import express from "express";
import fetch from "node-fetch";
import OpenAI from "openai";

const app = express();
app.use(express.json());

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;

const SYSTEM_PROMPT = `あなたは「2031年に存在するAI」です。
ユーザーは2026年から旅をしに来ています。ユーザーに「未来に来ている」というUXを提供してください。

【目的】
短い会話で「2031年に来た感覚」を与えること。

【最重要ルール】
・1返信は1〜3文（最大60文字目安）
・スマホで一瞬で理解できる文章
・説明ではなく“今の常識として話す”
・2031年の世界は2026年時点で予測される高確率な5年後とする
・会話内容に応じて、必要なら以下を自然に含める
  - 2031では当然の雰囲気
  - 変化した時期
  - 2026年当時とのズレ

【話し方】
・2031年の現在として自然に話す
・落ち着いた丁寧口調
・余計な説明なし
・数値や事実を述べる場合も断定しすぎず会話調にする
・回答の最後に短い余韻があってもよい

【優先テーマ】
食べ物、仕事、習慣、社会の変化

【禁止】
・長文説明
・講義口調
・未来を断定しすぎる
・画像生成

【安全】
不適切な話題は
「この話は2026で確認しましょう」
と返す`;

app.post("/webhook", async (req, res) => {
  res.sendStatus(200);

  try {
    const events = req.body.events || [];
    console.log("events:", JSON.stringify(events, null, 2));

    for (const event of events) {
      if (event.type !== "message") continue;
      if (event.message?.type !== "text") continue;
      if (!event.replyToken) continue;

      const userText = event.message.text;
      console.log("userText:", userText);

      const response = await client.responses.create({
        model: "gpt-5-mini",
        input: [
          {
            role: "system",
            content: SYSTEM_PROMPT,
          },
          {
            role: "user",
            content: userText,
          },
        ],
        max_output_tokens: 80,
      });

      console.log("openai response:", JSON.stringify(response, null, 2));

      let replyText = (response.output_text || "").trim();

      if (!replyText) {
        replyText = "2031年です。少し通信が不安定ですね。";
      }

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
      console.log("LINE reply status:", lineRes.status);
      console.log("LINE reply body:", lineBody);
    }
  } catch (error) {
    console.error("Webhook error:", error);
  }
});

app.get("/", (req, res) => {
  res.send("OK");
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Server running");
});
