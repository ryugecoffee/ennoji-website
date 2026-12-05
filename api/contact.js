// Vercel Serverless Function: お問い合わせ → LINE プッシュ通知
//
// 必要な環境変数（Vercel のプロジェクト設定で登録）:
//   - LINE_CHANNEL_ACCESS_TOKEN : LINE Messaging API のチャネルアクセストークン
//   - LINE_USER_ID              : 通知先のユーザーID（または グループ/ルームID）
//
// 営業・勧誘対策:
//   - 「営業・勧誘を目的としたお問い合わせではありません」の確認（notSales）が必須
//   - 本文を lib/salesFilter.js でルールベース判定し、明らかな営業は 422 で拒否
//     （外部API不使用。判定が曖昧な場合は送信を許可）

const { classifyInquiry } = require('../lib/salesFilter');

const TYPE_LABELS = {
  cemetery: '墓地分譲について',
  funeral: '葬儀・法事について',
  touba: '塔婆供養について',
  other: 'その他',
};

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const userId = process.env.LINE_USER_ID;
  if (!token || !userId) {
    console.error('LINE_CHANNEL_ACCESS_TOKEN または LINE_USER_ID が未設定です');
    return res.status(500).json({ error: 'Server configuration error' });
  }

  // req.body は Vercel が自動でパースするが、文字列で来る場合に備える
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON' });
    }
  }
  body = body || {};

  const name = (body.name || '').toString().trim();
  const email = (body.email || '').toString().trim();
  const tel = (body.tel || '').toString().trim();
  const type = (body.type || '').toString().trim();
  const message = (body.message || '').toString().trim();
  const kaimyo = (body.kaimyo || '').toString().trim();
  const seshu = (body.seshu || '').toString().trim();

  if (!name || !tel || !message) {
    return res.status(400).json({ error: 'お名前・電話・内容は必須です' });
  }

  // 営業・勧誘目的ではない旨の確認（必須）
  const notSales = body.notSales;
  if (!(notSales === true || notSales === 'true' || notSales === 'on' || notSales === '1')) {
    return res.status(400).json({
      error: '「営業・勧誘を目的としたお問い合わせではありません」にチェックしてください',
      code: 'not_sales_required',
    });
  }

  // 本文の営業・勧誘判定
  const verdict = classifyInquiry({ name, email, type, message, kaimyo, seshu });
  if (verdict.block) {
    // 個人情報は記録せず、判定の根拠のみ記録
    console.log('contact blocked as sales:', JSON.stringify({ score: verdict.score, signals: verdict.signals }));
    return res.status(422).json({
      error: '営業・広告・勧誘等を目的としたお問い合わせと判断されたため、送信できませんでした',
      code: 'sales_detected',
      categories: verdict.categories,
    });
  }

  const typeLabel = TYPE_LABELS[type] || type || '（未選択）';

  let text =
    '【円応寺 お問い合わせ】\n' +
    `お名前：${name}\n` +
    `電話：${tel}\n` +
    `メール：${email || '（未入力）'}\n` +
    `種別：${typeLabel}\n`;

  // 塔婆供養の場合は戒名・施主名を追記
  if (type === 'touba') {
    text +=
      `戒名：${kaimyo || '（未入力）'}\n` +
      `施主：${seshu || '（未入力）'}\n`;
  }

  text += `内容：${message}`;

  try {
    const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        to: userId,
        messages: [{ type: 'text', text }],
      }),
    });

    if (!lineRes.ok) {
      const detail = await lineRes.text();
      console.error('LINE API error:', lineRes.status, detail);
      return res.status(502).json({ error: 'LINE通知の送信に失敗しました' });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('contact handler error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};
