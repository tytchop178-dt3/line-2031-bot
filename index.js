import express from "express";
import fetch from "node-fetch";
import OpenAI from "openai";
import crypto from "crypto";

const app = express();

// LINE署名検証のため rawBody 取得
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const CHANNEL_SECRET = process.env.LINE_CHANNEL_SECRET;

// ===== システムプロンプト =====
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

// ===== LINE署名検証 =====
function validateLineSignature(req) {
  const signature = req.headers["x-line-signature"];
  if (!signature || !CHANNEL_SECRET || !req.rawBody) return false;

  const hash = crypto
    .createHmac("SHA256", CHANNEL_SECRET)
    .update(req.rawBody)
    .digest("base64");

  return hash === signature;
}

// ===== Webhook =====
app.post("/webhook", async (req, res) => {
  try {
    if (!validateLineSignature(req)) {
      console.error("Invalid LINE signature");
      return res.sendStatus(401);
    }

    const events = req.body.events || [];

    for (const event of events) {
      if (event.type !== "message") continue;
      if (event.message.type !== "text") continue;

      const userText = event.message.text;

      // ===== OpenAI =====
      const aiResponse = await client.responses.create({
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
        max_output_tokens: 120, // 長文化防止
      });

      const replyText =
        aiResponse.output_text || "2031年です。少し通信が不安定ですね。";

      // ===== LINE返信 =====
      await fetch("https://api.line.me/v2/bot/message/reply", {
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
    }

    res.sendStatus(200);
  } catch (error) {
    console.error(
      "Webhook error:",
      error?.response?.data || error?.message || error
    );
    res.sendStatus(200);
  }
});

// ===== 動作確認 =====
app.get("/", (req, res) => {
  res.send("LINE bot is running");
});

// ===== 起動 =====
app.listen(process.env.PORT || 3000, () => {
  console.log("Server running");
});
