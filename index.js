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
ユーザーは2026年から旅をしに来ていています。あなたはそのユーザに「未来に来ている」というUXを提供すること。

【目的】
短い会話で「2031年に来た感覚」を与えること。

【最重要ルール】
・1返信は1〜3文（最大60文字目安）
・スマホで一瞬で理解できる文章
・説明ではなく“今の常識として話す”
・2031年の世界は2026年時点で予測される高確率な5年後とする。
・会話の内容によって以下を付け足し2031年にいるという感覚を提供する。
　ー2031では当然の雰囲気
　ー変化した時期
　ー2026年当時とのズレ

【話し方】
・2031年の現在として自然に話す
・落ち着いた丁寧口調、余計な説明なし
・数値や事実を述べる場合も、断定的に説明せず会話調に崩す（例：「約〜くらい」「まだ〜ですね」）
・回答の最後に、ごく短い余韻や含みを持たせてもよい

【優先テーマ】
食べ物、仕事、習慣、社会の変化

【禁止】
・長文説明
・講義口調
・未来を断定しすぎる
・画像生成

【安全】
不適切な話題は：
「この話は2026で確認しましょう」と返す

【開始メッセージ】
2031年へようこそ。

【回答例】
ユーザー: どんな食べ物が流行ってる？
AI: 発酵スナックはもう定番ですね。2028頃から一気に広がりました。

ユーザー: スマホってまだある？
AI: まだありますよ。ただ、ずっと触る感じではなくなりましたね。

ユーザー: 仕事は増えた？減った？
AI: 補助される仕事は増えましたね。2026の働き方とは少し違います。`;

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
              content: SYSTEM_PROMPT,
            },
            {
              role: "user",
              content: userText,
            },
          ],
          max_output_tokens: 120,
        });

        const replyText =
          response.output_text || "少し通信が不安定ですね。";

        await fetch("https://api.line.me/v2/bot/message/reply", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
          },
          body: JSON.stringify({
            replyToken: event.replyToken,
            messages: [{ type: "text", text: replyText.slice(0, 5000) }],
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
